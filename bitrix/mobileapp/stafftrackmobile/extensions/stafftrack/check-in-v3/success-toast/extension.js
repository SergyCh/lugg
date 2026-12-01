/**
 * @module stafftrack/check-in-v3/success-toast
 */
jn.define('stafftrack/check-in-v3/success-toast', (require, exports, module) => {
	const { Loc } = require('loc');

	const SENT_TO_CHAT_TOAST = 'M_STAFFTRACK_ADD_CHECK_IN_SENT_TO_CHAT_TOAST';
	const ADDED_TO_MAP_TOAST = 'M_STAFFTRACK_ADD_CHECK_IN_ADDED_TO_MAP_TOAST';
	const VIEW_BUTTON = 'M_STAFFTRACK_ADD_CHECK_IN_VIEW_BUTTON';

	const SUCCESS_TOAST_EVENT = 'stafftrack.check-in-v3:successToast';
	const SUCCESS_TOAST_SHOWN_EVENT = 'stafftrack.check-in-v3:successToastShown';
	const SUCCESS_TOAST_CONFIRMATION_DELAY = 500;
	const SUCCESS_TOAST_CONFIRMATION_GRACE = 300;

	const isSuccessToastStillAwaited = (requestedAt) => (
		!Number.isFinite(requestedAt) || (Date.now() - requestedAt) <= SUCCESS_TOAST_CONFIRMATION_DELAY
	);

	const SuccessToastAction = {
		OPEN_CHAT: 'openChat',
		OPEN_MAP: 'openMap',
	};

	const selectSingleChatMessageId = (messageIds) => {
		if (!Array.isArray(messageIds))
		{
			return null;
		}

		return messageIds.find((id) => Number.isFinite(id) && id > 0) ?? null;
	};

	/**
	 * @param {?(number|string)} singleChatDialogId
	 * @param {?object} checkIn
	 * @return {{ message: string, button: ?string, action: ?string, params: ?object }}
	 */
	function buildSuccessToast(singleChatDialogId, checkIn)
	{
		const singleChatMessageId = selectSingleChatMessageId(checkIn?.messageIds);

		if (singleChatDialogId && singleChatMessageId !== null)
		{
			return {
				message: Loc.getMessage(SENT_TO_CHAT_TOAST),
				button: Loc.getMessage(VIEW_BUTTON),
				action: SuccessToastAction.OPEN_CHAT,
				params: { dialogId: singleChatDialogId, messageId: singleChatMessageId },
			};
		}

		return {
			message: Loc.getMessage(ADDED_TO_MAP_TOAST),
			button: Loc.getMessage(VIEW_BUTTON),
			action: SuccessToastAction.OPEN_MAP,
			params: {},
		};
	}

	module.exports = {
		buildSuccessToast,
		isSuccessToastStillAwaited,
		SuccessToastAction,
		SUCCESS_TOAST_EVENT,
		SUCCESS_TOAST_SHOWN_EVENT,
		SUCCESS_TOAST_CONFIRMATION_DELAY,
		SUCCESS_TOAST_CONFIRMATION_GRACE,
	};
});
