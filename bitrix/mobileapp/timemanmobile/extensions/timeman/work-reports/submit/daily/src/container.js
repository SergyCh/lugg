/**
 * @module timeman/work-reports/submit/daily/src/container
 */
jn.define('timeman/work-reports/submit/daily/src/container', (require, exports, module) => {
	const { PureComponent } = require('layout/pure-component');
	const { GptReportTitleEnum } = require('timeman/work-reports/enum');
	const { Loc } = require('timeman/work-reports/loc');
	const { formatDate } = require('timeman/work-reports/utils');
	const { ContentEnum } = require('timeman/work-reports/submit/daily/src/content-enum');
	const { StatusView } = require('timeman/work-reports/submit/daily/src/status-view');
	const { WorkReportForm } = require('timeman/work-reports/ui/form');

	class DailyReportContainer extends PureComponent
	{
		/**
		 * @param {DailyReportContainerProps} props
		 */
		constructor(props)
		{
			super(props);

			this.state = {
				contentId: ContentEnum.STATUS,
			};
		}

		render()
		{
			const { contentId } = this.state;

			return contentId.isReport()
				? this.#renderReport()
				: this.#renderStatus();
		}

		#renderStatus()
		{
			const { data, layoutWidget, parentWidget } = this.props;

			return new StatusView({
				layoutWidget,
				parentWidget,
				hasGpt: Boolean(data.hasGpt),
				date: formatDate(data.dateReport),
				onContinue: this.#onShowReport,
			});
		}

		#renderReport()
		{
			const { data, layoutWidget, onSave } = this.props;

			return new WorkReportForm({
				layoutWidget,
				buttonText: Loc.getMessage('M_TIMEMAN_DAILY_REPORT_SAVE_BUTTON'),
				onClick: onSave,
				...data,
				gptReportTitle: GptReportTitleEnum.DAILY.getText(),
			});
		}

		#onShowReport = () => {
			const { data, layoutWidget } = this.props;
			const { checkInCount, hasGpt, dateReport } = data;

			const newHeight = WorkReportForm.getContentHeight({
				hasGpt,
				hasMap: checkInCount > 0,
			});

			layoutWidget.setBottomSheetParams({ mediumPositionHeight: newHeight });
			layoutWidget.setBottomSheetHeight(newHeight);
			layoutWidget.setTitle(
				{
					text: Loc.getMessage(
						'M_TIMEMAN_DAILY_REPORT_TITLE',
						{ '#DATE#': formatDate(dateReport) },
					),
					type: 'dialog',
				},
				true,
			);

			this.setState({ contentId: ContentEnum.REPORT });
		};
	}

	module.exports = { DailyReportContainer };
});
