/**
 * @module stafftrack/analytics/src/enum/helpdesk
 */
jn.define('stafftrack/analytics/src/enum/helpdesk', (require, exports, module) => {
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * @class HelpdeskEnum
	 */
	class HelpdeskEnum extends BaseEnum
	{
		static AVA_MENU = new HelpdeskEnum('AVA_MENU', 'ava_menu');
		static CHAT = new HelpdeskEnum('CHAT', 'chat');
	}

	module.exports = { HelpdeskEnum };
});
