/**
 * @module more-menu/block/company/tariff-plate/src/enum/tariff-plate-subtitle-enum
 */
jn.define('more-menu/block/company/tariff-plate/src/enum/tariff-plate-subtitle-enum', (require, exports, module) => {
	const { Color } = require('tokens');
	const { Loc } = require('loc');
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * Subtitle text + color for the tariff plate. Each variant builds its own
	 * localized phrase as a single message with the value inside (#VALUE#).
	 * Critical states stay a plain alert-colored line, they are not badges.
	 *
	 * @extends {BaseEnum<TariffPlateSubtitleEnum>}
	 */
	class TariffPlateSubtitleEnum extends BaseEnum
	{
		static FREE_TOOLS = new TariffPlateSubtitleEnum('freeTools', {
			color: Color.base2,
			format: () => Loc.getMessage('M_TARIFF_PLATE_FREE_TOOLS'),
		});

		static EXPIRE_DATE = new TariffPlateSubtitleEnum('expireDate', {
			color: Color.base2,
			format: ({ expireText }) => (
				expireText
					? Loc.getMessage('M_TARIFF_PLATE_EXPIRE_DATE', { '#VALUE#': expireText })
					: null
			),
		});

		static DEMO_DATE = new TariffPlateSubtitleEnum('demoDate', {
			color: Color.base2,
			format: ({ expireText }) => (
				expireText
					? Loc.getMessage('M_TARIFF_PLATE_DEMO_DATE', { '#VALUE#': expireText })
					: null
			),
		});

		static DAYS_LEFT = new TariffPlateSubtitleEnum('daysLeft', {
			color: Color.accentMainAlert,
			format: ({ daysLeft = 0 }) => (
				Loc.getMessagePlural('M_TARIFF_PLATE_DAYS_LEFT', daysLeft, { '#VALUE#': daysLeft })
			),
		});

		static EXPIRED = new TariffPlateSubtitleEnum('expired', {
			color: Color.accentMainAlert,
			format: () => Loc.getMessage('M_TARIFF_PLATE_EXPIRED'),
		});

		/**
		 * @param {{expireText: ?string, daysLeft: ?number}} data
		 * @return {{text: string, color: object}|null}
		 */
		build(data)
		{
			const { color, format } = this.getValue();
			const text = format(data);

			return text ? { text, color } : null;
		}
	}

	module.exports = { TariffPlateSubtitleEnum: TariffPlateSubtitleEnum.export() };
});
