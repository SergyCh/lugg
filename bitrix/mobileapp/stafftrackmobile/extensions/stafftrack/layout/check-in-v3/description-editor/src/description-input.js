/**
 * @module stafftrack/layout/check-in-v3/description-editor/src/description-input
 */
jn.define('stafftrack/layout/check-in-v3/description-editor/src/description-input', (require, exports, module) => {
	const { Color, Indent } = require('tokens');
	const { Loc } = require('loc');
	const { PureComponent } = require('layout/pure-component');
	const { Text7 } = require('ui-system/typography/text');
	const { TextAreaInput, InputDesign, InputMode } = require('ui-system/form/inputs/textarea');

	// The height the field holds until the sheet reports the place it leaves for it.
	const INITIAL_HEIGHT = 120;

	// The line of the characters left holds its place with nothing to show, so the opacity of its
	// text is what tells the two states apart.
	const REMAINDER_SHOWN = 1;
	const REMAINDER_HIDDEN = 0;

	/**
	 * The field with the description of the check-in and the line with the characters left under it.
	 *
	 * The field takes the whole height the sheet leaves it, and that height has to be measured: the
	 * text area of the design system is drawn to the number of pixels it is given, and without a
	 * number it grows by its content and scrolls nothing. Only the field is measured, so the line
	 * below keeps its own height out of that measure.
	 *
	 * The value comes back on every render, because the editor may be opened over an existing draft;
	 * the input ignores a value equal to the one it already holds, so a fast input is not cut by that.
	 * @extends {LayoutComponent<CheckInDescriptionInputProps, CheckInDescriptionInputState>}
	 */
	class CheckInDescriptionInput extends PureComponent
	{
		/**
		 * @param {CheckInDescriptionInputProps} props
		 */
		constructor(props)
		{
			super(props);

			this.state = {
				height: INITIAL_HEIGHT,
			};
		}

		/**
		 * The measured row keeps its height from the layout of the sheet and not from the field
		 * inside it, so the field drawn into the measure never moves the measure itself.
		 * @param {{ height: number }} layout
		 */
		#handleLayout = ({ height }) => {
			if (height > 0 && height !== this.state.height)
			{
				this.setState({ height });
			}
		};

		render()
		{
			return View(
				{
					style: {
						flexGrow: 1,
						flexShrink: 1,
					},
				},
				View(
					{
						style: {
							flexGrow: 1,
							flexShrink: 1,
							// The measured row starts from nothing of its own, so its height comes from
							// the place the sheet leaves and never from the text inside the field. A row
							// that counts its content into the measure grows by the field it measures and
							// hands the field a taller height on the next layout - a text of nothing but
							// line breaks walks that loop up until the layout breaks.
							flexBasis: 0,
						},
						onLayout: this.#handleLayout,
					},
					this.#renderField(),
				),
				this.#renderRemainder(),
			);
		}

		/**
		 * The field is asked for no `errorText`: the design system draws that text over the bottom of
		 * the field (`position: absolute`), where the row of the chips stands now, and the number
		 * would be read from under a chip. Nothing else is lost by that - the same absence drops the
		 * bottom padding the design system reserved in the container for that very text.
		 */
		#renderField()
		{
			const {
				testId,
				description,
				hasInputError,
				maxLength,
				onChangeDescription,
			} = this.props;

			return TextAreaInput({
				testId: testId('description'),
				value: description,
				height: this.state.height,
				showCharacterCount: false,
				maxLength,
				error: hasInputError,
				mode: InputMode.NAKED,
				design: hasInputError ? InputDesign.PRIMARY : InputDesign.LIGHT_GREY,
				multiline: true,
				placeholder: Loc.getMessage('M_STAFFTRACK_CHECK_IN_DESCRIPTION_EDITOR_PLACEHOLDER'),
				onChange: onChangeDescription,
			});
		}

		/**
		 * The characters left, in the flow of the sheet and in the typography the design system gives
		 * its own error text. The line is drawn whatever the state of the input is and goes
		 * transparent while there is nothing to tell: the height of the sheet must not jump at the
		 * moment the limit is reached.
		 */
		#renderRemainder()
		{
			const { testId, hasInputError, remainderCharacters } = this.props;

			return Text7({
				testId: testId('remainder'),
				text: String(remainderCharacters),
				numberOfLines: 1,
				style: {
					// The gap the design system kept for the error text of the field.
					marginBottom: Indent.S.toNumber(),
					color: Color.accentMainAlert.toHex(hasInputError ? REMAINDER_SHOWN : REMAINDER_HIDDEN),
				},
			});
		}
	}

	module.exports = {
		/**
		 * @param {CheckInDescriptionInputProps} props
		 * @return {CheckInDescriptionInput}
		 */
		CheckInDescriptionInput: (props) => new CheckInDescriptionInput(props),
	};
});
