/**
 * @module stafftrack/check-in-v3/more-menu
 */
jn.define('stafftrack/check-in-v3/more-menu', (require, exports, module) => {
	const { Color } = require('tokens');
	const { Loc } = require('loc');
	const { Icon } = require('ui-system/blocks/icon');
	const { BaseMenu, baseSectionType } = require('stafftrack/base-menu');
	const { CheckInSettings } = require('stafftrack/check-in-v3/settings');

	const ItemType = {
		SETTINGS: 'SETTINGS',
		HELP: 'HELP',
		MAP_DATA: 'MAP_DATA',
	};

	// The tiles come from the OpenStreetMap database, and its terms have to reach whoever looks at
	// the map. The credit drawn over the map is deliberately not tappable, so that a miss on the map
	// never opens a browser - which leaves this item as the only way to those terms.
	const MAP_DATA_URL = 'https://www.openstreetmap.org/copyright';

	class MoreMenu extends BaseMenu
	{
		getItems()
		{
			return [
				{
					id: ItemType.SETTINGS,
					sectionCode: baseSectionType,
					testId: 'more-menu-settings',
					title: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_MORE_MENU_SETTINGS'),
					iconName: Icon.SETTINGS.getIconName(),
					styles: {
						icon: {
							color: Color.base3.toHex(),
						},
					},
				},
				{
					id: ItemType.HELP,
					sectionCode: baseSectionType,
					testId: 'more-menu-help',
					title: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_MORE_MENU_HELP'),
					iconName: Icon.QUESTION.getIconName(),
					styles: {
						icon: {
							color: Color.base3.toHex(),
						},
					},
				},
				{
					id: ItemType.MAP_DATA,
					sectionCode: baseSectionType,
					testId: 'more-menu-map-data',
					title: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_MORE_MENU_MAP_DATA'),
					iconName: Icon.INFO_CIRCLE.getIconName(),
					styles: {
						icon: {
							color: Color.base3.toHex(),
						},
					},
				},
			];
		}

		onItemSelected(item)
		{
			switch (item.id)
			{
				case ItemType.SETTINGS:
					CheckInSettings.open({ parentWidget: this.layoutWidget });
					break;

				case ItemType.HELP:
					helpdesk.openHelpArticle('28482334');
					break;

				case ItemType.MAP_DATA:
					// The sheet parameters are the ones the neighbouring screens of the check-in use,
					// but an external address is handed to the system browser anyway - and the page
					// of OpenStreetMap cannot be embedded either, it forbids that itself. They are
					// kept for the day the address moves onto the portal; no title for the same
					// reason - the browser takes the heading from the page, not from here.
					PageManager.openPage({
						url: MAP_DATA_URL,
						cache: false,
						useSearchBar: false,
						backdrop: {
							mediumPositionPercent: 80,
							onlyMediumPosition: false,
							swipeContentAllowed: false,
							horizontalSwipeAllowed: false,
						},
					});
					break;

				default:
					break;
			}
		}
	}

	module.exports = { MoreMenu };
});
