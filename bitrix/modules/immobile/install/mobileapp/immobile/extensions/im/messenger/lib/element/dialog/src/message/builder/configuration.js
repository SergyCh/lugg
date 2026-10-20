/**
 * @module im/messenger/lib/element/dialog/message/builder/configuration
 */
jn.define('im/messenger/lib/element/dialog/message/builder/configuration', (require, exports, module) => {
	const { EventButton } = require('im/messenger/lib/element/dialog/message/builder/button/event');
	const { RequestButton } = require('im/messenger/lib/element/dialog/message/builder/button/request');
	const { UrlButton } = require('im/messenger/lib/element/dialog/message/builder/button/url');
	const { BuilderButtonType } = require('im/messenger/const');
	const { getLoggerWithContext } = require('im/messenger/lib/logger');

	const logger = getLoggerWithContext('dialog-element--customMessage', 'BuilderConfiguration');

	/**
	 * @class BuilderConfiguration
	 */
	class BuilderConfiguration
	{
		/**
		 * @param {string} messageId
		 * @param {BuilderButtonTypeData} button
		 * @return {EventButtonMetaData|RequestButtonMetaData|UrlButtonMetaData|null}
		 */
		static getButtonMetaData(messageId, button)
		{
			switch (button.type)
			{
				case BuilderButtonType.eventButton:
					return EventButton.getMeta(button.actionId, button.actionParams);

				case BuilderButtonType.requestButton:
					return RequestButton.getMeta(messageId, button.actionId, button.actionParams);

				case BuilderButtonType.linkButton:
					return UrlButton.getMeta(button.url);

				default:
					logger.error('BuilderConfiguration.getButtonMetaData: unknown button type', button.type);

					return null;
			}
		}
	}

	module.exports = {
		BuilderConfiguration,
	};
});
