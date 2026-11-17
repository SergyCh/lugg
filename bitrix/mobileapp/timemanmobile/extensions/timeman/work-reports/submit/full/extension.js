/**
 * @module timeman/work-reports/submit/full
 */
jn.define('timeman/work-reports/submit/full', (require, exports, module) => {
	const { Loc } = require('timeman/work-reports/loc');
	const { WorkReportsApi } = require('timeman/work-reports/api');
	const { GptReportTitleEnum } = require('timeman/work-reports/enum');
	const { WorkReportForm } = require('timeman/work-reports/ui/form');
	const { createDialogSheet, formatDate, formatPeriod } = require('timeman/work-reports/utils');
	const { showToast, showErrorToast } = require('toast');

	class FullReportBox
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
		 * @param {FullReportBoxOpenOptions} options
		 */
		static async open(options)
		{
			return new this(options).open(options);
		}

		/**
		 * @param {FullReportBoxOpenReportOptions} options
		 */
		static openReport(options)
		{
			return new this(options).openReport(options);
		}

		/**
		 * @param {FullReportBoxOpenOptions} [options]
		 * @returns {Promise<boolean>}
		 */
		async open({ prepareRequest, dateReport } = {})
		{
			const reportToSend = await this.#fetch({ prepareRequest });

			if (!reportToSend?.id)
			{
				return false;
			}

			this.openReport({ reportToSend, dateReport });

			return true;
		}

		/**
		 * @param {FullReportBoxOpenReportOptions} [options]
		 */
		openReport({ reportToSend, onSent, dateReport } = {})
		{
			if (!reportToSend)
			{
				return;
			}

			const {
				id: reportId,
				dateFrom,
				dateTo,
				reportDate,
				report,
				gptReport,
				hasGpt,
				reportType: period,
			} = reportToSend;

			let periodLabel = formatPeriod(dateFrom, dateTo);
			if (!periodLabel && reportDate > 0)
			{
				periodLabel = formatDate(new Date(reportDate * 1000));
			}

			if (!periodLabel && dateReport)
			{
				periodLabel = formatDate(dateReport);
			}
			const title = Loc.getMessage('M_TIMEMAN_FULL_REPORT_TITLE', { '#PERIOD#': periodLabel });
			const buttonText = Loc.getMessage('M_TIMEMAN_FULL_REPORT_SEND_BUTTON');

			this.#openSheet({
				title,
				height: WorkReportForm.getContentHeight({ hasGpt }),
				component: (layoutWidget) => new WorkReportForm({
					layoutWidget,
					buttonText,
					report,
					gptReport,
					hasGpt,
					period,
					gptReportTitle: GptReportTitleEnum.fromReportType(period).getText(),
					onClick: this.#onSendReport({ layoutWidget, onSent, reportId }),
				}),
			});
		}

		#onSendReport = ({ layoutWidget, onSent, reportId }) => ({ report }) => {
			layoutWidget.close(async () => {
				try
				{
					await this.#api.saveFullReport({
						reportId,
						comment: report ?? '',
					});

					showToast({
						message: Loc.getMessage('M_TIMEMAN_FULL_REPORT_SEND_SUCCESS'),
					});

					onSent?.();
				}
				catch (error)
				{
					showErrorToast();
					console.error(error);
				}
			});
		};

		/**
		 * @param {{ title: string, component: Function, height: number }} params
		 */
		#openSheet({ title, component, height })
		{
			createDialogSheet({
				title,
				parentWidget: this.#parentWidget,
				component,
				height,
			})
				.enableAdoptHeightByKeyboard()
				.enableResizeContent()
				.disableOnlyMediumPosition()
				.open()
				.catch(console.error);
		}

		/**
		 * @param {FullReportBoxFetchOptions} [options]
		 * @returns {Promise<FullReportToSend|null>}
		 */
		async #fetch({ prepareRequest = null } = {})
		{
			if (prepareRequest)
			{
				const [prepareResult, reportResult] = await Promise.allSettled([
					prepareRequest(),
					this.#api.getReportToSend(),
				]);

				if (prepareResult.status === 'rejected')
				{
					throw prepareResult.reason;
				}

				return reportResult.status === 'fulfilled'
					? reportResult.value
					: null;
			}

			return this.#api.getReportToSend();
		}
	}

	module.exports = { FullReportBox };
});
