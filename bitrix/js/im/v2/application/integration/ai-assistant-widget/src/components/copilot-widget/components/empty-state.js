import { LocalStorageKey } from 'im.v2.const';
import { Feature, FeatureManager } from 'im.v2.lib.feature';
import { AiAssistantEmptyStateView, AiAssistantSuggestionDesign } from 'im.v2.component.content.chat';
import { ChatContentDisclaimer, DropArea } from 'im.v2.component.content.elements';

import { WidgetChatManager } from '../../../classes/widget-chat-manager';

import '../css/empty-state.css';

// @vue/component
export const AiAssistantWidgetEmptyState = {
	name: 'AiAssistantWidgetEmptyState',
	components: { AiAssistantEmptyStateView, ChatContentDisclaimer, DropArea },
	props: {
		dialogId: {
			type: String,
			default: '',
		},
	},
	emits: ['selectSuggestion'],
	data(): { currentDialogId: string, deferredDialogPromise: ?Promise<?string>, dropAreaContainer: ?HTMLElement }
	{
		return {
			// the textarea targets the draft's real chat once it resolves, mirroring the
			// central AiAssistantEmptyState.syncRealDialogId: the temp draft is never
			// `inited`, so keeping it as the textarea target latches the send guard off
			// after dialogReady resolves. swapping to the real (inited) chat keeps
			// dialogInited true and lets the first message go out.
			currentDialogId: this.dialogId,
			deferredDialogPromise: null,
			dropAreaContainer: null,
		};
	},
	computed: {
		AiAssistantSuggestionDesign: () => AiAssistantSuggestionDesign,
		isFileUploadEnabled(): boolean
		{
			return FeatureManager.isFeatureAvailable(Feature.isCopilotFileUploadAvailable);
		},
		isTempChat(): boolean
		{
			return this.$store.getters['copilot/chats/isTempChat'](this.currentDialogId);
		},
		withDropArea(): boolean
		{
			return this.isFileUploadEnabled && !this.isTempChat && Boolean(this.dropAreaContainer);
		},
		suggestions(): string[]
		{
			return this.$store.getters['copilot/getSuggests'];
		},
		withDraft(): { draftDialogId: string }
		{
			return { draftDialogId: WidgetChatManager.getInstance().getEmptyStateDraftDialogId() };
		},
		textareaHeightConfig(): { storageKey: string }
		{
			return {
				storageKey: LocalStorageKey.textareaHeightAiAssistantWidget,
			};
		},
		// mirrors the central AiAssistantEmptyState: the draft's real chat counts as activated
		// once it owns a recent entry or a message, whichever send path produced it
		isCurrentChatActivated(): boolean
		{
			if (!this.currentDialogId)
			{
				return false;
			}

			if (this.$store.getters['recent/get'](this.currentDialogId))
			{
				return true;
			}

			const chatId = this.$store.getters['chats/get'](this.currentDialogId)?.chatId ?? 0;
			if (chatId <= 0)
			{
				return false;
			}

			return Boolean(this.$store.state.messages.chatCollection[chatId]?.size);
		},
	},
	watch: {
		isCurrentChatActivated(isActivated: boolean): void
		{
			if (isActivated)
			{
				WidgetChatManager.getInstance().promoteDraftChat(this.currentDialogId);
			}
		},
	},
	created(): void
	{
		this.deferredDialogPromise = WidgetChatManager.getInstance().getDraftRealPromise();
		void this.syncRealDialogId();
	},
	mounted(): void
	{
		this.dropAreaContainer = this.$refs.container;
	},
	methods: {
		async syncRealDialogId(): Promise<void>
		{
			const realDialogId = await WidgetChatManager.getInstance().getDraftRealPromise();
			if (realDialogId)
			{
				this.currentDialogId = realDialogId;
			}
		},
		onSuggestionSelect({ text }: { text: string }): void
		{
			this.$emit('selectSuggestion', text);
		},
	},
	template: `
		<div class="bx-im-ai-assistant-widget-empty-state --ui-context-content-light" data-testid="ai-assistant-widget-start-screen" ref="container">
			<AiAssistantEmptyStateView
				:suggestions="suggestions"
				:dialogId="currentDialogId"
				:withTextArea="true"
				:withDraft="withDraft"
				:suggestionDesign="AiAssistantSuggestionDesign.gradient"
				:deferredDialogPromise="deferredDialogPromise"
				:isFileUploadEnabled="isFileUploadEnabled"
				:heightConfig="textareaHeightConfig"
				@selectSuggestion="onSuggestionSelect"
			/>
			<ChatContentDisclaimer :dialogId="currentDialogId" :forceVisible="true"/>
			<DropArea v-if="withDropArea" :key="currentDialogId" :dialogId="currentDialogId" :container="dropAreaContainer" data-testid="ai-assistant-widget-start-screen-drop-area"/>
		</div>
	`,
};
