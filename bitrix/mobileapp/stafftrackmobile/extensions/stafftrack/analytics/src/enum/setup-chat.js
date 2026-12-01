/**
 * @module stafftrack/analytics/src/enum/setup-chat
 */
jn.define('stafftrack/analytics/src/enum/setup-chat', (require, exports, module) => {
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * @class SetupChatEnum
	 */
	class SetupChatEnum extends BaseEnum
	{
		static TURN_ON = new SetupChatEnum('TURN_ON', 'turn_on');
		static TURN_OFF = new SetupChatEnum('TURN_OFF', 'turn_off');
	}

	module.exports = { SetupChatEnum };
});
