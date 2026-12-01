/**
 * @module stafftrack/analytics/src/enum/checkin-open
 */
jn.define('stafftrack/analytics/src/enum/checkin-open', (require, exports, module) => {
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * @class CheckinOpenEnum
	 */
	class CheckinOpenEnum extends BaseEnum
	{
		static AVA_MENU = new CheckinOpenEnum('AVA_MENU', 'ava_menu');
		static CHAT = new CheckinOpenEnum('CHAT', 'chat');
	}

	module.exports = { CheckinOpenEnum };
});
