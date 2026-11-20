/**
 * @module timeman/work-reports/submit/daily
 */
jn.define('timeman/work-reports/submit/daily', (require, exports, module) => {
	const { WorkReportsApi } = require('timeman/work-reports/api');
	const { AutoReportTitleEnum, ReportTypeEnum } = require('timeman/work-reports/enum');
	const { Loc } = require('timeman/work-reports/loc');
	const { WorkReportForm } = require('timeman/work-reports/ui/form');
	const { openDialogSheet, formatDate } = require('timeman/work-reports/utils');
	const { showToast, showErrorToast } = require('toast');
	const { StatusBox } = require('timeman/layout/status-box');
	const { DailyReportContainer } = require('timeman/work-reports/submit/daily/src/container');

	class DailyReportBox
	{
		#parentWidget = PageManager;
		#api = new WorkReportsApi();
		#saved = false;
		#latestReport = '';
		#recordId = null;

		/**
		 * @param {DailyReportBoxOptions} [options]
		 */
		constructor({ parentWidget } = {})
		{
			if (parentWidget)
			{
				this.#parentWidget = parentWidget;
			}
		}

		/**
		 * @param {DailyReportBoxOpenOptions} options
		 */
		static async open(options)
		{
			return new this(options).open(options);
		}

		/**
		 * @param {DailyReportBoxOpenReportOptions} options
		 */
		static async openReport(options)
		{
			return new this(options).openReport(options);
		}

		/**
		 * @param {DailyReportBoxOpenReportOptions} [options]
		 */
		static async openLayout(options)
		{
			return new this(options).openLayout(options);
		}

		/**
		 * @param {DailyReportBoxOpenOptions} [options]
		 */
		async open({ prepareRequest } = {})
		{
			const data = await this.#fetch({ prepareRequest });

			if (!data)
			{
				return;
			}

			this.#openSheet({
				component: this.#createContainerComponent({ data }),
				height: StatusBox.getContentHeight({
					hasAutoReport: data.hasAutoReport,
					hasGpt: data.hasGpt,
					hasTitle: true,
				}),
			});
		}

		/**
		 * @param {DailyReportBoxOpenReportOptions} [options]
		 */
		async openReport({ userId, dateFilter, recordId, data: prefetchedData, viewOptions } = {})
		{
			const data = prefetchedData ?? await this.#fetch({ userId, dateFilter, recordId });

			if (!data)
			{
				throw new Error('Failed to fetch report data');
			}

			const { checkInCount, hasAutoReport, hasGpt } = data;

			this.#openSheet({
				component: this.#createReportComponent({ data, viewOptions }),
				height: WorkReportForm.getContentHeight({
					hasAutoReport,
					hasGpt,
					hasMap: checkInCount > 0,
				}),
			});
		}

		/**
		 * @param {DailyReportBoxOpenReportOptions} [options]
		 * @returns {Promise<DailyReportLayoutResult|null>}
		 */
		async openLayout({ dateFilter, recordId } = {})
		{
			const data = await this.#fetch({ dateFilter, recordId });
			if (!data)
			{
				return null;
			}

			return {
				component: this.#createContainerComponent({ data }),
				data,
			};
		}

		/**
		 * @param {CreateContainerComponentParams} params
		 * @returns {function(LayoutWidget): DailyReportContainer}
		 */
		#createContainerComponent({ data })
		{
			this.#latestReport = data.report ?? '';
			this.#recordId = data.recordId;

			return (layoutWidget) => {
				this.#registerDismissSave({ layoutWidget });

				return new DailyReportContainer({
					data,
					layoutWidget,
					parentWidget: this.#parentWidget,
					onReportChange: this.#onReportChange,
					onSave: this.#onSaveReport({
						layoutWidget,
						recordId: data.recordId,
					}),
				});
			};
		}

		/**
		 * @param {string|null} report
		 */
		#onReportChange = (report) => {
			this.#latestReport = report ?? '';
		};

		#onDismiss = () => {
			if (this.#saved)
			{
				return;
			}

			this.#saved = true;
			void this.#saveDailyReportSilently({ recordId: this.#recordId });
		};

		/**
		 * @param {RegisterDismissSaveParams} params
		 */
		#registerDismissSave({ layoutWidget })
		{
			layoutWidget?.on?.('onViewHidden', this.#onDismiss);
			layoutWidget?.on?.('onViewRemoved', this.#onDismiss);
		}

		/**
		 * @param {SaveDailyReportSilentlyParams} params
		 * @returns {Promise<void>}
		 */
		async #saveDailyReportSilently({ recordId })
		{
			try
			{
				await this.#api.saveDailyReport({
					recordId,
					reportText: this.#latestReport ?? '',
				});
			}
			catch (error)
			{
				console.error(error);
			}
		}

		/**
		 * @param {CreateReportComponentParams} params
		 * @returns {function(LayoutWidget): WorkReportForm}
		 */
		#createReportComponent({ data, viewOptions })
		{
			return (layoutWidget) => new WorkReportForm({
				layoutWidget,
				buttonText: Loc.getMessage('M_TIMEMAN_DAILY_REPORT_SAVE_BUTTON'),
				onClick: this.#onSaveReport({
					layoutWidget,
					recordId: data.recordId,
				}),
				...data,
				period: ReportTypeEnum.DAY,
				reportTitle: AutoReportTitleEnum.DAILY.getText({ isRobot: !data.hasGpt }),
				formTitle: Loc.getMessage(
					'M_TIMEMAN_DAILY_REPORT_TITLE',
					{ '#DATE#': formatDate(data.dateReport) },
				),
				readOnly: viewOptions?.readOnly,
			});
		}

		/**
		 * The save runs before the sheet is closed on purpose: the widget takes its JS context down with
		 * it, so anything awaited inside a `close()` callback never resumes and the toast is never shown.
		 *
		 * @param {SaveReportParams} params
		 * @returns {function(WorkReportFormOnClick): Promise<void>}
		 */
		#onSaveReport = ({ recordId, layoutWidget }) => async ({ report }) => {
			this.#saved = true;

			let error = null;
			try
			{
				await this.#api.saveDailyReport({
					recordId,
					reportText: report ?? '',
				});
			}
			catch (caught)
			{
				error = caught;
			}

			layoutWidget.close();

			if (error)
			{
				showErrorToast();
				console.error(error);

				return;
			}

			showToast({ message: Loc.getMessage('M_TIMEMAN_DAILY_REPORT_SAVE_SUCCESS') });
		};

		/**
		 * @param {OpenSheetOptions} params
		 */
		#openSheet({ component, height, title })
		{
			openDialogSheet({
				parentWidget: this.#parentWidget,
				component,
				height,
				title,
			})
				.catch(console.error);
		}

		/**
		 * @param {DailyReportBoxFetchOptions} [options]
		 * @returns {Promise<DailyReport|null>}
		 */
		async #fetch({ prepareRequest = null, userId = env.userId, dateFilter = null, recordId = null } = {})
		{
			const isSuccess = (res) => res.status === 'fulfilled';

			let resolvedDateFilter = dateFilter;
			let resolvedRecordId = recordId;
			if (prepareRequest)
			{
				const result = await prepareRequest();
				resolvedDateFilter = result?.dateFilter ?? resolvedDateFilter;
				resolvedRecordId = result?.recordId ?? resolvedRecordId;
			}

			const [reportRes, checkInRes] = await Promise.allSettled([
				this.#api.getDailyReport({ userId, dateFilter: resolvedDateFilter, recordId: resolvedRecordId }),
				this.#api.getManualCheckInCount(),
			]);

			if (!isSuccess(reportRes) || !reportRes.value)
			{
				console.error('DailyReportBox: getDailyReport failed', reportRes.reason ?? 'no data');

				return null;
			}

			return {
				...reportRes.value,
				checkInCount: isSuccess(checkInRes) ? checkInRes.value : 0,
			};
		}
	}

	module.exports = { DailyReportBox };
});
