/**
 * @module im/messenger/provider/services/analytics/src/forward
 */
jn.define('im/messenger/provider/services/analytics/src/forward', (require, exports, module) => {
	const { Type } = require('type');
	const { AnalyticsEvent } = require('analytics');

	const { Analytics } = require('im/messenger/const');
	const { DialogHelper } = require('im/messenger/lib/helper');
	const { serviceLocator } = require('im/messenger/lib/di/service-locator');
	const { getLoggerWithContext } = require('im/messenger/lib/logger');

	const { AnalyticsHelper } = require('im/messenger/provider/services/analytics/helper');

	/**
	 * @class ForwardAnalytics
	 * @description Events of the forward recipient picker (c_section=forward)
	 */
	class ForwardAnalytics
	{
		constructor()
		{
			/**
			 * @private
			 * @type {MessengerCoreStore}
			 */
			this.store = serviceLocator.get('core').getStore();

			/** @private */
			this.logger = getLoggerWithContext('analytics-service', this);
		}

		/**
		 * @param {{ fromDialogId: DialogId, tab: string }} params
		 */
		sendStartSearch({ fromDialogId, tab })
		{
			try
			{
				const dialog = this.#getDialog(fromDialogId);
				if (!dialog)
				{
					return;
				}

				new AnalyticsEvent()
					.setTool(Analytics.Tool.im)
					.setCategory(AnalyticsHelper.getCategoryByChatType(dialog.type))
					.setEvent(Analytics.Event.startSearch)
					.setSection(Analytics.Section.forward)
					.setSubSection(tab)
					.setP1(AnalyticsHelper.getP1ByDialog(dialog))
					.setP2(AnalyticsHelper.getP2ByUserType())
					.send()
				;
			}
			catch (error)
			{
				this.logger.error('sendStartSearch error', error);
			}
		}

		/**
		 * @param {{
		 *     fromDialogId: DialogId,
		 *     recipientDialogId: DialogId,
		 *     tab: ?string,
		 *     isSearchResult: boolean,
		 *     position: number,
		 * }} params
		 */
		sendSelectRecipient({ fromDialogId, recipientDialogId, tab, isSearchResult, position })
		{
			try
			{
				const dialog = this.#getDialog(fromDialogId);
				if (!dialog)
				{
					return;
				}

				const event = new AnalyticsEvent()
					.setTool(Analytics.Tool.im)
					.setCategory(AnalyticsHelper.getCategoryByChatType(dialog.type))
					.setEvent(Analytics.Event.selectRecipient)
					.setType(this.#getRecipientType({ recipientDialogId, tab, isSearchResult }))
					.setSection(Analytics.Section.forward)
					.setP1(AnalyticsHelper.getP1ByDialog(dialog))
					.setP2(AnalyticsHelper.getP2ByUserType())
				;

				if (position > 0)
				{
					event.setP3(`position_${position}`);
				}

				event.send();
			}
			catch (error)
			{
				this.logger.error('sendSelectRecipient error', error);
			}
		}

		/**
		 * @private
		 * @param {{ recipientDialogId: DialogId, tab: ?string, isSearchResult: boolean }} params
		 * @return {string}
		 */
		#getRecipientType({ recipientDialogId, tab, isSearchResult })
		{
			if (DialogHelper.createByDialogId(recipientDialogId)?.isNotes)
			{
				return Analytics.Type.ForwardRecipient.notes;
			}

			if (isSearchResult)
			{
				return Analytics.Type.ForwardRecipient.searchResult;
			}

			// the picker without tabs (old app builds and guests) reports the legacy source
			return Type.isStringFilled(tab) ? tab : Analytics.Type.ForwardRecipient.recent;
		}

		/**
		 * @private
		 * @param {DialogId} dialogId
		 * @return {?DialoguesModelState}
		 */
		#getDialog(dialogId)
		{
			return this.store.getters['dialoguesModel/getById'](dialogId) ?? null;
		}
	}

	module.exports = { ForwardAnalytics };
});
