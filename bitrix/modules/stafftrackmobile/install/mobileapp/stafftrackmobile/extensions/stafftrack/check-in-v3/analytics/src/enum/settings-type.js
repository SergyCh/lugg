/**
 * @module stafftrack/check-in-v3/analytics/src/enum/settings-type
 */
jn.define('stafftrack/check-in-v3/analytics/src/enum/settings-type', (require, exports, module) => {
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * @class SettingsTypeEnum
	 */
	class SettingsTypeEnum extends BaseEnum
	{
		static TURN_ON = new SettingsTypeEnum('TURN_ON', 'turn_on');
		static TURN_OFF = new SettingsTypeEnum('TURN_OFF', 'turn_off');
	}

	module.exports = { SettingsTypeEnum };
});
