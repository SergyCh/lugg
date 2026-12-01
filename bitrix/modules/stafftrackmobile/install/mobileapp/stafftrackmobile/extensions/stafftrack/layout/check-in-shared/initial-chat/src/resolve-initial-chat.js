/**
 * @module stafftrack/layout/check-in-shared/initial-chat/src/resolve-initial-chat
 */
jn.define('stafftrack/layout/check-in-shared/initial-chat/src/resolve-initial-chat', (require, exports, module) => {
	/**
	 * @typedef {object} InitialChat
	 * @property {?string} dialogId
	 * @property {?string} dialogName
	 */

	/**
	 * @return {InitialChat}
	 */
	const emptyChat = () => ({ dialogId: null, dialogName: null });

	/**
	 * @param {?InitialChat} [chat]
	 * @return {InitialChat}
	 */
	const toChat = (chat) => {
		if (!chat?.dialogId)
		{
			return emptyChat();
		}

		return {
			dialogId: chat.dialogId,
			dialogName: chat.dialogName ?? null,
		};
	};

	/**
	 * The chat the check-in form starts with. Both generations of the form ask this rule, and none of
	 * them writes anything back: the remembered selection changes only on a manual change in the form.
	 *
	 * @param {object} options
	 * @param {?InitialChat} [options.passedChat] chat the caller handed to the drawer
	 * @param {boolean} [options.chatExpected] the caller announced a chat, so no fallback is allowed
	 * @param {?InitialChat} [options.persistedChat] remembered selection, null when nothing is remembered
	 * @param {?InitialChat} [options.serverChat] chat the form data arrived with
	 * @return {InitialChat}
	 */
	const resolveInitialChat = ({ passedChat, chatExpected, persistedChat, serverChat }) => {
		if (passedChat?.dialogId)
		{
			return toChat(passedChat);
		}

		// The chat was announced and did not arrive: the field stays empty instead of offering the
		// chat of a previous check-in.
		if (chatExpected)
		{
			return emptyChat();
		}

		// A cleared selection is a selection too: clearing the chat stores { dialogId: null }, and
		// that choice outranks the server value.
		if (persistedChat)
		{
			return toChat(persistedChat);
		}

		return toChat(serverChat);
	};

	module.exports = { resolveInitialChat };
});
