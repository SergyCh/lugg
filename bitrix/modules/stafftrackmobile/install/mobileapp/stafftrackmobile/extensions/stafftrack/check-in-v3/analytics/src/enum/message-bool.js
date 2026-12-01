/**
 * @module stafftrack/check-in-v3/analytics/src/enum/message-bool
 */
jn.define('stafftrack/check-in-v3/analytics/src/enum/message-bool', (require, exports, module) => {
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * @class MessageBoolEnum
	 */
	class MessageBoolEnum extends BaseEnum
	{
		static MESSAGE_Y = new MessageBoolEnum('MESSAGE_Y', 'message_Y');
		static MESSAGE_N = new MessageBoolEnum('MESSAGE_N', 'message_N');
	}

	module.exports = { MessageBoolEnum };
});
