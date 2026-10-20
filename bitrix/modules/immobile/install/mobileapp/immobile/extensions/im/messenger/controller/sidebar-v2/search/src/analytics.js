/**
 * @module im/messenger/controller/sidebar-v2/search/src/analytics
 */
jn.define('im/messenger/controller/sidebar-v2/search/src/analytics', (require, exports, module) => {
	const { AnalyticsEvent } = require('analytics');
	const { Analytics } = require('im/messenger/const/analytics');
	const { AnalyticsHelper } = require('im/messenger/provider/services/analytics/helper');

	/**
	 * @class SidebarSearchAnalytics
	 */
	class SidebarSearchAnalytics
	{
		constructor(dialogHelper)
		{
			this.dialogHelper = dialogHelper;

			this.analytics = this.getCommonAnalyticsData();
		}

		get isAllowedAnalytics()
		{
			return true;
		}

		sendOpenSearchEvent()
		{
			const event = (new AnalyticsEvent(this.analytics))
				.setEvent(Analytics.Event.openSearch)
			;
			this.sendEvent(event);
		}

		sendStartSearchEvent()
		{
			const event = (new AnalyticsEvent(this.analytics))
				.setEvent(Analytics.Event.startSearch)
			;
			this.sendEvent(event);
		}

		sendSearchResultEventNotFound()
		{
			const event = (new AnalyticsEvent(this.analytics))
				.setEvent(Analytics.Event.searchResult)
				.setStatus(Analytics.Status.notFound)
			;
			this.sendEvent(event);
		}

		sendSearchResultEventSuccess()
		{
			const event = (new AnalyticsEvent(this.analytics))
				.setEvent(Analytics.Event.searchResult)
				.setStatus(Analytics.Status.success)
			;
			this.sendEvent(event);
		}

		sendCancelSearchEvent()
		{
			const event = (new AnalyticsEvent(this.analytics))
				.setEvent(Analytics.Event.cancelSearch)
			;
			this.sendEvent(event);
		}

		sendSelectSearchResultEvent(position)
		{
			const event = (new AnalyticsEvent(this.analytics))
				.setEvent(Analytics.Event.selectSearchResult)
				.setP3(`position_${position}`)
			;
			this.sendEvent(event);
		}

		sendBackToSearchEvent()
		{
			const event = (new AnalyticsEvent(this.analytics))
				.setEvent(Analytics.Event.backToSearch);
			this.sendEvent(event);
		}

		/**
		 * @param {AnalyticsEvent} event
		 */
		sendEvent(event)
		{
			if (this.isAllowedAnalytics)
			{
				event.send();
			}
		}

		getCommonAnalyticsData()
		{
			// Project-aware resolvers, as in the rest of the emitters: a chat under a project
			// reports category project, a project root chat reports p1 chatType_project.
			// getP1ByDialog also covers the AI assistant and notes branches. The chat type axis
			// lives in p1 only, mirroring web MessageSearch, which sends no type at all.
			const dialog = this.dialogHelper?.dialogModel;

			return new AnalyticsEvent()
				.setTool('im')
				.setCategory(AnalyticsHelper.getCategoryByChat(dialog))
				.setSection(Analytics.Section.chatSidebar)
				.setP1(dialog ? AnalyticsHelper.getP1ByDialog(dialog) : `chatType_${Analytics.Type.Dialog.custom}`)
			;
		}
	}

	module.exports = {
		SidebarSearchAnalytics,
		AnalyticsEvent,
	};
});
