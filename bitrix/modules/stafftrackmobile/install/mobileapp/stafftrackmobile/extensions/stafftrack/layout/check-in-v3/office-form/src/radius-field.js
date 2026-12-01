/**
 * @module stafftrack/layout/check-in-v3/office-form/src/radius-field
 */
jn.define('stafftrack/layout/check-in-v3/office-form/src/radius-field', (require, exports, module) => {
	const { Loc } = require('loc');
	const { Color, Component, Indent } = require('tokens');
	const { PureComponent } = require('layout/pure-component');
	const { Text7 } = require('ui-system/typography/text');
	const {
		ChipButton,
		ChipButtonDesign,
		ChipButtonMode,
		ChipButtonSize,
	} = require('ui-system/blocks/chips/chip-button');
	const { createTestIdGenerator } = require('utils/test');

	// The set of Dictionary\OfficeGeoRadius: a radius outside it is refused on the server.
	const OFFICE_RADIUS_VALUES = Object.freeze([30, 50, 100, 300]);

	class RadiusField extends PureComponent
	{
		/**
		 * @param {RadiusFieldProps} props
		 */
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				prefix: 'radius',
				context: this,
			});
		}

		render()
		{
			const { style } = this.props;

			return View(
				{
					testId: this.getTestId(),
					style: {
						paddingHorizontal: Component.paddingLr.toNumber(),
						paddingTop: Indent.XL.toNumber(),
						...style,
					},
				},
				Text7({
					testId: this.getTestId('hint'),
					text: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_RADIUS_HINT'),
					color: Color.base3,
					accent: true,
				}),
				View(
					{
						style: {
							flexDirection: 'row',
							marginTop: Indent.XS.toNumber(),
						},
					},
					...OFFICE_RADIUS_VALUES.map((radius, index) => this.#renderValue(radius, index)),
				),
			);
		}

		#renderValue(radius, index)
		{
			const { value, disabled, onChange } = this.props;
			const selected = radius === value;
			const isLast = index === OFFICE_RADIUS_VALUES.length - 1;

			return ChipButton({
				testId: this.getTestId(String(radius)),
				text: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_RADIUS_VALUE', { '#RADIUS#': String(radius) }),
				design: selected ? ChipButtonDesign.PRIMARY : ChipButtonDesign.BLACK,
				mode: selected ? ChipButtonMode.SOLID : ChipButtonMode.OUTLINE,
				size: ChipButtonSize.M,
				disabled: Boolean(disabled),
				onClick: () => onChange?.(radius),
				style: {
					flex: 1,
					minWidth: 0,
					marginRight: isLast ? 0 : Indent.M.toNumber(),
				},
			});
		}
	}

	module.exports = { RadiusField, OFFICE_RADIUS_VALUES };
});
