/**
 * @module stafftrack/check-in-v3/analytics/src/enum/drawer-open-section
 */
jn.define('stafftrack/check-in-v3/analytics/src/enum/drawer-open-section', (require, exports, module) => {
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * @class DrawerOpenSectionEnum
	 */
	class DrawerOpenSectionEnum extends BaseEnum
	{
		static AVA_MENU = new DrawerOpenSectionEnum('AVA_MENU', 'ava_menu');
		static CHECKIN = new DrawerOpenSectionEnum('CHECKIN', 'checkin');
		static CHAT = new DrawerOpenSectionEnum('CHAT', 'chat');
		static SETTINGS = new DrawerOpenSectionEnum('SETTINGS', 'settings');
	}

	module.exports = { DrawerOpenSectionEnum };
});
