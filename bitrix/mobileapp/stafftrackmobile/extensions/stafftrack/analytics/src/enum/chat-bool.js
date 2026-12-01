/**
 * @module stafftrack/analytics/src/enum/chat-bool
 */
jn.define('stafftrack/analytics/src/enum/chat-bool', (require, exports, module) => {
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * @class ChatBoolEnum
	 */
	class ChatBoolEnum extends BaseEnum
	{
		static CHAT_Y = new ChatBoolEnum('CHAT_Y', 'chat_Y');
		static CHAT_N = new ChatBoolEnum('CHAT_N', 'chat_N');
	}

	module.exports = { ChatBoolEnum };
});
