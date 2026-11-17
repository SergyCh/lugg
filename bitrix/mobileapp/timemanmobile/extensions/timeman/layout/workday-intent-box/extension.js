/**
 * @module timeman/layout/workday-intent-box
 */
jn.define('timeman/layout/workday-intent-box', (require, exports, module) => {
	const { PureComponent } = require('layout/pure-component');
	const { downloadImages, makeLibraryImagePath } = require('asset-manager');
	const { PropTypes } = require('utils/validation');
	const { showToast } = require('toast');
	const { Loc } = require('loc');
	const { Type } = require('type');
	const { WorkdayIntentId } = require('timeman/workday-intent/workday-intent-id');
	const { SuccessScreen } = require('timeman/layout/workday-intent-box/src/success-screen');
	const { IntentSelection } = require('timeman/layout/workday-intent-box/src/intent-selection');
	const { ShiftSelection } = require('timeman/layout/workday-intent-box/src/shift-selection');
	const { startWorkday, addAbsence } = require('timeman/layout/workday-intent-box/src/api');

	const ContentId = {
		SELECTION_SCREEN: 'selectionScreen',
		SUCCESS_SCREEN: 'successScreen',
	};

	const makeIntentImagePath = (intentId) => {
		return makeLibraryImagePath(
			`${intentId.toLowerCase()}.png`,
			'intent',
			'timeman',
			false,
		);
	};

	class WorkdayIntentBox extends PureComponent
	{
		static getWidgetParams()
		{
			return {
				modal: true,
				backdrop: {
					hideNavigationBar: true,
					mediumPositionHeight: IntentSelection.getContentHeight(),
					onlyMediumPosition: true,
					forceDismissOnSwipeDown: true,
					horizontalSwipeAllowed: false,
				},
			};
		}

		constructor(props)
		{
			super(props);

			this.bindIntentSelectionRef = this.#bindIntentSelectionRef.bind(this);
			this.bindShiftSelectionRef = this.#bindShiftSelectionRef.bind(this);
			this.bindSuccessScreenRef = this.#bindSuccessScreenRef.bind(this);
			this.onIntentSent = this.#onIntentSent.bind(this);
			this.onBack = this.#onBack.bind(this);
			this.onShiftSelect = this.#onShiftSelect.bind(this);

			this.currentSliderPageRef = null;

			this.state = {
				contentId: ContentId.SELECTION_SCREEN,
				intentId: WorkdayIntentId.WORKDAY,
				isSending: false,
			};

			void downloadImages([
				makeLibraryImagePath('confetti.svg', 'graphic'),
				...Object.values(WorkdayIntentId).map((intentId) => makeIntentImagePath(intentId)),
			]);
		}

		render()
		{
			if (this.state.contentId === ContentId.SUCCESS_SCREEN)
			{
				return this.#renderSuccessScreen();
			}

			return Slider(
				{
					swipeEnabled: false,
					ref: (ref) => {
						this.sliderRef = ref;
					},
				},
				this.#renderIntentSelection(),
				this.#renderShiftSelection(),
			);
		}

		#renderIntentSelection()
		{
			const { intentList, parentWidget } = this.props;

			return new IntentSelection({
				intentList,
				parentWidget,
				isSending: this.state.isSending,
				testId: 'workday-intent-box',
				ref: this.bindIntentSelectionRef,
				onIntentSent: this.onIntentSent,
			});
		}

		#renderShiftSelection()
		{
			return new ShiftSelection({
				shifts: this.props.shifts,
				testId: 'workday-intent-box',
				ref: this.bindShiftSelectionRef,
				onBack: this.onBack,
				onSelect: this.onShiftSelect,
			});
		}

		#renderSuccessScreen()
		{
			const { chatIdWithAiAdvice, parentWidget } = this.props;
			const { intentId } = this.state;

			return new SuccessScreen({
				chatIdWithAiAdvice,
				parentWidget,
				intentId,
				intentImage: makeIntentImagePath(intentId),
				testId: 'workday-intent-box',
				ref: this.bindSuccessScreenRef,
			});
		}

		#onIntentSent(intentId)
		{
			this.currentSliderPageRef = this.intentSelectionRef;

			if (intentId === WorkdayIntentId.WORKDAY)
			{
				this.setState(
					{ intentId, isSending: true },
					async () => {
						if (await startWorkday())
						{
							void this.#showSuccessScreen();
						}
						else
						{
							this.setState({ isSending: false });
							this.#showToast('TIMEMANMOBILE_WORKDAY_INTENT_BOX_ERROR_START');
						}
					},
				);

				return;
			}

			if (this.props.shifts.length > 1)
			{
				this.setState(
					{ intentId },
					() => {
						this.sliderRef?.nextSlide();
						this.currentSliderPageRef = this.shiftSelectionRef;
					},
				);

				return;
			}

			this.setState({ intentId }, this.onShiftSelect);
		}

		#onBack()
		{
			this.sliderRef?.prevSlide();
			this.currentSliderPageRef = this.intentSelectionRef;
		}

		async #onShiftSelect(shifts = this.props.shifts)
		{
			const { intentId } = this.state;

			if (intentId !== WorkdayIntentId.WORKDAY && intentId !== WorkdayIntentId.WEEKEND)
			{
				const addAbsenceResult = await addAbsence(intentId, shifts);

				if (addAbsenceResult.errors.some((error) => error.code === 'absence_unavailable'))
				{
					this.#closeWithCommonError();
				}
				else if (!addAbsenceResult.isSuccess || Type.isArrayFilled(addAbsenceResult.errors))
				{
					this.#showToast('TIMEMANMOBILE_WORKDAY_INTENT_BOX_ERROR_ABSENCE');
				}
				else
				{
					this.#onAbsenceSuccess();
				}

				return;
			}

			this.#onAbsenceSuccess();
		}

		#onAbsenceSuccess()
		{
			BX.postComponentEvent('workday-intent-box.onAbsenceAdded');

			void this.#showSuccessScreen();
		}

		async #showSuccessScreen()
		{
			await this.currentSliderPageRef?.fadeOut();

			const { parentWidget, chatIdWithAiAdvice } = this.props;
			const newHeight = SuccessScreen.getContentHeight(this.state.intentId, chatIdWithAiAdvice);

			parentWidget.setBottomSheetParams({ mediumPositionHeight: newHeight });
			parentWidget.setBottomSheetHeight(newHeight);

			this.setState(
				{ contentId: ContentId.SUCCESS_SCREEN },
				() => this.successScreenRef?.fadeIn(),
			);
		}

		#showToast(messageKey, parentWidget = this.props.parentWidget)
		{
			showToast({ message: Loc.getMessage(messageKey) }, parentWidget);
		}

		#closeWithCommonError()
		{
			this.props.parentWidget.close(() => {
				this.#showToast('TIMEMANMOBILE_WORKDAY_INTENT_BOX_ERROR', null);
			});
		}

		#bindIntentSelectionRef(ref)
		{
			this.intentSelectionRef = ref;
		}

		#bindShiftSelectionRef(ref)
		{
			this.shiftSelectionRef = ref;
		}

		#bindSuccessScreenRef(ref)
		{
			this.successScreenRef = ref;
		}
	}

	WorkdayIntentBox.defaultProps = {
		chatIdWithAiAdvice: 0,
		parentWidget: PageManager,
	};

	WorkdayIntentBox.propTypes = {
		intentList: PropTypes.arrayOf(
			PropTypes.shape({
				id: PropTypes.string.isRequired,
				label: PropTypes.string.isRequired,
			}),
		).isRequired,
		shifts: PropTypes.arrayOf(
			PropTypes.shape({
				start: PropTypes.string.isRequired,
				stop: PropTypes.string.isRequired,
				startTimestamp: PropTypes.number.isRequired,
				stopTimestamp: PropTypes.number.isRequired,
				scheduleType: PropTypes.string.isRequired,
			}),
		).isRequired,
		chatIdWithAiAdvice: PropTypes.number,
		parentWidget: PropTypes.object,
	};

	module.exports = { WorkdayIntentBox };
});
