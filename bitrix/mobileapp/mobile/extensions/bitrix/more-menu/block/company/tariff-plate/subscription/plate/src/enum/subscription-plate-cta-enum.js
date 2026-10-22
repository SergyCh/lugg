/**
 * @module more-menu/block/company/tariff-plate/subscription/plate/src/enum/subscription-plate-cta-enum
 */
jn.define('more-menu/block/company/tariff-plate/subscription/plate/src/enum/subscription-plate-cta-enum', (require, exports, module) => {
	const { Color } = require('tokens');
	const { Loc } = require('loc');
	const { BaseEnum } = require('utils/enums/base');
	const { ChipButtonMode, ChipButtonDesign, ChipButtonSize } = require('ui-system/blocks/chips/chip-button');

	/**
	 * Purchase CTA presentation for the subscription card. The call looks the same wherever it is
	 * drawn, so the preset owns the look outright and no state has a say in it.
	 *
	 * @extends {BaseEnum<SubscriptionPlateCtaEnum>}
	 */
	class SubscriptionPlateCtaEnum extends BaseEnum
	{
		static BUY = new SubscriptionPlateCtaEnum('buy', {
			text: Loc.getMessage('M_TARIFF_PLATE_SUBSCRIPTION_BUY'),
			chip: () => ({
				mode: ChipButtonMode.OUTLINE,
				design: ChipButtonDesign.PRIMARY,
				size: ChipButtonSize.M,
				rounded: false,
				// OUTLINE fills itself with bgPrimary, a white patch on the dark card: repeat the card color
				backgroundColor: Color.bgContentSecondaryInvert,
			}),
		});

		getText()
		{
			return this.getValue().text;
		}

		/**
		 * @return {object}
		 */
		getChipProps()
		{
			return this.getValue().chip();
		}
	}

	module.exports = { SubscriptionPlateCtaEnum: SubscriptionPlateCtaEnum.export() };
});
