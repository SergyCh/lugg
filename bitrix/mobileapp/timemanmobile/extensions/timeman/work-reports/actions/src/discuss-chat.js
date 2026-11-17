/**
 * @module timeman/work-reports/actions/src/discuss-chat
 */
jn.define('timeman/work-reports/actions/src/discuss-chat', (require, exports, module) => {
	const { RestMethod } = require('im/messenger/const');
	const { DialogOpener } = require('im/messenger/api/dialog-opener');

	const ENTITY_TYPE = 'WORK_REPORT';

	/**
	 * @param {OpenDiscussChatParams} params
	 */
	async function openDiscussChat({ userIds, entityId, message, title })
	{
		const restParams = {
			ENTITY_TYPE,
			ENTITY_ID: String(entityId),
		};

		const discussChat = await restDiscussChat({ action: RestMethod.imChatGet, params: restParams });
		let chatId = discussChat?.ID;

		if (!chatId)
		{
			const addParams = {
				USERS: userIds,
				MESSAGE: message,
				...restParams,
			};

			if (title)
			{
				addParams.TITLE = title;
			}

			chatId = await restDiscussChat({
				action: RestMethod.imChatAdd,
				params: addParams,
			});
		}

		if (!chatId)
		{
			throw new Error('Discuss chat is unavailable');
		}

		await DialogOpener.open({ dialogId: `chat${chatId}` });
	}

	async function restDiscussChat({ action, params })
	{
		try
		{
			const result = await BX.rest.callMethod(action, params);
			if (result?.answer?.error)
			{
				console.error(result.answer.error_description);

				return null;
			}

			const chatId = result?.data();
			if (!chatId)
			{
				return null;
			}

			return chatId;
		}
		catch (e)
		{
			console.error(e);

			return null;
		}
	}

	module.exports = {
		openDiscussChat,
	};
});
