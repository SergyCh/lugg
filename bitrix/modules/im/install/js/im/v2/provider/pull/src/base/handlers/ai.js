import { Type } from 'main.core';
import { type Store } from 'ui.vue3.vuex';

import { Core } from 'im.v2.application.core';
import { AiTaskStatus } from 'im.v2.const';
import { CopilotManager } from 'im.v2.lib.copilot';
import { Logger } from 'im.v2.lib.logger';
import { type ImModelChat, type ImModelMessage } from 'im.v2.model';

import {
	type EngineUpdateParams,
	type FileTranscriptionParams,
	type CopilotRoleParams,
	type AiAssistantTitleParams,
	type CopilotGenerationStateParams,
	type AutoTaskStatusParams,
} from '../../types/ai';
import { type PullExtraParams } from '../../types/common';

const STALE_THRESHOLD_SECONDS = 30;
const WATCHDOG_TIMEOUT = 30_000;
const NOT_FOUND_CLEAR_DELAY = 3_000;

const TerminalStatus = {
	completed: AiTaskStatus.taskCreationCompleted,
	notFound: AiTaskStatus.notFound,
};

export class AiPullHandler
{
	#store: Store;
	#watchdogTimers: Map<number, number> = new Map();

	constructor()
	{
		this.#store = Core.getStore();
	}

	handleChangeEngine(params: EngineUpdateParams)
	{
		Logger.warn('AiPullHandler: handleChangeEngine', params);
		const { chatId, engineCode } = params;
		const dialog: ImModelChat = this.#store.getters['chats/getByChatId'](chatId);

		if (!dialog)
		{
			return;
		}

		this.#store.dispatch('copilot/chats/updateModel', { dialogId: dialog.dialogId, aiModel: engineCode });
	}

	handleFileTranscription(params: FileTranscriptionParams)
	{
		Logger.warn('AiPullHandler: handleFileTranscription', params);

		this.#store.dispatch('files/setTranscription', params);
	}

	handleSetCopilotTitle(params: AiAssistantTitleParams)
	{
		Logger.warn('AiPullHandler: handleSetCopilotTitle', params);
		const { dialogId } = params;

		if (!dialogId)
		{
			return;
		}

		void this.#store.dispatch('copilot/chats/setTitleIsCustom', { dialogId, titleIsCustom: true });
	}

	handleCopilotGenerationState(params: CopilotGenerationStateParams)
	{
		Logger.warn('AiPullHandler: handleCopilotGenerationState', params);
		const { dialogId, status, initiatorId } = params;

		if (!dialogId)
		{
			return;
		}

		// the model keeps only the active generation: any terminal status clears the state
		void this.#store.dispatch('copilot/chats/setGenerationState', {
			dialogId,
			generationState: { status, initiatorId },
		});
	}

	handleChatCopilotRoleUpdate(params: CopilotRoleParams)
	{
		if (!params.copilotRole)
		{
			return;
		}

		const copilotManager = new CopilotManager();
		void copilotManager.handleRoleUpdate(params.copilotRole);
	}

	handleAutoTaskStatus(params: AutoTaskStatusParams, extra: PullExtraParams = {})
	{
		Logger.warn('AiPullHandler: handleAutoTaskStatus', params);

		if (this.#isStale(extra))
		{
			return;
		}

		const { chatId, messageId, status, type } = params;

		const dialog: ImModelChat = this.#store.getters['chats/getByChatId'](chatId);
		if (!dialog)
		{
			return;
		}

		const operation = this.#store.getters['aiTask/getForChat'](chatId);
		// One tracked operation per chat: correlate by anchor and drop pull of any other operation
		// (e.g. an overwritten previous start, or a backend operation the web panel does not track).
		if (!operation || operation.anchorMessageId !== messageId)
		{
			return;
		}

		if (status === TerminalStatus.completed)
		{
			this.#cancelWatchdog(chatId);
			void this.#store.dispatch('aiTask/clear', { chatId });

			return;
		}

		if (status === TerminalStatus.notFound)
		{
			this.#cancelWatchdog(chatId);
			void this.#store.dispatch('aiTask/applyStatus', { chatId, messageId, status, type });
			// Keep the error visible briefly, then auto-hide (no further pull events will arrive).
			setTimeout(() => {
				void this.#store.dispatch('aiTask/clear', { chatId });
			}, NOT_FOUND_CLEAR_DELAY);

			return;
		}

		// Non-terminal statuses (search / taskCreationStarted / resultCreation*): keep the panel up,
		// (re)arm the watchdog since the terminal event is fire-once and may be lost.
		void this.#store.dispatch('aiTask/applyStatus', { chatId, messageId, status, type });
		this.#armWatchdog(chatId);
	}

	handleAiTaskTriggerMessage(chatId: number, message: ImModelMessage)
	{
		// No system-flag guard: auto-task cards are regular (non-system) messages,
		// and the AI_TASK_TRIGGER_MESSAGE_ID param exists only on such cards.
		const triggerMessageId = Number(message?.params?.AI_TASK_TRIGGER_MESSAGE_ID);
		if (!Type.isNumber(triggerMessageId) || Number.isNaN(triggerMessageId))
		{
			return;
		}

		const operation = this.#store.getters['aiTask/getForChat'](chatId);
		if (!operation || operation.anchorMessageId !== triggerMessageId)
		{
			return;
		}

		// Reconnect-resilient terminal signal: the task-created system message arrived.
		this.#cancelWatchdog(chatId);
		void this.#store.dispatch('aiTask/clear', { chatId });
	}

	#armWatchdog(chatId: number)
	{
		this.#cancelWatchdog(chatId);
		const timerId = setTimeout(() => {
			this.#watchdogTimers.delete(chatId);
			void this.#store.dispatch('aiTask/clear', { chatId });
		}, WATCHDOG_TIMEOUT);
		this.#watchdogTimers.set(chatId, timerId);
	}

	#cancelWatchdog(chatId: number)
	{
		const timerId = this.#watchdogTimers.get(chatId);
		if (timerId)
		{
			clearTimeout(timerId);
			this.#watchdogTimers.delete(chatId);
		}
	}

	#isStale(extra: PullExtraParams): boolean
	{
		return Type.isNumber(extra?.server_time_ago) && extra.server_time_ago > STALE_THRESHOLD_SECONDS;
	}
}
