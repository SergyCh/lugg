/**
 * @module timeman/work-reports/ui/form
 */
jn.define('timeman/work-reports/ui/form', (require, exports, module) => {
	const { Area } = require('ui-system/layout/area');
	const { AreaList } = require('ui-system/layout/area-list');
	const { Box } = require('ui-system/layout/box');
	const { BoxFooter } = require('ui-system/layout/dialog-footer');
	const { Button, ButtonDesign, ButtonSize } = require('ui-system/form/buttons/button');
	const { ChipButton, ChipButtonDesign, ChipButtonMode } = require('ui-system/blocks/chips/chip-button');
	const { Icon } = require('assets/icons');
	const { Indent, Color } = require('tokens');
	const { Loc } = require('timeman/work-reports/loc');
	const { GptReportCard } = require('timeman/work-reports/ui/gpt-report-card');
	const { MapCard, MAP_HEIGHT } = require('timeman/work-reports/ui/map-card');
	const { PureComponent } = require('layout/pure-component');
	const { TextAreaInput, InputSize, InputDesign } = require('ui-system/form/inputs/textarea');
	const { createTestIdGenerator } = require('utils/test');
	const { debounce } = require('utils/function');

	const AI_CONTENT_HEIGHT = 392;
	const TEXT_AREA_HEIGHT = 78;

	class WorkReportForm extends PureComponent
	{
		/**
		 * @param {ContentHeightOptions} [options]
		 * @returns {number}
		 */
		static getContentHeight({ hasGpt = false, hasMap = false } = {})
		{
			const dialogTitle = 59;
			const boxFooter = 66;
			let height = TEXT_AREA_HEIGHT + boxFooter + dialogTitle;

			if (hasGpt)
			{
				height += AI_CONTENT_HEIGHT;
			}

			if (hasMap)
			{
				height += MAP_HEIGHT;
			}

			return height;
		}

		/**
		 * @param {WorkReportFormProps} props
		 */
		constructor(props)
		{
			super(props);

			this.state = {
				report: props.report ?? null,
				hasText: Boolean(props.report?.length),
				saving: false,
			};

			this.inputRef = null;
			this.scrollRef = null;
			this.getTestId = createTestIdGenerator({ context: this });
		}

		#onClickButton = async () => {
			const { onClick } = this.props;
			const { report } = this.state;

			this.setState({ saving: true }, async () => {
				try
				{
					onClick?.({ report });
				}
				finally
				{
					this.setState({ saving: false });
				}
			});
		};

		#onChangeReport = (report) => {
			const hasText = Boolean(report?.length);
			if (hasText !== this.state.hasText)
			{
				this.setState({ hasText, report });
			}

			this.#commitReport(report);
		};

		#commitReport = debounce((report) => {
			this.setState({ report });
		}, 300);

		#onEraseReport = () => {
			this.inputRef.clear();
			this.setState({ report: null, hasText: false });
		};

		#bindInputRef = (ref) => {
			this.inputRef = ref;
		};

		#onFocusTextArea = () => {
			this.scrollRef?.scrollToEnd?.({ animated: true });
		};

		render()
		{
			const { buttonText } = this.props;
			const { saving } = this.state;

			const submitButtonBase = {
				text: buttonText ?? Loc.getMessage('M_TIMEMAN_DAILY_REPORT_SAVE_BUTTON'),
				loading: saving,
				onClick: this.#onClickButton,
			};

			const footer = BoxFooter(
				{
					testId: this.getTestId('footer'),
					style: {
						backgroundColor: Color.bgPrimary.toHex(),
					},
					keyboardButton: {
						...submitButtonBase,
					},
				},
				Button({
					testId: this.getTestId('submit-button'),
					design: ButtonDesign.FILLED,
					size: ButtonSize.L,
					stretched: true,
					...submitButtonBase,
				}),
			);

			return Box(
				{
					testId: this.getTestId('box'),
					resizableByKeyboard: true,
					withScroll: true,
					withPaddingHorizontal: true,
					footer,
					safeArea: {
						bottom: true,
					},
					scrollProps: {
						ref: (ref) => {
							this.scrollRef = ref;
						},
					},
					onClick: () => {
						this.inputRef.blur();
					},
				},
				AreaList(
					{
						testId: this.getTestId('day-summary-content'),
						withScroll: false,
						safeArea: {
							bottom: false,
						},
					},
					Area(
						{
							isFirst: true,
						},
						this.#renderGptReport(),
						this.#renderMapCard(),
						this.#renderReportTextArea(),
						this.#renderChipsPanel(),
					),
				),
			);
		}

		#renderMapCard()
		{
			const { dateReport, checkInCount, snapshotUrl } = this.props;

			if (!checkInCount)
			{
				return null;
			}

			return new MapCard({ timeReport: dateReport, checkInCount, snapshotUrl, testId: this.getTestId });
		}

		#renderGptReport()
		{
			const { gptReport, hasGpt, period, gptReportTitle } = this.props;
			if (!hasGpt)
			{
				return null;
			}

			return new GptReportCard({
				testId: this.getTestId('gpt-report'),
				report: gptReport,
				period,
				title: gptReportTitle,
				style: {
					marginBottom: Indent.XL3.toNumber(),
				},
			});
		}

		#renderReportTextArea()
		{
			const { report, hasText } = this.state;

			return TextAreaInput({
				testId: this.getTestId('report'),
				forwardRef: this.#bindInputRef,
				height: TEXT_AREA_HEIGHT,
				showCharacterCount: false,
				size: InputSize.L,
				design: InputDesign.LIGHT_GREY,
				onFocus: this.#onFocusTextArea,
				onChange: this.#onChangeReport,
				onErase: this.#onEraseReport,
				value: report,
				erase: hasText,
				placeholder: Loc.getMessage('M_TIMEMAN_DAILY_REPORT_COMMENT_PLACEHOLDER'),
				multiline: true,
				style: {
					marginBottom: Indent.XL3.toNumber(),
				},
			});
		}

		#renderChipsPanel()
		{
			const { recipientName } = this.props;

			if (!recipientName)
			{
				return null;
			}

			return ChipButton({
				testId: this.getTestId(`recipient-${recipientName ? 'selected' : 'empty'}`),
				mode: ChipButtonMode.OUTLINE,
				design: recipientName ? ChipButtonDesign.PRIMARY : ChipButtonDesign.GREY,
				text: recipientName ?? Loc.getMessage('M_TIMEMAN_DAILY_REPORT_RECIPIENT_PLACEHOLDER'),
				icon: Icon.PERSON,
				compact: false,
				rounded: false,
				style: {
					flexGrow: 1,
					flexShrink: 1,
					marginRight: 8,
				},
			});
		}
	}

	module.exports = { WorkReportForm };
});
