/**
 * @module im/messenger/controller/recent/service/render/lib/convertor/vibecode-app
 */
jn.define('im/messenger/controller/recent/service/render/lib/convertor/vibecode-app', (require, exports, module) => {
	const commonConvertToRecentItems = require('im/messenger/controller/recent/service/render/lib/convertor/common');
	const {
		MuteAction,
		UnmuteAction,
		PinAction,
		UnpinAction,
		ReadAction,
		UnreadAction,
	} = require('im/messenger/lib/element/recent/item/action/action');

	const allowedActionIds = new Set([
		MuteAction.identifier,
		UnmuteAction.identifier,
		PinAction.identifier,
		UnpinAction.identifier,
		ReadAction.identifier,
		UnreadAction.identifier,
	]);

	function retainAllowedActions(item)
	{
		if (Array.isArray(item.actions))
		{
			return Object.assign(item, {
				actions: item.actions.filter((action) => allowedActionIds.has(action.identifier)),
			});
		}

		return item;
	}

	/**
	 * Application chats belong to an automatically managed system folder. Hiding them or adding
	 * them to a personal folder would either remove them from recent or be rejected by the server.
	 *
	 * @param {Array<RecentItem | object>} items
	 * @returns {Array<RecentWidgetItem | object>}
	 */
	function convertToRecentItems(items)
	{
		return commonConvertToRecentItems.call(this, items).map((item) => retainAllowedActions(item));
	}

	module.exports = convertToRecentItems;
});
