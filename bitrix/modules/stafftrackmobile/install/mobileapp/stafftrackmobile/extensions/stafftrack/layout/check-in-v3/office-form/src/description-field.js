/**
 * @module stafftrack/layout/check-in-v3/office-form/src/description-field
 */
jn.define('stafftrack/layout/check-in-v3/office-form/src/description-field', (require, exports, module) => {
	const { Loc } = require('loc');
	const { Type } = require('type');
	const { Color, Component, Indent } = require('tokens');
	const { PureComponent } = require('layout/pure-component');
	const { TextAreaInput } = require('ui-system/form/inputs/textarea');
	const { Text7 } = require('ui-system/typography/text');
	const { TextInput } = require('ui-system/typography/text-input');
	const { createTestIdGenerator } = require('utils/test');
	const {
		applyDescriptionInput,
		countCharacters,
		DESCRIPTION_COUNTER_FROM,
		DESCRIPTION_MAX_LENGTH,
	} = require('stafftrack/layout/check-in-v3/office-form/src/description');

	/**
	 * @param {OfficeDescriptionFieldProps} props
	 * @return {string}
	 */
	const readValue = (props) => (Type.isString(props.value) ? props.value : '');

	/**
	 * The description of the office: plain text within the limit of the server, counted in code points.
	 *
	 * The stock length limit and counter of the input count UTF-16 units, so the field keeps neither and
	 * checks every change itself: a character typed at the limit is refused, and a pasted text is cut to
	 * the room left and explained under the field until the next change. The counter shows up near the
	 * limit, and the error of the form stands under the field as well.
	 *
	 * @extends {LayoutComponent<OfficeDescriptionFieldProps, OfficeDescriptionFieldState>}
	 */
	class OfficeDescriptionField extends PureComponent
	{
		/**
		 * The text the field took last. The form hands it back as the value a render later, and a render of
		 * the field in between must not draw the older value into the input.
		 *
		 * @type {string}
		 */
		#value;

		/**
		 * The text the field took in place of the one the input shows: a refused or a cut change. The input
		 * hands its text view the value as `value`, and a value that view was given before does not reach it
		 * again, so this text is forced into the view on the next render of the input - and only then: a value
		 * forced on every render would bring an older text back over the one typed meanwhile.
		 *
		 * @type {?string}
		 */
		#textToForce = null;

		/**
		 * @param {OfficeDescriptionFieldProps} props
		 */
		constructor(props)
		{
			super(props);

			this.#value = readValue(props);
			this.state = {
				isTruncated: false,
				refusedChanges: 0,
			};

			this.getTestId = createTestIdGenerator({ context: this });
		}

		/**
		 * @param {OfficeDescriptionFieldProps} nextProps
		 */
		componentWillReceiveProps(nextProps)
		{
			// a value the form sets itself: a draft, the description of another employee, an emptied form
			if (nextProps.value !== this.props.value)
			{
				this.#value = readValue(nextProps);
			}
		}

		render()
		{
			const { errorText } = this.props;

			return View(
				{
					testId: this.getTestId(),
					style: {
						paddingHorizontal: Component.paddingLr.toNumber(),
						paddingTop: Indent.XL.toNumber(),
					},
				},
				TextAreaInput({
					testId: this.getTestId('input'),
					value: this.#value,
					label: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_DESCRIPTION_TITLE'),
					placeholder: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_DESCRIPTION_PLACEHOLDER'),
					height: null,
					showCharacterCount: false,
					error: Type.isStringFilled(errorText),
					element: this.#renderTextInput,
					onChange: this.#handleChange,
				}),
				this.#renderNotes(),
			);
		}

		/**
		 * @param {Object} fieldProps
		 */
		#renderTextInput = (fieldProps) => {
			if (fieldProps.value !== this.#textToForce)
			{
				return TextInput(fieldProps);
			}

			this.#textToForce = null;

			return TextInput({ ...fieldProps, forcedValue: fieldProps.value });
		};

		#renderNotes()
		{
			const { errorText } = this.props;
			const { isTruncated } = this.state;
			const count = countCharacters(this.#value);
			const hasError = Type.isStringFilled(errorText);
			const hasCounter = count >= DESCRIPTION_COUNTER_FROM;

			if (!hasError && !isTruncated && !hasCounter)
			{
				return null;
			}

			return View(
				{
					style: {
						flexDirection: 'row',
						marginTop: Indent.XS.toNumber(),
					},
				},
				View(
					{
						style: {
							flex: 1,
						},
					},
					hasError ? Text7({
						testId: this.getTestId('error'),
						text: errorText,
						color: Color.accentMainAlert,
					}) : null,
					isTruncated ? Text7({
						testId: this.getTestId('notice'),
						text: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_DESCRIPTION_TRUNCATED'),
						color: Color.base3,
					}) : null,
				),
				hasCounter ? Text7({
					testId: this.getTestId('counter'),
					text: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_DESCRIPTION_COUNTER', {
						'#COUNT#': String(count),
						'#LIMIT#': String(DESCRIPTION_MAX_LENGTH),
					}),
					color: Color.base3,
					style: {
						marginLeft: Indent.M.toNumber(),
					},
				}) : null,
			);
		}

		/**
		 * @param {string} next
		 */
		#handleChange = (next) => {
			const previous = this.#value;
			if (next === previous)
			{
				return;
			}

			const { value, truncated } = applyDescriptionInput(previous, next);
			if (value !== next)
			{
				this.#textToForce = value;
			}

			if (value === previous)
			{
				// The input already shows the refused text and the value it is handed stays the same, so only
				// a render of the field of its own brings that value back to the screen.
				this.setState({
					isTruncated: truncated || this.state.isTruncated,
					refusedChanges: this.state.refusedChanges + 1,
				});

				return;
			}

			this.#value = value;
			this.props.onChange?.(value);
			this.setState({ isTruncated: truncated });
		};
	}

	module.exports = { OfficeDescriptionField };
});
