/**
 * @module more-menu/block/company/tariff-plate/src/enum/tariff-plate-state-enum
 */
jn.define('more-menu/block/company/tariff-plate/src/enum/tariff-plate-state-enum', (require, exports, module) => {
	const { Loc } = require('loc');
	const { BaseEnum } = require('utils/enums/base');

	const { Family } = require('more-menu/block/company/tariff-plate/src/const');
	const { TariffPlateCtaEnum } = require('more-menu/block/company/tariff-plate/src/enum/tariff-plate-cta-enum');
	const { TariffPlateSubtitleEnum } = require('more-menu/block/company/tariff-plate/src/enum/tariff-plate-subtitle-enum');

	const SUPPORTED_FAMILIES = new Set(Object.values(Family));

	/**
	 * Keeps the plate illustrated on portals whose license family ships no assets
	 * (getLicenseFamily() also returns nfr, tf, crm, team, company).
	 *
	 * @param {string} [family]
	 * @return {string}
	 */
	const resolveFamily = (family) => (SUPPORTED_FAMILIES.has(family) ? family : Family.BASIC);

	/**
	 * Per-state presentation config for the tariff plate, mirrors backend ALG-01.
	 * `image: null` means the icon is resolved by license family instead of the state.
	 *
	 * @extends {BaseEnum<TariffPlateStateEnum>}
	 */
	class TariffPlateStateEnum extends BaseEnum
	{
		static FREE = new TariffPlateStateEnum('free', {
			subtitle: TariffPlateSubtitleEnum.FREE_TOOLS,
			cta: TariffPlateCtaEnum.BUY,
		});

		static DEMO = new TariffPlateStateEnum('demo', {
			image: 'demo-active',
			background: 'basic',
			title: Loc.getMessage('M_TARIFF_PLATE_DEMO_NAME'),
			subtitle: TariffPlateSubtitleEnum.DEMO_DATE,
			cta: TariffPlateCtaEnum.BUY,
		});

		static DOWNGRADED = new TariffPlateStateEnum('downgraded', {
			subtitle: TariffPlateSubtitleEnum.EXPIRE_DATE,
			cta: TariffPlateCtaEnum.UPGRADE,
		});

		static ACTIVE = new TariffPlateStateEnum('active', {
			subtitle: TariffPlateSubtitleEnum.EXPIRE_DATE,
			cta: TariffPlateCtaEnum.UPGRADE,
		});

		static AUTOPAY = new TariffPlateStateEnum('autopay', {
			subtitle: TariffPlateSubtitleEnum.EXPIRE_DATE,
			cta: TariffPlateCtaEnum.UPGRADE,
		});

		static ALMOST_EXPIRED = new TariffPlateStateEnum('almostExpired', {
			image: 'expired',
			background: 'alert',
			subtitle: TariffPlateSubtitleEnum.DAYS_LEFT,
			cta: TariffPlateCtaEnum.BUY_CRITICAL,
		});

		static EXPIRED = new TariffPlateStateEnum('expired', {
			image: 'expired',
			background: 'alert',
			subtitle: TariffPlateSubtitleEnum.EXPIRED,
			cta: TariffPlateCtaEnum.BUY_CRITICAL,
		});

		/**
		 * Resolves the backend state code (e.g. 'expired') into the enum instance.
		 *
		 * @param {string} code
		 * @return {TariffPlateStateEnum}
		 */
		static fromCode(code)
		{
			return this.getEnums().find((item) => item.getName() === code) ?? this.ACTIVE;
		}

		getImage(family)
		{
			return this.getValue().image ?? resolveFamily(family);
		}

		getBackground(family)
		{
			return `bg-${this.getValue().background ?? resolveFamily(family)}`;
		}

		getTitle(tariffName)
		{
			return this.getValue().title ?? tariffName;
		}

		getSubtitle()
		{
			return this.getValue().subtitle;
		}

		getCta()
		{
			return this.getValue().cta;
		}
	}

	module.exports = { TariffPlateStateEnum: TariffPlateStateEnum.export() };
});
