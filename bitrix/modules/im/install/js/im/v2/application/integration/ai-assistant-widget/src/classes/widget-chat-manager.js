import { type Store } from 'ui.vue3.vuex';
import { EventEmitter, type BaseEvent } from 'main.core.events';

import { Core } from 'im.v2.application.core';
import { ChatType, EventType, LocalStorageKey, RecentType } from 'im.v2.const';
import { type ImModelChat } from 'im.v2.model';
import { BeforeSendMessageAction } from 'im.v2.component.textarea';
import { Analytics } from 'im.v2.lib.analytics';
import { CopilotManager } from 'im.v2.lib.copilot';
import { DraftManager } from 'im.v2.lib.draft';
import { Logger } from 'im.v2.lib.logger';
import { NotifierShowMessageAction } from 'im.v2.lib.message-notifier';
import { Notifier } from 'im.v2.lib.notifier';
import { ChatService } from 'im.v2.provider.service.chat';
import { CopilotChatService, CopilotRecentService } from 'im.v2.provider.service.copilot';
import { SendingService } from 'im.v2.provider.service.sending';
import { FeatureManager, Feature } from 'im.v2.lib.feature';

export class WidgetChatManager extends EventEmitter
{
	static #instance: WidgetChatManager;

	static events = {
		onDialogIdChange: 'onDialogIdChange',
	};

	#store: Store;
	#chatService: ChatService;
	#copilotChatService: CopilotChatService;
	#copilotRecentService: CopilotRecentService;
	#copilotManager: CopilotManager;
	#currentDialogId: ?string = null;
	#draftDialogId: ?string = null;
	#draftRealDialogId: ?string = null;
	#isPromotingDraft: boolean = false;
	#isInterceptingFirstMessage: boolean = false;
	#isBitrixGptMode: boolean;

	static getInstance(): WidgetChatManager
	{
		if (!this.#instance)
		{
			this.#instance = new this();
		}

		return this.#instance;
	}

	get isBitrixGptMode(): boolean
	{
		return this.#isBitrixGptMode;
	}

	constructor()
	{
		super();
		this.setEventNamespace('BX.Im.AiAssistantWidget.WidgetChatManager');

		this.#store = Core.getStore();
		this.#chatService = new ChatService();
		this.#copilotChatService = new CopilotChatService();
		this.#copilotRecentService = new CopilotRecentService();
		this.#copilotManager = new CopilotManager();
		this.#isBitrixGptMode = FeatureManager.isFeatureAvailable(Feature.isBitrixGptV2Available)
			&& FeatureManager.isFeatureAvailable(Feature.copilotAvailable)
			&& FeatureManager.isFeatureAvailable(Feature.copilotActive);
	}

	async changeDialog(dialogId: string): Promise<boolean>
	{
		if (!this.#isBitrixGptMode)
		{
			Logger.warn(`WidgetChatManager: changeDialog(${dialogId}) ignored: not in bitrixGpt mode`);

			return false;
		}

		if (!await this.#isCandidateBitrixGptChat(dialogId))
		{
			Logger.warn(`WidgetChatManager: ${dialogId} is not a bitrixGpt chat, changeDialog aborted`);

			return false;
		}

		return this.loadChat(dialogId);
	}

	#setCurrentDialogId(dialogId: ?string): void
	{
		if (this.#currentDialogId === dialogId)
		{
			return;
		}

		this.#currentDialogId = dialogId;
		this.emit(WidgetChatManager.events.onDialogIdChange, { dialogId });
	}

	async resolveInitialChat(candidateDialogId: ?string = null): Promise<?string>
	{
		if (this.#currentDialogId)
		{
			return this.#currentDialogId;
		}

		if (candidateDialogId
			&& await this.#isCandidateBitrixGptChat(candidateDialogId)
			&& await this.loadChat(candidateDialogId))
		{
			return candidateDialogId;
		}

		const savedDialogId = this.#getSavedDialogId();
		if (savedDialogId && await this.loadChat(savedDialogId))
		{
			return savedDialogId;
		}

		if (FeatureManager.isFeatureAvailable(Feature.isCopilotDraftChatAvailable))
		{
			return this.startDraftChat();
		}

		return this.#openFallbackChat();
	}

	startDraftChat(): string
	{
		const tempDialogId = this.#copilotManager.draftChatCreate();
		if (!tempDialogId)
		{
			return '';
		}

		// a genuinely new draft opens a fresh promotion cycle; reusing the same live draft
		// (draftChatCreate is idempotent) must not reset an in-flight promotion guard
		if (tempDialogId !== this.#draftDialogId)
		{
			this.#isPromotingDraft = false;
			this.#draftRealDialogId = null;
		}

		this.#draftDialogId = tempDialogId;
		this.#captureDraftRealDialogId(tempDialogId);
		this.#subscribeFirstMessageInterceptor();
		this.#setCurrentDialogId(tempDialogId);
		void this.#store.dispatch('copilot/setWidgetDialogId', tempDialogId);

		return tempDialogId;
	}

	// the start screen swaps its textarea onto the real chat once the background fetch
	// resolves, so onBeforeSendMessage arrives with the real dialogId, not the temp one
	#captureDraftRealDialogId(tempDialogId: string): void
	{
		const realPromise = this.#copilotManager.draftChatGetRealPromise();
		if (!realPromise)
		{
			return;
		}

		void realPromise.then((realDialogId: ?string) => {
			// the draft may have been disposed or replaced while the fetch was in flight
			if (realDialogId && this.#draftDialogId === tempDialogId)
			{
				this.#draftRealDialogId = realDialogId;
			}
		});
	}

	getDraftRealPromise(): ?Promise<?string>
	{
		return this.#copilotManager.draftChatGetRealPromise();
	}

	hasActiveDraft(): boolean
	{
		return Boolean(this.#draftDialogId);
	}

	// stable draft key for the start-screen textarea, not the temp dialog id
	getEmptyStateDraftDialogId(): string
	{
		return `bgpt-widget-empty-state-${Core.getSiteId()}-${Core.getUserId()}`;
	}

	disposeDraftChat(): void
	{
		if (!this.#draftDialogId)
		{
			return;
		}

		this.#unsubscribeFirstMessageInterceptor();
		this.#copilotManager.draftChatDispose();
		this.#draftDialogId = null;
		this.#draftRealDialogId = null;
		this.#isPromotingDraft = false;
	}

	async sendFirstMessage(text: string): Promise<void>
	{
		if (this.#isPromotingDraft)
		{
			return;
		}

		this.#isPromotingDraft = true;
		let promoted = false;
		try
		{
			const realDialogId = await this.getDraftRealPromise();
			if (!realDialogId)
			{
				this.#restartDraftChat();
				Notifier.onDefaultError();

				return;
			}

			void SendingService.getInstance().sendMessage({ text, dialogId: realDialogId });
			// let CopilotWidgetChatContent animate the start-screen → chat reveal for this send only
			void this.#store.dispatch('copilot/setSentChatDialogId', realDialogId);
			this.#finishDraftPromotion(realDialogId);
			// this send is ours (typed or picked as a suggestion), so the typed start-screen
			// text is spent: a promotion triggered by an activation from elsewhere keeps it
			this.#clearEmptyStateDraft();
			promoted = true;
			this.#sendCreateAnalytics(realDialogId);
		}
		finally
		{
			// on success the draft has become the real chat, so the guard stays raised to
			// keep the promotion single-shot; only a failed promotion re-opens it for retry
			if (!promoted)
			{
				this.#isPromotingDraft = false;
			}
		}
	}

	// the file-upload send path never emits onBeforeSendMessage, so the start screen reports
	// the draft chat activation here and the promotion happens on the same terms as a typed
	// first send: single-shot, with the reveal mark and the create analytics
	promoteDraftChat(dialogId: string): void
	{
		if (this.#isPromotingDraft || !dialogId || dialogId !== this.#draftRealDialogId)
		{
			return;
		}

		this.#isPromotingDraft = true;
		void this.#store.dispatch('copilot/setSentChatDialogId', dialogId);
		this.#finishDraftPromotion(dialogId);
		this.#sendCreateAnalytics(dialogId);
	}

	#restartDraftChat(): void
	{
		// a failed background fetch leaves CopilotManager's real-chat promise resolved to
		// null; release that draft and start a fresh one so the next send issues a new
		// background fetch. the typed text survives — the start screen keeps it under a
		// stable draft key, independent of the temp dialog id.
		this.#copilotManager.draftChatDispose();
		this.#draftDialogId = null;
		this.startDraftChat();
	}

	#finishDraftPromotion(dialogId: string): void
	{
		this.#draftDialogId = null;
		this.#draftRealDialogId = null;
		this.#unsubscribeFirstMessageInterceptor();
		this.#setCurrentDialogId(dialogId);
		this.#saveDialogId(dialogId);
		void this.#store.dispatch('copilot/setWidgetDialogId', dialogId);

		// release the promoted draft's CopilotManager state (its background fetch already
		// resolved) so the next startDraftChat mints a fresh temp id and real-chat promise
		this.#copilotManager.draftChatDispose();
	}

	#clearEmptyStateDraft(): void
	{
		const draftKey = this.getEmptyStateDraftDialogId();
		const draftManager = DraftManager.getInstance();
		// empty write schedules the storage removal; clearDraft drops the in-memory copy
		draftManager.setDraftText(draftKey, '');
		draftManager.clearDraft(draftKey);
	}

	#sendCreateAnalytics(dialogId: string): void
	{
		Analytics.getInstance().copilot.onCreateChatFromWidget(dialogId);
		Analytics.getInstance().ignoreNextChatOpen(dialogId);
	}

	#isCurrentDialogReal(): boolean
	{
		if (!this.#currentDialogId)
		{
			return false;
		}

		return !this.#store.getters['copilot/chats/isTempChat'](this.#currentDialogId);
	}

	#subscribeFirstMessageInterceptor(): void
	{
		if (this.#isInterceptingFirstMessage)
		{
			return;
		}

		EventEmitter.subscribe(EventType.textarea.onBeforeSendMessage, this.#onBeforeSendFirstMessage);
		this.#isInterceptingFirstMessage = true;
	}

	#unsubscribeFirstMessageInterceptor(): void
	{
		if (!this.#isInterceptingFirstMessage)
		{
			return;
		}

		EventEmitter.unsubscribe(EventType.textarea.onBeforeSendMessage, this.#onBeforeSendFirstMessage);
		this.#isInterceptingFirstMessage = false;
	}

	#onBeforeSendFirstMessage = async (event: BaseEvent<{ dialogId: string, text: string }>): Promise<string> => {
		const { dialogId, text } = event.getData();
		if (dialogId !== this.#draftDialogId && dialogId !== this.#draftRealDialogId)
		{
			return BeforeSendMessageAction.proceed;
		}

		await this.sendFirstMessage(text);

		return this.#isCurrentDialogReal() ? BeforeSendMessageAction.cancel : BeforeSendMessageAction.cancelKeepText;
	};

	async #isCandidateBitrixGptChat(dialogId: string): Promise<boolean>
	{
		let chat = this.#store.getters['chats/get'](dialogId);
		if (!chat)
		{
			try
			{
				await this.#chatService.loadChat(dialogId);
			}
			catch
			{
				return false;
			}
			chat = this.#store.getters['chats/get'](dialogId);
		}

		return this.#isBitrixGptChat(chat);
	}

	#isBitrixGptChat(chat: ?ImModelChat): boolean
	{
		return chat?.type === ChatType.copilot;
	}

	async loadChat(dialogId: string): Promise<boolean>
	{
		// navigation, not a send: drop the sent-chat mark so a plain open never animates
		void this.#store.dispatch('copilot/setSentChatDialogId', '');

		const existingDialog = this.#store.getters['chats/get'](dialogId);
		if (existingDialog?.inited)
		{
			Logger.warn(`WidgetChatManager: chat ${existingDialog.chatId} is already loaded`);
		}
		else
		{
			Logger.warn(`WidgetChatManager: loading chat ${dialogId}`);
			try
			{
				await this.#chatService.loadChatWithMessages(dialogId);
				Logger.warn(`WidgetChatManager: chat ${dialogId} is loaded`);
			}
			catch (error)
			{
				Logger.warn(`WidgetChatManager: error loading chat ${dialogId}`, error);

				return false;
			}

			this.#sendOpenChatAnalytics(dialogId);
		}

		this.#setCurrentDialogId(dialogId);
		this.#saveDialogId(dialogId);
		void this.#store.dispatch('copilot/setWidgetDialogId', dialogId);

		return true;
	}

	async selectAndOpenChat(dialogId: string, previousDialogId?: string): Promise<?string>
	{
		this.disposeDraftChat();

		if (await this.loadChat(dialogId))
		{
			return dialogId;
		}

		Logger.warn(`WidgetChatManager: failed to open chat ${dialogId}`);

		return this.#openFallbackChat();
	}

	async createNewChat(): Promise<string>
	{
		const newDialogId = await this.#copilotChatService.createDefaultChat();

		this.#sendCreateAnalytics(newDialogId);

		this.#setCurrentDialogId(newDialogId);
		this.#saveDialogId(newDialogId);
		void this.#store.dispatch('copilot/setWidgetDialogId', newDialogId);

		return newDialogId;
	}

	async #openFallbackChat(): Promise<?string>
	{
		const firstRecentDialogId = await this.#getFirstRecentDialogId();
		if (firstRecentDialogId && await this.loadChat(firstRecentDialogId))
		{
			return firstRecentDialogId;
		}

		return this.createNewChat();
	}

	#getSavedDialogId(): ?string
	{
		try
		{
			return JSON.parse(sessionStorage.getItem(this.#buildStorageKey()));
		}
		catch
		{
			return null;
		}
	}

	#saveDialogId(dialogId: string): void
	{
		sessionStorage.setItem(this.#buildStorageKey(), JSON.stringify(dialogId));
	}

	#removeSavedDialogId(): void
	{
		sessionStorage.removeItem(this.#buildStorageKey());
	}

	#buildStorageKey(): string
	{
		const storageKeyPrefix = this.#isBitrixGptMode ? 'im-ai-assistant' : 'im-ai-marta';

		return `${storageKeyPrefix}-widget-${LocalStorageKey.copilotWidgetLastDialogId}`;
	}

	async #getFirstRecentDialogId(): Promise<?string>
	{
		await this.#copilotRecentService.loadFirstPage();

		const recentItems = this.#store.getters['recent/getSortedCollection']({ type: RecentType.copilot });
		if (recentItems.length === 0)
		{
			return null;
		}

		return recentItems[0].dialogId;
	}

	subscribeNotifier(): void
	{
		EventEmitter.subscribe(EventType.notifier.onBeforeShowMessage, this.#onBeforeNotificationShow);
	}

	unsubscribeNotifier(): void
	{
		EventEmitter.unsubscribe(EventType.notifier.onBeforeShowMessage, this.#onBeforeNotificationShow);
	}

	clearWidgetState(): void
	{
		this.disposeDraftChat();
		this.#setCurrentDialogId(null);
		void this.#store.dispatch('copilot/setWidgetDialogId', '');
	}

	sendSuggestion(text: string): void
	{
		if (!text || !this.#currentDialogId)
		{
			return;
		}

		void SendingService.getInstance().sendMessage({ text, dialogId: this.#currentDialogId });
	}

	setRecentDraftText(dialogId?: string): void
	{
		if (!dialogId)
		{
			return;
		}

		DraftManager.getInstance().setRecentDraftText(dialogId);
	}

	#onBeforeNotificationShow = (event: BaseEvent<{ dialogId: string }>): $Values<typeof NotifierShowMessageAction> => {
		const eventData = event.getData();
		const currentDialogId = this.#currentDialogId;
		if (eventData.dialogId !== currentDialogId)
		{
			return NotifierShowMessageAction.show;
		}

		return NotifierShowMessageAction.skip;
	};

	#sendOpenChatAnalytics(dialogId: string): void
	{
		const dialog = this.#store.getters['chats/get'](dialogId);
		if (!dialog)
		{
			return;
		}

		Analytics.getInstance().aiAssistant.onOpenWidget(dialog);
		Analytics.getInstance().aiAssistant.onOpenChatAI(dialog, true);
	}
}
