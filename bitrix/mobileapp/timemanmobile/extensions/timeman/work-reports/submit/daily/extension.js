/**
 * @module timeman/work-reports/submit/daily
 */
jn.define('timeman/work-reports/submit/daily', (require, exports, module) => {
	const { WorkReportsApi } = require('timeman/work-reports/api');
	const { GptReportTitleEnum } = require('timeman/work-reports/enum');
	const { Loc } = require('timeman/work-reports/loc');
	const { WorkReportForm } = require('timeman/work-reports/ui/form');
	const { createDialogSheet, formatDate } = require('timeman/work-reports/utils');
	const { showToast, showErrorToast } = require('toast');
	const { StatusBox } = require('timeman/layout/status-box');
	const { DailyReportContainer } = require('timeman/work-reports/submit/daily/src/container');
	const { FullReportBox } = require('timeman/work-reports/submit/full');

	class DailyReportBox
	{
		#parentWidget = PageManager;
		#api = new WorkReportsApi();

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
				data,
				component: this.#createContainerComponent({ data }),
				height: StatusBox.getContentHeight({
					hasGpt: data.hasGpt,
					hasTitle: true,
				}),
			});
		}

		/**
		 * @param {DailyReportBoxOpenReportOptions} [options]
		 */
		async openReport({ dateFilter, data: prefetchedData } = {})
		{
			const data = prefetchedData ?? await this.#fetch({ dateFilter });

			if (!data)
			{
				throw new Error('Failed to fetch report data');
			}

			const { checkInCount, hasGpt } = data;

			this.#openSheet({
				data,
				component: this.#createReportComponent({ data }),
				height: WorkReportForm.getContentHeight({
					hasGpt,
					hasMap: checkInCount > 0,
				}),
			});
		}

		/**
		 * @param {DailyReportBoxOpenReportOptions} [options]
		 * @returns {Promise<function(object): DailyReportContainer|null>}
		 */
		async openLayout({ dateFilter } = {})
		{
			const data = await this.#fetch({ dateFilter });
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
		 * @returns {function(object): DailyReportContainer}
		 */
		#createContainerComponent({ data })
		{
			return (layoutWidget) => new DailyReportContainer({
				data,
				layoutWidget,
				parentWidget: this.#parentWidget,
				onSave: this.#onSaveReport({
					layoutWidget,
					recordId: data.recordId,
					dateReport: data.dateReport,
				}),
			});
		}

		/**
		 * @param {CreateReportComponentParams} params
		 * @returns {function(object): WorkReportForm}
		 */
		#createReportComponent({ data })
		{
			return (layoutWidget) => new WorkReportForm({
				layoutWidget,
				buttonText: Loc.getMessage('M_TIMEMAN_DAILY_REPORT_SAVE_BUTTON'),
				onClick: this.#onSaveReport({
					layoutWidget,
					recordId: data.recordId,
					dateReport: data.dateReport,
				}),
				...data,
				gptReportTitle: GptReportTitleEnum.DAILY.getText(),
			});
		}

		/**
		 * @param {SaveReportParams} params
		 * @returns {function(WorkReportFormOnClick): Promise<void>}
		 */
		#onSaveReport = ({ recordId, layoutWidget, dateReport }) => ({ report }) => {
			layoutWidget.close(async () => {
				try
				{
					await this.#api.saveDailyReport({
						recordId,
						reportText: report ?? '',
					});

					showToast({
						message: Loc.getMessage('M_TIMEMAN_DAILY_REPORT_SAVE_SUCCESS'),
					});
				}
				catch (error)
				{
					showErrorToast();
					console.error(error);
				}
			});
		};

		/**
		 * @param {OpenSheetOptions} params
		 */
		#openSheet({ data, component, height })
		{
			createDialogSheet({
				parentWidget: this.#parentWidget,
				component,
				height,
				title: Loc.getMessage(
					'M_TIMEMAN_DAILY_REPORT_TITLE',
					{ '#DATE#': formatDate(data.dateReport) },
				),
			})
				.enableAdoptHeightByKeyboard()
				.enableResizeContent()
				.disableOnlyMediumPosition()
				.open()
				.catch(console.error);
		}

		/**
		 * @param {DailyReportBoxFetchOptions} [options]
		 * @returns {Promise<DailyReport|null>}
		 */
		async #fetch({ prepareRequest = null, dateFilter = null } = {})
		{
			const isSuccess = (res) => res.status === 'fulfilled';
			const api = this.#api;

			if (prepareRequest)
			{
				const result = await prepareRequest();
				dateFilter = result?.dateFilter ?? dateFilter;
			}

			const [reportRes, checkInRes] = await Promise.allSettled([
				api.getDailyReport({ dateFilter }),
				api.getManualCheckInCount(),
			]);

			if (!isSuccess(reportRes))
			{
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
