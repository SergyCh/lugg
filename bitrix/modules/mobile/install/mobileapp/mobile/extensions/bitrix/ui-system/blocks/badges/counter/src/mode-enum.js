/**
 * @module ui-system/blocks/badges/counter/src/mode-enum
 */
jn.define('ui-system/blocks/badges/counter/src/mode-enum', (require, exports, module) => {
	const { Color } = require('tokens');
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * @class BadgeCounterModeType
	 * @template TBadgeModeType
	 * @extends {BaseEnum<BadgeCounterModeType>}
	 */
	class BadgeCounterMode extends BaseEnum
	{
		static PRIMARY = new BadgeCounterMode('PRIMARY', {
			color: Color.baseWhiteFixed,
			backgroundColor: Color.accentMainPrimary,
		});

		static ALERT = new BadgeCounterMode('ALERT', {
			color: Color.baseWhiteFixed,
			backgroundColor: Color.accentMainAlert,
		});

		static SUCCESS = new BadgeCounterMode('SUCCESS', {
			color: Color.baseWhiteFixed,
			backgroundColor: Color.accentMainSuccess,
		});

		static GREY = new BadgeCounterMode('GREY', {
			color: Color.baseWhiteFixed,
			backgroundColor: Color.base5,
		});

		static LIGHT_GREY = new BadgeCounterMode('LIGHT_GREY', {
			color: Color.base3,
			backgroundColor: Color.base7,
		});

		static LIGHT_GREY_ACCENT = new BadgeCounterMode('LIGHT_GREY_ACCENT', {
			color: Color.base4,
			backgroundColor: Color.base7,
		});

		static LIGHT_GREY_NAVIGATION = new BadgeCounterMode('LIGHT_GREY_NAVIGATION', {
			color: Color.base5,
			backgroundColor: Color.base7,
		});

		static WHITE = new BadgeCounterMode('WHITE', {
			color: Color.base3,
			backgroundColor: Color.base8,
		});

		getColor()
		{
			return this.getValue().color;
		}

		getBackgroundColor()
		{
			return this.getValue().backgroundColor;
		}
	}

	module.exports = { BadgeCounterMode };
});
