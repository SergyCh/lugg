/**
 * @module more-menu/block/company/tariff-plate/src/enum/tariff-plate-cta-enum
 */
jn.define('more-menu/block/company/tariff-plate/src/enum/tariff-plate-cta-enum', (require, exports, module) => {
	const { ChipButtonMode, ChipButtonSize } = require('ui-system/blocks/chips/chip-button');
	const { LinkDesign, LinkMode } = require('ui-system/blocks/link');
	const { Color } = require('tokens');
	const { Loc } = require('loc');
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * Purchase CTA presentation for the tariff plate. A preset carries either `chip` or `link` props
	 * of the single call rendered in the tariff card: buying is a chip button, upgrading is a plain
	 * text link. Ask isLink() which component to build, then spread getViewProps().
	 *
	 * @extends {BaseEnum<TariffPlateCtaEnum>}
	 */
	class TariffPlateCtaEnum extends BaseEnum
	{
		static BUY = new TariffPlateCtaEnum('buy', {
			text: Loc.getMessage('M_TARIFF_PLATE_BUY_TARIFF'),
			chip: () => ({
				mode: ChipButtonMode.SOLID,
				size: ChipButtonSize.L,
				rounded: false,
				backgroundColor: Color.accentMainSuccess,
			}),
		});

		static UPGRADE = new TariffPlateCtaEnum('upgrade', {
			text: Loc.getMessage('M_TARIFF_PLATE_UPGRADE_TARIFF'),
			link: () => ({
				mode: LinkMode.PLAIN,
				design: LinkDesign.PRIMARY,
			}),
		});

		// same label as BUY, other color: the alert card keeps the neutral blue chip instead of the green one
		static BUY_CRITICAL = new TariffPlateCtaEnum('buyCritical', {
			text: Loc.getMessage('M_TARIFF_PLATE_BUY_TARIFF'),
			chip: () => ({
				mode: ChipButtonMode.SOLID,
				size: ChipButtonSize.L,
				rounded: false,
				backgroundColor: Color.accentMainPrimary,
			}),
		});

		getText()
		{
			return this.getValue().text;
		}

		/**
		 * @return {boolean}
		 */
		isLink()
		{
			return Boolean(this.getValue().link);
		}

		/**
		 * @return {object}
		 */
		getViewProps()
		{
			const { chip, link } = this.getValue();

			return link ? link() : chip();
		}
	}

	module.exports = { TariffPlateCtaEnum: TariffPlateCtaEnum.export() };
});
