/**
 * @module im/messenger/provider/services/analytics/src/recent
 */
jn.define('im/messenger/provider/services/analytics/src/recent', (require, exports, module) => {
	const { AnalyticsEvent } = require('analytics');
	const { Analytics, NavigationTabId } = require('im/messenger/const');
	const { getLoggerWithContext } = require('im/messenger/lib/logger');
	const { AnalyticsHelper } = require('im/messenger/provider/services/analytics/helper');

	const TYPE_BY_TAB_ID = {
		[NavigationTabId.chats]: Analytics.Type.Dialog.chat,
		[NavigationTabId.task]: Analytics.Type.Dialog.tasks,
	};

	const SECTION_BY_TAB_ID = {
		[NavigationTabId.chats]: Analytics.Section.chatTab,
		[NavigationTabId.task]: Analytics.Section.taskTab,
	};

	/**
	 * @class RecentAnalytics
	 */
	class RecentAnalytics
	{
		constructor()
		{
			/** @private */
			this.logger = getLoggerWithContext('analytics-service', this);
		}

		/**
		 * @param {string} tabId
		 */
		sendTapShowUnread(tabId)
		{
			this.#sendRecentListEvent(Analytics.Event.showUnread, tabId);
		}

		/**
		 * @param {string} tabId
		 */
		sendTapReadAll(tabId)
		{
			this.#sendRecentListEvent(Analytics.Event.readAll, tabId);
		}

		/**
		 * @desc Inside a project's nested navigation the list belongs to one project: the event
		 *       reports c_section project and carries no tab type. Outside it only the chats and
		 *       the tasks tab have a markup of their own, the rest report neither field.
		 * @param {string} event
		 * @param {string} tabId
		 */
		#sendRecentListEvent(event, tabId)
		{
			const analytics = new AnalyticsEvent()
				.setTool(Analytics.Tool.im)
				.setCategory(Analytics.Category.messenger)
				.setEvent(event)
			;

			if (AnalyticsHelper.isInsideProjectNavigation())
			{
				analytics.setSection(Analytics.Section.project).send();

				return;
			}

			if (TYPE_BY_TAB_ID[tabId])
			{
				analytics.setType(TYPE_BY_TAB_ID[tabId]);
			}

			if (SECTION_BY_TAB_ID[tabId])
			{
				analytics.setSection(SECTION_BY_TAB_ID[tabId]);
			}

			analytics.send();
		}
	}

	module.exports = { RecentAnalytics };
});
