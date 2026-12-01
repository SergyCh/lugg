/**
 * @module stafftrack/check-in-v3/analytics/src/enum/drawer-open-element
 */
jn.define('stafftrack/check-in-v3/analytics/src/enum/drawer-open-element', (require, exports, module) => {
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * @class DrawerOpenElementEnum
	 */
	class DrawerOpenElementEnum extends BaseEnum
	{
		static TOOLS_BLOCK = new DrawerOpenElementEnum('TOOLS_BLOCK', 'tools_block');
		static WORKDAY_WIDGET = new DrawerOpenElementEnum('WORKDAY_WIDGET', 'workday_widget');
		static ADD_CHECKIN_BUTTON = new DrawerOpenElementEnum('ADD_CHECKIN_BUTTON', 'add_checkin_button');
		static TIMELINE = new DrawerOpenElementEnum('TIMELINE', 'timeline');
		static CHAT_ATTACH = new DrawerOpenElementEnum('CHAT_ATTACH', 'chat_attach');
		static CHAT_ATTACH_QR = new DrawerOpenElementEnum('CHAT_ATTACH_QR', 'chat_attach_qr');
		static ACCESS_ALERT = new DrawerOpenElementEnum('ACCESS_ALERT', 'access_alert');
		static MORE_MENU = new DrawerOpenElementEnum('MORE_MENU', 'more_menu');

		/**
		 * The element an opening source stands for. Only the sources are reachable by value: an element
		 * of another path taken as a source would be counted as an opening from the chat.
		 *
		 * @param {string|null} [source] one of the values of SRC-01
		 * @return {DrawerOpenElementEnum|null}
		 */
		static getBySource(source)
		{
			const sourceElements = [DrawerOpenElementEnum.CHAT_ATTACH, DrawerOpenElementEnum.CHAT_ATTACH_QR];

			return sourceElements.find((element) => element.getValue() === source) ?? null;
		}
	}

	module.exports = { DrawerOpenElementEnum };
});
