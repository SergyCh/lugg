/**
 * @module timeman/work-reports/api
 */
jn.define('timeman/work-reports/api', (require, exports, module) => {
	const { RunActionExecutor } = require('rest/run-action-executor');
	const { parseDateToSec, toMs } = require('utils/time');
	const { RecordReportTypeEnum, ReportTypeEnum } = require('timeman/work-reports/enum');
	const { getReportCardFlags } = require('timeman/work-reports/presentation');

	class WorkReportsApi
	{
		/**
		 * @param {RawReportPayload} data
		 * @param {{ settings?: ReportSettings }} [options]
		 * @returns {NormalizedReport}
		 */
		static normalizeReportPayload(data, { settings } = {})
		{
			const { reportExtended, reportPlain, reportType, type, ...rest } = data;
			const recordType = RecordReportTypeEnum.fromValue(type, RecordReportTypeEnum.REPORT);
			const flags = getReportCardFlags(recordType, settings);

			const normalized = {
				...rest,
				type,
				report: reportPlain ?? rest.report,
				gptReport: reportExtended,
				hasGpt: flags.hasGpt,
				hasAutoReport: flags.hasAutoReport,
			};

			if (reportType)
			{
				normalized.reportType = ReportTypeEnum.fromValue(reportType, ReportTypeEnum.WEEK);
			}

			return normalized;
		}

		/**
		 * @param {string} action
		 * @param {object} options
		 * @param {boolean} useCache
		 * @return {Promise}
		 */
		#runAction(action, options = {}, useCache = false)
		{
			return new Promise((resolve, reject) => {
				(new RunActionExecutor(action, options))
					.enableJson()
					.setHandler((response) => {
						if (response?.errors?.length > 0)
						{
							reject(response);

							return;
						}

						resolve(response);
					})
					.call(useCache);
			});
		}

		/**
		 * @param {GetDailyReportOptions} [options]
		 * @returns {Promise<DailyReport|null>}
		 */
		async getDailyReport({ userId = env.userId, dateFilter = null, recordId } = {})
		{
			const now = new Date();
			const { items, settings } = await this.#getUserReports({
				userId,
				dateFilter,
				recordId,
			});

			const report = items?.[0];

			if (!report?.recordId)
			{
				console.warn('WorkReportsApi.getDailyReport: no report record', { dateFilter, recordId, items });

				return null;
			}

			return {
				...report,
				dateReport: new Date(toMs(report.timestamp) || now),
				settings,
			};
		}

		/**
		 * @param {GetUserReportsOptions} [options]
		 * @returns {Promise<{ items: NormalizedReport[], settings: ReportSettings }>}
		 */
		async #getUserReports({ userId = env.userId, dateFilter = {}, recordId = null } = {})
		{
			const filter = { userId, withAi: true };
			const dateFrom = parseDateToSec(dateFilter?.from);
			const dateTo = parseDateToSec(dateFilter?.to);

			if (recordId)
			{
				filter.recordId = recordId;
			}

			if (dateFrom)
			{
				filter.dateFrom = dateFrom;
			}

			if (dateTo)
			{
				filter.dateTo = dateTo;
			}

			const response = await this.#runAction(
				'timemanmobile.Report.getUserReports',
				{ filter },
			);

			const items = response?.data?.items;
			if (!items)
			{
				throw new Error('Failed to fetch user reports');
			}

			const settings = response?.data?.settings;

			return {
				items: items.map((item) => WorkReportsApi.normalizeReportPayload(item, { settings })),
				settings,
			};
		}

		/**
		 * @param {SaveDailyReportOptions} data
		 * @returns {Promise<boolean>}
		 */
		async saveDailyReport({ recordId, reportText } = {})
		{
			await this.#runAction('timeman.V2.Report.saveDailyReport', {
				recordId,
				reportText,
			});

			return true;
		}

		/**
		 * @returns {Promise<FullReportToSend>}
		 */
		async getReportToSend()
		{
			const response = await this.#runAction('timemanmobile.FullReport.getReportToSend');

			const report = response?.data?.report;
			if (!report)
			{
				throw new Error('No report data found');
			}

			const settings = response?.data?.settings;

			return {
				...WorkReportsApi.normalizeReportPayload(report, { settings }),
				settings,
			};
		}

		/**
		 * @returns {Promise<FullReportToSend>}
		 */
		async getPreloadData()
		{
			return this.getReportToSend();
		}

		/**
		 * @returns {Promise<ReportSettings|null>}
		 */
		async getReportSettings()
		{
			const response = await this.#runAction('timemanmobile.FullReport.getReportSettings');

			return response?.data?.settings ?? null;
		}

		/**
		 * @returns {Promise<boolean>}
		 */
		async hasOtherSubordinates()
		{
			const response = await this.#runAction('timeman.V2.FullReport.hasOtherSubordinates');

			return Boolean(response?.data);
		}

		/**
		 * @returns {Promise<number>}
		 */
		async getManualCheckInCount()
		{
			const response = await this.#runAction('stafftrackmobile.v2.CheckIn.getManualCheckInCount');
			const count = response?.data?.count;

			if (count === null)
			{
				throw new Error('No check-in count data');
			}

			return count;
		}

		/**
		 * @param {{ reportId: number, comment: string }} data
		 * @returns {Promise<boolean>}
		 */
		async saveFullReport({ reportId, comment } = {})
		{
			await this.#runAction('timeman.V2.FullReport.submit', {
				reportId,
				reportText: comment,
			});

			return true;
		}

		/**
		 * @param {number} reportId
		 * @param {boolean} isApproved
		 * @returns {Promise<boolean>}
		 */
		async approveToggle(reportId, isApproved)
		{
			const action = isApproved
				? 'timeman.V2.FullReport.approve'
				: 'timeman.V2.FullReport.reject';

			await this.#runAction(action, { reportId });

			return true;
		}

		/**
		 * @param {number} reportId
		 * @returns {Promise<{ dialogId: string, created: boolean }>}
		 */
		async discussReport(reportId)
		{
			const response = await this.#runAction('timeman.V2.ReportDiscussion.discuss', { reportId });

			return {
				dialogId: response?.data?.dialogId,
				created: response?.data?.created,
			};
		}
	}

	module.exports = { WorkReportsApi };
});
