/**
 * @module timeman/work-reports/api
 */
jn.define('timeman/work-reports/api', (require, exports, module) => {
	const { RunActionExecutor } = require('rest/run-action-executor');
	const { parseDateToSec, toMs } = require('utils/time');
	const { ReportTypeEnum } = require('timeman/work-reports/enum');

	class WorkReportsApi
	{
		static normalizeReportPayload(data)
		{
			const { reportExtended, reportPlain, reportType, ...rest } = data;

			const normalized = {
				...rest,
				report: reportPlain ?? rest.report,
				gptReport: reportExtended,
				hasGpt: true,
			};

			if (reportType)
			{
				normalized.reportType = ReportTypeEnum.fromValue(reportType, ReportTypeEnum.WEEK);
			}

			return normalized;
		}

		#runAction(action, options = {})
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
					.call(false);
			});
		}

		/**
		 * @param {GetDailyReportOptions} [options]
		 * @returns {Promise<DailyReport|{}>}
		 */
		async getDailyReport({ userId = env.userId } = {})
		{
			const now = new Date();
			const reports = await this.getUserReports({
				userId,
			});

			const report = reports?.[0];

			if (!report)
			{
				return {};
			}

			return {
				...report,
				dateReport: new Date(toMs(report.timestamp) || now),
			};
		}

		/**
		 * @param {GetUserReportsOptions} [options]
		 * @returns {Promise<DailyReport[]>}
		 */
		async getUserReports({ userId = env.userId, dateFilter = {} } = {})
		{
			const filter = { userId };
			const dateFrom = parseDateToSec(dateFilter?.from);
			const dateTo = parseDateToSec(dateFilter?.to);

			if (dateFrom)
			{
				filter.dateFrom = dateFrom;
			}

			if (dateTo)
			{
				filter.dateTo = dateTo;
			}

			const response = await this.#runAction('timeman.V2.Report.getUserReports', { filter });

			if (!response?.data)
			{
				throw new Error('Failed to fetch user reports');
			}

			return response.data.map((item) => WorkReportsApi.normalizeReportPayload(item));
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
			const response = await this.#runAction('timeman.V2.FullReport.getReportToSend');
			const reportData = response?.data;

			if (!reportData)
			{
				throw new Error('No report data found');
			}

			return WorkReportsApi.normalizeReportPayload(reportData);
		}

		/**
		 * @returns {Promise<FullReportToSend|null>}
		 */
		async getPendingDraft()
		{
			const response = await this.#runAction('timeman.V2.FullReport.getPendingDraft');
			const reportData = response?.data;

			if (!reportData)
			{
				return null;
			}

			return WorkReportsApi.normalizeReportPayload(reportData);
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
			if (reportId <= 0)
			{
				throw new Error('reportId is required');
			}

			await this.#runAction('timeman.V2.FullReport.submit', {
				reportId,
				reportText: comment ?? '',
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
	}

	module.exports = { WorkReportsApi };
});
