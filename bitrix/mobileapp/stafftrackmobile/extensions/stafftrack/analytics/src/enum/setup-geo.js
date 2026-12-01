/**
 * @module stafftrack/analytics/src/enum/setup-geo
 */
jn.define('stafftrack/analytics/src/enum/setup-geo', (require, exports, module) => {
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * @class SetupGeoEnum
	 */
	class SetupGeoEnum extends BaseEnum
	{
		static TURN_ON = new SetupGeoEnum('TURN_ON', 'turn_on');
		static TURN_OFF = new SetupGeoEnum('TURN_OFF', 'turn_off');
	}

	module.exports = { SetupGeoEnum };
});
