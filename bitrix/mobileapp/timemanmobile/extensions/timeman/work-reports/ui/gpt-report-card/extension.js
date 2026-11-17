/**
 * @module timeman/work-reports/ui/gpt-report-card
 */
jn.define('timeman/work-reports/ui/gpt-report-card', (require, exports, module) => {
	const { PureComponent } = require('layout/pure-component');
	const { Color, Indent, Component } = require('tokens');
	const { H2 } = require('ui-system/typography/heading');
	const { Text2, Text3 } = require('ui-system/typography/text');
	const { BBCodeText } = require('ui-system/typography/bbcodetext');
	const { makeLibraryImagePath } = require('asset-manager');
	const { createTestIdGenerator } = require('utils/test');
	const { Loc } = require('timeman/work-reports/loc');
	const { ReportTypeEnum } = require('timeman/work-reports/enum');

	const GPT_ICON_URI = makeLibraryImagePath('bitrix-gpt.png', 'graphic');
	const TITLE_ICON_SIZE = 32;
	const IN_PROGRESS_ICON_SIZE = 207;

	/**
	 * @param {GptReportCardProps} props
	 */
	class GptReportCard extends PureComponent
	{
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({ context: this });
		}

		render()
		{
			const { report, style, period } = this.props;

			if (period?.equal(ReportTypeEnum.NONE))
			{
				return null;
			}

			return View(
				{
					testId: this.getTestId(),
					style: {
						borderWidth: 1,
						borderColor: Color.bgBitrixGptLineGradient2.toHex(),
						borderRadius: Component.cardCornerXL.toNumber(),
						padding: Component.paddingLr.toNumber(),
						...style,
					},
				},
				this.#renderTitle(),
				report
					? this.#renderReport()
					: this.#renderInProgress(),
			);
		}

		#renderTitle()
		{
			return View(
				{
					testId: this.getTestId('title'),
					style: {
						flexDirection: 'row',
						alignItems: 'center',
						marginBottom: Indent.XL4.toNumber(),
					},
				},
				Image({
					testId: this.getTestId('title-icon'),
					uri: GPT_ICON_URI,
					style: {
						width: TITLE_ICON_SIZE,
						height: TITLE_ICON_SIZE,
						marginRight: Indent.M.toNumber(),
					},
				}),
				Text2({
					testId: this.getTestId('title-text'),
					text: this.props.title,
					accent: true,
					colorGradient: {
						colors: [
							Color.bgBitrixGptGradient7,
							Color.bgBitrixGptGradient4,
							Color.bgBitrixGptGradient3,
							Color.bgBitrixGptGradient2,
							Color.bgBitrixGptGradient1,
						],
						angle: 225,
					},
					style: {
						flex: 1,
					},
				}),
			);
		}

		#renderReport()
		{
			const { report } = this.props;

			return BBCodeText({
				testId: this.getTestId('report'),
				text: report,
			});
		}

		#renderInProgress()
		{
			return View(
				{
					testId: this.getTestId('in-progress'),
					style: {
						flexDirection: 'column',
						alignItems: 'center',
						paddingBottom: Indent.XL4.toNumber(),
					},
				},
				Image({
					testId: this.getTestId('in-progress-icon'),
					uri: GPT_ICON_URI,
					style: {
						width: IN_PROGRESS_ICON_SIZE,
						height: IN_PROGRESS_ICON_SIZE,
						marginBottom: Indent.XL4.toNumber(),
					},
				}),
				View(
					{
						style: {
							flexDirection: 'column',
							alignItems: 'center',
						},
					},
					H2({
						testId: this.getTestId('in-progress-title'),
						text: Loc.getMessage('M_TIMEMAN_GPT_REPORT_CARD_IN_PROGRESS_TITLE'),
						header: true,
						style: {
							textAlign: 'center',
							marginBottom: Indent.XL.toNumber(),
						},
					}),
					Text3({
						testId: this.getTestId('in-progress-text'),
						text: Loc.getMessage('M_TIMEMAN_GPT_REPORT_CARD_IN_PROGRESS_TEXT'),
						style: {
							textAlign: 'center',
						},
					}),
				),
			);
		}
	}

	module.exports = {
		GptReportCard,
	};
});
