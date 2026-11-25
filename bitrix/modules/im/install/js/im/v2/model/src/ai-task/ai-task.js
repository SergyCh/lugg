import { Type } from 'main.core';
import { BuilderModel, type GetterTree, type ActionTree, type MutationTree, type Store } from 'ui.vue3.vuex';

import { type AiTaskStatusValue, type AiTaskContentTypeValue } from 'im.v2.const';

export type AiTaskOperation = {
	status: AiTaskStatusValue | null,
	anchorMessageId: number,
	type: AiTaskContentTypeValue,
	messageCount: number,
	visible: boolean,
};

/**
 * The web chat-level panel tracks exactly ONE AI-task operation per chat (keyed by chatId):
 * there is no per-bubble indicator on web. A second `start` in the same chat overwrites the
 * previous operation (its anchorMessageId), and from then on pull events of the overwritten
 * operation are dropped by the anchor check in `applyStatus`. This is intentional (SDD:
 * chat-level panel). The backend may run several operations for one chat independently
 * (e.g. voice/video), but the web panel does not track those — only the last started one.
 */
type AiTaskModelState = {
	collection: {
		[chatId: number]: AiTaskOperation,
	},
};

/* eslint-disable no-param-reassign */
export class AiTaskModel extends BuilderModel
{
	getName(): string
	{
		return 'aiTask';
	}

	getState(): AiTaskModelState
	{
		return {
			collection: {},
		};
	}

	getGetters(): GetterTree
	{
		return {
			/** @function aiTask/getForChat */
			getForChat: (state: AiTaskModelState) => (chatId: number): ?AiTaskOperation => {
				return state.collection[chatId] ?? null;
			},
		};
	}

	getActions(): ActionTree
	{
		return {
			/** @function aiTask/start */
			start: (
				store: Store,
				payload: {
					chatId: number,
					anchorMessageId: number,
					type?: AiTaskContentTypeValue,
					messageCount?: number,
				},
			) => {
				const { chatId, anchorMessageId, type, messageCount } = payload;
				// `Type.isNumber(NaN)` and `Type.isNumber(Infinity)` are both true (typeof === 'number'),
				// so require a finite anchor explicitly: a NaN/Infinity anchor would never match a pull
				// messageId and the panel would hang until the watchdog.
				if (!Type.isNumber(chatId) || !Number.isFinite(anchorMessageId))
				{
					return;
				}

				store.commit('set', {
					chatId,
					operation: {
						status: null,
						anchorMessageId,
						type: type ?? 'message',
						messageCount: messageCount ?? 1,
						visible: true,
					},
				});
			},
			/** @function aiTask/applyStatus */
			applyStatus: (
				store: Store,
				payload: { chatId: number, messageId: number, status: AiTaskStatusValue, type?: AiTaskContentTypeValue },
			) => {
				const { chatId, messageId, status, type } = payload;
				const operation: ?AiTaskOperation = store.state.collection[chatId];

				// Correlation by anchor: react only to the operation shown in the panel.
				if (!operation || operation.anchorMessageId !== messageId)
				{
					return;
				}

				store.commit('set', {
					chatId,
					operation: {
						...operation,
						status,
						type: type ?? operation.type,
						visible: true,
					},
				});
			},
			/** @function aiTask/clear */
			clear: (store: Store, payload: { chatId: number }) => {
				const { chatId } = payload;
				if (!store.state.collection[chatId])
				{
					return;
				}

				store.commit('delete', { chatId });
			},
		};
	}

	getMutations(): MutationTree
	{
		return {
			set: (state: AiTaskModelState, payload: { chatId: number, operation: AiTaskOperation }) => {
				state.collection[payload.chatId] = payload.operation;
			},
			delete: (state: AiTaskModelState, payload: { chatId: number }) => {
				delete state.collection[payload.chatId];
			},
		};
	}
}
