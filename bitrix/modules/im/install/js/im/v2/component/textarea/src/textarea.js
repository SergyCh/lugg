import { Dom, Extension, Type, Event, type JsonObject } from 'main.core';
import { type BaseEvent, EventEmitter } from 'main.core.events';
import { BIcon, Outline as OutlineIcons } from 'ui.icon-set.api.vue';
import 'ui.icon-set.outline';
import { FileOrigin, getFilesFromDataTransfer, isFilePasted, type UploaderFile } from 'ui.uploader.core';
import { markRaw } from 'ui.vue3';

import { Core } from 'im.v2.application.core';
import { SendButton } from 'im.v2.component.elements.send-button';
import {
	EventType,
	HotkeyCombination,
	LocalStorageKey,
	PlacementType,
	SoundType,
	TextareaPanelType as PanelType,
	TextareaTarget,
	ChatType,
	Color,
	type InsertTextEvent,
	type InsertMentionEvent,
} from 'im.v2.const';
import { Analytics } from 'im.v2.lib.analytics';
import { CopilotManager } from 'im.v2.lib.copilot';
import { DraftManager } from 'im.v2.lib.draft';
import { EscEventAction } from 'im.v2.lib.esc-manager';
import { Feature, FeatureManager } from 'im.v2.lib.feature';
import { isSendMessageCombination, isNewLineCombination, isTextDecorationCombination } from 'im.v2.lib.hotkey';
import { InputAction } from 'im.v2.lib.input-action';
import { LocalStorageManager } from 'im.v2.lib.local-storage';
import { Logger } from 'im.v2.lib.logger';
import { MarketManager } from 'im.v2.lib.market';
import { MessageManager } from 'im.v2.lib.message';
import { Notifier } from 'im.v2.lib.notifier';
import { Parser } from 'im.v2.lib.parser';
import { SoundNotificationManager } from 'im.v2.lib.sound-notification';
import { Textarea } from 'im.v2.lib.textarea';
import {
	UploadManager,
	type MultiUploadingResult,
	type ResolvedValidationError,
} from 'im.v2.lib.uploading';
import { Utils } from 'im.v2.lib.utils';
import { type ImModelChat, type ImModelMessage } from 'im.v2.model';
import { MessageService } from 'im.v2.provider.service.message';
import { SendingService, type PanelContextWithMultipleIds } from 'im.v2.provider.service.sending';
import { UploadingService } from 'im.v2.provider.service.uploading';

import { FormatToolbarManager, type BindPosition } from './classes/format-toolbar-manager';
import { InputSenderService } from './classes/input-sender-service';
import { MentionDetector, MentionDetectorEvents } from './classes/mention-detector';
import { MentionReplacementMap } from './classes/mention-replacement-map';
import { ResizeDirection, ResizeManager } from './classes/resize-manager';
import { SlashCommandManager, SlashCommandManagerEvents, getCurrentLineText, isSlashLineStillOpen } from './classes/slash-command-manager';
import { AudioInput } from './components/audio-input/audio-input';
import { AutoDeleteSelector } from './components/auto-delete-selector/auto-delete-selector';
import { EmoteSelector } from './components/emote-selector/emote-selector';
import { FormatToolbar } from './components/format-toolbar/format-toolbar';
import { MentionPopup } from './components/mention/mention-popup';
import { TextareaPanel } from './components/panel/panel';
import { SlashCommandItemsChangedEvent } from './components/slash-command/slash-command-content';
import { SlashCommandPopup } from './components/slash-command/slash-command-popup';
import { UploadMenu } from './components/upload-menu/upload-menu';
import { UploadPreviewPopup } from './components/upload-preview/upload-preview-popup';

import './css/textarea.css';

export { canAddToChat } from './components/mention/helpers/can-add-to-chat';
export { MentionAddUserService } from './components/mention/classes/add-user-service';

export const BeforeSendMessageAction = {
	proceed: 'proceed',
	cancel: 'cancel',
	cancelKeepText: 'cancelKeepText',
};
const MESSAGE_ACTION_PANELS = new Set([PanelType.edit, PanelType.reply, PanelType.forward]);
const TextareaHeight = {
	max: 400,
	min: 22,
};
const ICON_SIZE = 24;

// @vue/component
export const ChatTextarea = {
	components: {
		UploadMenu,
		EmoteSelector,
		SendButton,
		UploadPreviewPopup,
		MentionPopup,
		SlashCommandPopup,
		TextareaPanel,
		AudioInput,
		AutoDeleteSelector,
		BIcon,
		FormatToolbar,
	},
	props: {
		dialogId: {
			type: String,
			default: '',
		},
		placeholder: {
			type: String,
			default: '',
		},
		withMarket: {
			type: Boolean,
			default: true,
		},
		withEdit: {
			type: Boolean,
			default: true,
		},
		withDraft: {
			/** @type boolean | { draftDialogId: string } */
			type: [Boolean, Object],
			default: true,
		},
		withUploadMenu: {
			type: Boolean,
			default: true,
		},
		withSmileSelector: {
			type: Boolean,
			default: true,
		},
		withAutoFocus: {
			type: Boolean,
			default: true,
		},
		withMention: {
			type: Boolean,
			default: true,
		},
		withSlashCommand: {
			type: Boolean,
			default: true,
		},
		withCopilot: {
			type: Boolean,
			default: true,
		},
		disabled: {
			type: Boolean,
			default: false,
		},
		deferredDialogPromise: {
			type: Object,
			default: null,
		},
		heightConfig: {
			/** @type {{ storageKey?: string, minHeight?: number }} */
			type: Object,
			default: () => ({}),
		},
	},
	emits: ['mounted', 'textChange'],
	data(): JsonObject
	{
		return {
			text: '',
			textareaHeight: this.heightConfig.minHeight ?? TextareaHeight.min,

			showMention: false,
			mentionQuery: '',
			mentionReplacementMap: null,

			showSlashCommand: false,
			slashCommandQuery: '',
			slashCommandHasItems: false,

			showUploadPreviewPopup: false,
			previewPopupUploaderIds: [],
			previewPopupUploadingId: null,
			previewPopupSourceFilesCount: 0,
			previewSessionId: null,

			panelType: PanelType.none,
			panelContext: {
				messageId: 0,
			},

			showFormatToolbar: false,
			formatToolbarPosition: {},

			dialogReady: !this.deferredDialogPromise,
		};
	},
	computed:
	{
		OutlineIcons: () => OutlineIcons,
		ICON_SIZE: () => ICON_SIZE,
		heightStorageKey(): string
		{
			return this.heightConfig.storageKey ?? LocalStorageKey.textareaHeight;
		},
		minHeight(): number
		{
			return this.heightConfig.minHeight ?? TextareaHeight.min;
		},
		draftKey(): string
		{
			if (Type.isPlainObject(this.withDraft))
			{
				return this.withDraft.draftDialogId || this.dialogId;
			}

			return this.dialogId;
		},
		isMarkdownInputAvailable(): boolean
		{
			return FeatureManager.isFeatureAvailable(Feature.isMarkdownAvailable);
		},
		dialog(): ImModelChat
		{
			return this.$store.getters['chats/get'](this.dialogId, true);
		},
		dialogInited(): boolean
		{
			return this.dialog.inited || !this.dialogReady;
		},
		replyMode(): boolean
		{
			return this.panelType === PanelType.reply;
		},
		replyIdForContent(): number | void
		{
			// media/file replies bind to the original only when the server feature is enabled
			if (!this.replyMode || !FeatureManager.isFeatureAvailable(Feature.isReplyWithMediaAvailable))
			{
				return undefined;
			}

			return this.panelContext.messageId;
		},
		forwardMode(): boolean
		{
			return this.panelType === PanelType.forward;
		},
		editMode(): boolean
		{
			return this.panelType === PanelType.edit;
		},
		marketMode(): boolean
		{
			return this.panelType === PanelType.market;
		},
		isDisabled(): boolean
		{
			if (this.disabled)
			{
				return true;
			}

			return this.text.trim() === '' && !this.editMode && !this.forwardMode;
		},
		isAudioInputDisabled(): boolean
		{
			if (!this.dialogReady)
			{
				return true;
			}
			if (Utils.dialog.isTempAiAssistantDialogId(this.dialogId))
			{
				return true;
			}

			return false;
		},
		isStopGenerationState(): boolean
		{
			return !this.editMode && this.copilotManager.isStopGenerationAvailable(this.dialogId);
		},
		baseTextareaPlaceholder(): string
		{
			if (FeatureManager.isFeatureAvailable(Feature.copilotActive))
			{
				return this.loc('IM_TEXTAREA_PLACEHOLDER_MSGVER_1');
			}

			return this.loc('IM_TEXTAREA_PLACEHOLDER_WITHOUT_AI');
		},
		textareaPlaceholder(): string
		{
			if (!this.placeholder)
			{
				return this.baseTextareaPlaceholder;
			}

			return this.placeholder;
		},
		textareaStyle(): Object
		{
			let height = `${this.textareaHeight}px`;
			if (this.textareaHeight === 'auto')
			{
				height = 'auto';
			}

			return {
				height,
				maxHeight: height,
			};
		},
		textareaMaxLength(): number
		{
			const settings = Extension.getSettings('im.v2.component.textarea');

			return settings.get('maxLength');
		},
		isEmptyText(): boolean
		{
			return this.text === '';
		},
		isAutoDeleteEnabled(): boolean
		{
			return this.$store.getters['chats/autoDelete/isEnabled'](this.dialog.chatId);
		},
		marketIconColor(): string
		{
			if (this.marketMode)
			{
				return Color.accentBlue;
			}

			return Color.gray40;
		},
		slashCommandIconColor(): string
		{
			// match the attach icon (UploadMenu): accent while the popup is open, resting otherwise
			if (this.showSlashCommand)
			{
				return Color.accentBlue;
			}

			return Color.gray40;
		},
		isFocused(): boolean
		{
			return this.$refs.textarea === document.activeElement;
		},
		isGuest(): boolean
		{
			return this.$store.getters['users/isGuest'](Core.getUserId());
		},
		showMarketIcon(): boolean
		{
			return this.withMarket && !this.isGuest;
		},
		isOpenLinesChat(): boolean
		{
			// Both id forms are checked next to the type: an open line can be addressed by its
			// external id before the chat entity is in the store, and then the type is not known yet
			return this.dialog.type === ChatType.lines
				|| Utils.dialog.isLinesExternalId(this.dialogId)
				|| Utils.dialog.isLinesHistoryId(this.dialogId);
		},
		slashCommandEnabled(): boolean
		{
			// im.v2.Chat.Command.list is not in the guest controller allowlist, so the trigger,
			// the popup and the button stay hidden for a guest instead of opening a popup whose
			// only possible outcome is ACCESS_DENIED
			return this.withSlashCommand
				&& !this.isGuest
				&& FeatureManager.isFeatureAvailable(Feature.isChatBotCommandsAvailable)
				&& !this.isOpenLinesChat
				&& !(new CopilotManager()).isCopilotChatOrBot(this.dialogId)
				&& !this.$store.getters['users/bots/isAiAssistant'](this.dialogId)
				&& !Utils.dialog.isTempAiAssistantDialogId(this.dialogId);
		},
		showSlashCommandButton(): boolean
		{
			return this.slashCommandEnabled
				&& this.dialog.type === ChatType.user
				&& Boolean(this.$store.getters['users/bots/getByUserId'](this.dialogId));
		},
	},
	watch:
	{
		text(newValue)
		{
			this.adjustTextareaHeight();
			if (!this.dialogReady)
			{
				return;
			}

			if (this.withDraft)
			{
				this.getDraftManager().setDraftText(this.draftKey, newValue);
			}

			if (Type.isStringFilled(newValue))
			{
				this.getInputActionService().startAction(InputAction.writing);
			}

			this.$emit('textChange', newValue);
		},
		panelType(newValue: $Values<typeof PanelType>, oldValue: $Values<typeof PanelType>)
		{
			if (newValue === PanelType.market)
			{
				LocalStorageManager.getInstance().set(LocalStorageKey.textareaMarketOpened, true);

				return;
			}

			// only a real close unpins the panel; a message action panel borrowing the slot does not
			if (oldValue === PanelType.market && newValue === PanelType.none)
			{
				LocalStorageManager.getInstance().set(LocalStorageKey.textareaMarketOpened, false);
			}
		},
	},
	created()
	{
		this.isUnmounted = false;
		this.previewSessionOwnerId = Utils.text.getUuidV4();
		this.copilotManager = new CopilotManager();
		this.initResizeManager();
		this.restoreTextareaHeight();
		this.initSendingService();

		EventEmitter.subscribe(EventType.dialog.onMessageDeleted, this.onMessageDeleted);
		EventEmitter.subscribe(EventType.textarea.insertText, this.onInsertText);
		EventEmitter.subscribe(EventType.textarea.getText, this.onGetText);
		EventEmitter.subscribe(EventType.textarea.closePanel, this.onClosePanelRequest);
		EventEmitter.subscribe(EventType.textarea.closeSlashCommandPopup, this.onCloseSlashCommandPopupRequest);

		this.getEmitter().subscribe(SlashCommandItemsChangedEvent, this.onSlashCommandItemsChanged);
		this.getEmitter().subscribe(EventType.textarea.sendMessage, this.onSendMessage);
		this.getEmitter().subscribe(EventType.textarea.insertText, this.onInsertText);
		this.getEmitter().subscribe(EventType.textarea.insertMention, this.onInsertMention);
		this.getEmitter().subscribe(EventType.textarea.insertForward, this.onInsertForward);
		this.getEmitter().subscribe(EventType.textarea.editMessage, this.onEditMessage);
		this.getEmitter().subscribe(EventType.textarea.replyMessage, this.onReplyMessage);
		this.getEmitter().subscribe(EventType.dialog.closeComments, this.onCloseComments);
		this.getEmitter().subscribe(EventType.textarea.openUploadPreview, this.onOpenUploadPreview);
		this.getEmitter().subscribe(EventType.key.onBeforeEscape, this.onBeforeEscape);
	},
	async mounted()
	{
		if (this.withAutoFocus)
		{
			this.focus();
		}

		this.$emit('mounted');

		if (Type.isPlainObject(this.withDraft))
		{
			void this.restoreOwnDraft();
		}

		await this.getDialogReadyPromise();
	},
	beforeUnmount()
	{
		this.isUnmounted = true;
		this.resizeManager.destroy();
		this.mentionDetector?.destroy();
		this.getToolbarManager().destroy();
		this.releasePreviewSession(this.previewSessionId);
		this.unbindUploadingService();

		EventEmitter.unsubscribe(EventType.dialog.onMessageDeleted, this.onMessageDeleted);
		EventEmitter.unsubscribe(EventType.textarea.insertText, this.onInsertText);
		EventEmitter.unsubscribe(EventType.textarea.getText, this.onGetText);
		EventEmitter.unsubscribe(EventType.textarea.closePanel, this.onClosePanelRequest);
		EventEmitter.unsubscribe(EventType.textarea.closeSlashCommandPopup, this.onCloseSlashCommandPopupRequest);

		this.getEmitter().unsubscribe(SlashCommandItemsChangedEvent, this.onSlashCommandItemsChanged);
		this.getEmitter().unsubscribe(EventType.textarea.sendMessage, this.onSendMessage);
		this.getEmitter().unsubscribe(EventType.textarea.insertMention, this.onInsertMention);
		this.getEmitter().unsubscribe(EventType.textarea.insertText, this.onInsertText);
		this.getEmitter().unsubscribe(EventType.textarea.insertForward, this.onInsertForward);
		this.getEmitter().unsubscribe(EventType.textarea.editMessage, this.onEditMessage);
		this.getEmitter().unsubscribe(EventType.textarea.replyMessage, this.onReplyMessage);
		this.getEmitter().unsubscribe(EventType.dialog.closeComments, this.onCloseComments);
		this.getEmitter().unsubscribe(EventType.textarea.openUploadPreview, this.onOpenUploadPreview);
		this.getEmitter().unsubscribe(EventType.key.onBeforeEscape, this.onBeforeEscape);
	},
	methods:
	{
		stopGeneration()
		{
			Analytics.getInstance().copilot.onClickStopGeneration(this.dialogId);
			void this.copilotManager.stopGeneration(this.dialogId);
		},
		onGetText(event: BaseEvent<{ dialogId: string }>): string
		{
			const { dialogId } = event.getData();

			if (this.dialogId !== dialogId)
			{
				return '';
			}

			return this.text;
		},
		async sendMessage()
		{
			this.text = this.text.trim();
			if (this.isDisabled || !this.dialogInited)
			{
				return;
			}

			// the send button acts as a stop button while BitrixGPT is generating: sending is unavailable
			if (this.isStopGenerationState)
			{
				return;
			}

			await this.getDialogReadyPromise();

			const sentText = this.text;
			const eventResult = await EventEmitter.emitAsync(EventType.textarea.onBeforeSendMessage, {
				dialogId: this.dialogId,
				text: sentText,
			});

			if (eventResult.includes(BeforeSendMessageAction.cancel))
			{
				if (this.text === sentText)
				{
					this.resetTextarea();
				}

				return;
			}

			if (eventResult.includes(BeforeSendMessageAction.cancelKeepText))
			{
				return;
			}

			const text = this.mentionReplacementMap
				? this.mentionReplacementMap.apply(this.text)
				: this.text;

			if (this.hasActiveMessageAction())
			{
				this.handlePanelAction(text);
				this.closePanel();
			}
			else
			{
				this.getSendingService().sendMessage({ text, dialogId: this.dialogId });
				SoundNotificationManager.getInstance().playOnce(SoundType.send);
			}

			this.resetTextarea();
			this.getEmitter().emit(EventType.textarea.onAfterSendMessage);
		},
		resetTextarea()
		{
			this.getInputActionService().stopAction(InputAction.writing);
			this.clear();
			this.getDraftManager().clearDraft(this.draftKey);
			this.focus();
		},
		handlePanelAction(text: string)
		{
			if (this.editMode)
			{
				this.handleEditAction(text);
			}
			else if (this.forwardMode)
			{
				void this.getSendingService().forwardMessages({
					text,
					dialogId: this.dialogId,
					forwardIds: this.panelContext.messagesIds,
				});
				SoundNotificationManager.getInstance().playOnce(SoundType.send);
			}
			else if (this.replyMode)
			{
				this.getSendingService().sendMessage({
					text,
					dialogId: this.dialogId,
					replyId: this.panelContext.messageId,
				});
				SoundNotificationManager.getInstance().playOnce(SoundType.send);
			}
		},
		handleEditAction(text: string): void
		{
			if (text === '' && !this.messageHasFiles(this.panelContext.messageId))
			{
				return this.getMessageService().deleteMessages([this.panelContext.messageId]);
			}

			return this.getMessageService().editMessageText(this.panelContext.messageId, text);
		},
		messageHasFiles(messageId: number): boolean
		{
			const message = this.$store.getters['messages/getById'](messageId);
			if (!message)
			{
				return false;
			}

			return message.files.length > 0;
		},
		clear()
		{
			this.text = '';
			this.mentionReplacementMap?.clear();
		},
		hasActiveMessageAction(): boolean
		{
			return MESSAGE_ACTION_PANELS.has(this.panelType);
		},
		closePanel()
		{
			if (this.editMode)
			{
				this.clear();
			}
			this.panelType = PanelType.none;
			this.panelContext = {
				messageId: 0,
			};

			this.getDraftManager().setDraftPanel(this.draftKey, this.panelType, this.panelContext);
		},
		openEditPanel(messageId: number)
		{
			if (!this.withEdit)
			{
				return;
			}

			const message: ImModelMessage = this.$store.getters['messages/getById'](messageId);
			if (message.isDeleted)
			{
				return;
			}

			this.panelType = PanelType.edit;
			this.panelContext.messageId = messageId;

			const mentions = this.mentionReplacementMap.extract(message.text);
			this.mentionReplacementMap.set(mentions);

			this.text = Parser.prepareEdit(message);
			this.focus();

			this.getDraftManager().setDraftText(this.draftKey, this.text);
			this.getDraftManager().setDraftPanel(this.draftKey, this.panelType, this.panelContext);
			this.getDraftManager().setDraftMentions(this.draftKey, mentions);
		},
		openReplyPanel(messageId: number)
		{
			if (this.editMode)
			{
				this.clear();
			}
			this.panelType = PanelType.reply;
			this.panelContext.messageId = messageId;
			this.focus();

			this.getDraftManager().setDraftPanel(this.draftKey, this.panelType, this.panelContext);
		},
		openForwardPanel(messagesIds: number[])
		{
			this.panelType = PanelType.forward;
			this.panelContext.messageId = 0;
			this.panelContext.messagesIds = messagesIds;
			this.clear();
			this.focus();

			this.getDraftManager().setDraftPanel(this.draftKey, this.panelType, this.panelContext);
		},
		toggleMarketPanel()
		{
			const shouldOpenMarket = !this.marketMode;
			if (shouldOpenMarket)
			{
				this.panelContext.messageId = 0;
			}

			this.panelType = shouldOpenMarket ? PanelType.market : PanelType.none;
		},
		restoreMarketPanel()
		{
			if (!this.showMarketIcon || this.panelType !== PanelType.none)
			{
				return;
			}

			if (!LocalStorageManager.getInstance().get(LocalStorageKey.textareaMarketOpened, false))
			{
				return;
			}

			const availableApps = MarketManager.getInstance()
				.getAvailablePlacementsByType(PlacementType.textarea, this.dialogId);
			if (!Type.isArrayFilled(availableApps))
			{
				return;
			}

			this.panelType = PanelType.market;
		},
		async adjustTextareaHeight()
		{
			// the watcher of the text runs before the render, so text put into the field by the code
			// is not in the element yet: measure after the render.
			await this.$nextTick();

			const textarea = this.$refs.textarea;
			if (!textarea)
			{
				return;
			}

			const floorHeight = Math.max(this.resizedTextareaHeight ?? 0, this.minHeight);

			const fitsCurrentHeight = textarea.scrollHeight <= textarea.clientHeight;
			if (fitsCurrentHeight && this.textareaHeight === floorHeight)
			{
				return;
			}

			// Pin the wrapper height (and opt the textarea out of the flex stretch) so the
			// auto-measure collapse below cannot leak into the message list layout — the input
			// panel height only changes on the final assignment. See ERR-007.
			const wrapper = textarea.closest('.bx-im-textarea__top');
			if (!wrapper)
			{
				return;
			}
			Dom.style(wrapper, 'height', `${wrapper.offsetHeight}px`);
			Dom.style(textarea, 'align-self', 'flex-start');

			this.textareaHeight = 'auto';
			await this.$nextTick();
			const contentHeight = Math.min(TextareaHeight.max, textarea.scrollHeight);
			this.textareaHeight = Math.max(contentHeight, floorHeight);

			await this.$nextTick();
			Dom.style(wrapper, 'height', '');
			Dom.style(textarea, 'align-self', '');
		},
		saveTextareaHeight()
		{
			const WRITE_TO_STORAGE_TIMEOUT = 200;
			clearTimeout(this.saveTextareaTimeout);
			this.saveTextareaTimeout = setTimeout(() => {
				LocalStorageManager.getInstance().set(this.heightStorageKey, this.resizedTextareaHeight);
			}, WRITE_TO_STORAGE_TIMEOUT);
		},
		restoreTextareaHeight()
		{
			const rawSavedHeight = LocalStorageManager.getInstance().get(this.heightStorageKey);
			const savedHeight = Number.parseInt(rawSavedHeight, 10);
			if (!savedHeight)
			{
				return;
			}

			const clampedHeight = Math.max(savedHeight, this.minHeight);
			this.resizedTextareaHeight = clampedHeight;
			this.textareaHeight = clampedHeight;
		},
		checkMessageExists(messageId: number): boolean
		{
			return this.$store.getters['messages/isExists'](messageId);
		},
		verifyPanelContext(panelContext: PanelContextWithMultipleIds): boolean
		{
			if (panelContext.messagesIds)
			{
				return panelContext.messagesIds.every((messageId) => this.checkMessageExists(messageId));
			}

			return this.checkMessageExists(panelContext.messageId);
		},
		async restorePanel()
		{
			const {
				text = '',
				panelType = PanelType.none,
				panelContext = {
					messageId: 0,
				},
			} = await this.getDraftManager().getDraft(this.draftKey);

			const noPanel = this.panelType === PanelType.none;

			if (!noPanel && !this.verifyPanelContext(panelContext))
			{
				return;
			}

			this.text = text;
			if (noPanel)
			{
				this.panelType = panelType;
			}
			this.panelContext = panelContext;
		},
		async restorePanels(): Promise<void>
		{
			// the object form of withDraft owns both restores in restoreOwnDraft()
			if (Type.isPlainObject(this.withDraft))
			{
				return;
			}

			// draft panels have priority, market is restored only into a free panel slot
			if (this.text === '' && this.withDraft)
			{
				await this.restorePanel();
			}

			this.restoreMarketPanel();
		},
		onBeforeEscape(): $Values<typeof EscEventAction>
		{
			if (this.hasActiveMessageAction())
			{
				this.closePanel();

				return EscEventAction.handled;
			}

			if (this.isFocused && !this.isEmptyText)
			{
				return EscEventAction.handled;
			}

			return EscEventAction.ignored;
		},
		onMouseUp(event: MouseEvent)
		{
			this.getToolbarManager().handleTextSelect(event, this.$refs.textarea);
		},
		async onKeyDown(event: KeyboardEvent)
		{
			Analytics.getInstance().onTypeMessage(this.dialog);

			this.getToolbarManager().hide();

			if (this.showSlashCommand && this.slashCommandEnabled)
			{
				const handledBySlashCommand = this.slashCommandManager.onActiveSlashCommandKeyDown(event);
				if (handledBySlashCommand)
				{
					return;
				}
			}

			if (this.showMention && this.withMention)
			{
				this.mentionDetector.onActiveMentionKeyDown(event);

				return;
			}

			const sendMessageCombination = isSendMessageCombination(event);
			const newLineCombination = isNewLineCombination(event);
			if (sendMessageCombination && !newLineCombination)
			{
				event.preventDefault();
				void this.sendMessage();

				return;
			}

			if (newLineCombination)
			{
				this.handleNewLine();

				return;
			}

			const tabCombination = Utils.key.isCombination(event, 'Tab');
			if (tabCombination)
			{
				this.handleTab(event);

				return;
			}

			if (isTextDecorationCombination(event))
			{
				event.preventDefault();
				this.text = Textarea.handleDecorationTag(this.$refs.textarea, event.code, this.isMarkdownInputAvailable);

				return;
			}

			if (this.text === '' && Utils.key.isCombination(event, HotkeyCombination.editMessage.lastOwn))
			{
				this.handleLastOwnMessageEdit(event);

				return;
			}

			this.mentionDetector?.onKeyDown(event);
			this.slashCommandManager?.onKeyDown(event);
		},
		handleNewLine()
		{
			this.text = Textarea.addNewLine(this.$refs.textarea);
		},
		handleTab(event: KeyboardEvent)
		{
			event.preventDefault();
			if (event.shiftKey)
			{
				this.text = Textarea.removeTab(this.$refs.textarea);

				return;
			}
			this.text = Textarea.addTab(this.$refs.textarea);
		},
		handleLastOwnMessageEdit(event: KeyboardEvent)
		{
			event.preventDefault();
			const lastOwnMessageId = this.$store.getters['messages/getLastOwnMessageId'](this.dialog.chatId);
			const isEditable = MessageManager.isEditable(lastOwnMessageId);
			if (isEditable)
			{
				this.openEditPanel(lastOwnMessageId);
			}
		},
		async onSendMessage(event: BaseEvent<{ text: string, dialogId: string }>)
		{
			const { text, dialogId } = event.getData();
			if (this.dialogId !== dialogId)
			{
				return;
			}

			await this.getDialogReadyPromise();

			this.getSendingService().sendMessage({ text, dialogId: this.dialogId });
		},
		onResizeStart(event)
		{
			this.resizeManager.onResizeStart(event, this.textareaHeight);
		},
		async onFileSelect({ event, sendAsFile }: Event)
		{
			await this.addFilesToPreviewSession(Object.values(event.target.files), sendAsFile);
		},
		async onDiskFileSelect({ files })
		{
			// a batch never mixes sources: this textarea steps away from the local batch, which the
			// disk one replaces on the dialog inside the service
			this.discardPreviewSession();

			const multiUploadingResult: MultiUploadingResult = await this.getUploadManager().addDiskFiles({
				files,
				dialogId: this.dialogId,
			});

			this.notifyValidationErrors(multiUploadingResult.errors);

			const [sessionId] = multiUploadingResult.uploaderIds;
			if (sessionId)
			{
				this.getUploadingService().leasePreviewSession(sessionId, this.previewSessionOwnerId);

				if (this.isUnmounted)
				{
					this.releasePreviewSession(sessionId);

					return;
				}

				this.openUploadPreview(sessionId);
			}
		},
		async addFilesToPreviewSession(files: File[], sendAsFile: boolean = false)
		{
			try
			{
				const { sessionId, errors, overLimitCount } = await this.getUploadManager().addFilesToPreview({
					files,
					dialogId: this.dialogId,
					sendAsFile,
				});

				const uploadingService = this.getUploadingService();
				uploadingService.leasePreviewSession(sessionId, this.previewSessionOwnerId);

				this.notifyValidationErrors(errors);
				this.notifyBatchLimitRefusal(overLimitCount);

				if (this.isUnmounted)
				{
					this.releasePreviewSession(sessionId);

					return;
				}

				if (uploadingService.getPreviewSessionFiles(sessionId).length === 0)
				{
					uploadingService.destroyPreviewSession(sessionId);

					return;
				}

				// an already opened popup keeps its session: the files just joined the batch
				this.openUploadPreview(sessionId);
			}
			catch (error)
			{
				// the add can fail before a single file joins the batch, and then the pick looks ignored
				Logger.error('ChatTextarea: adding files to the batch failed', error);
				Notifier.onDefaultError();
			}
		},
		openUploadPreview(sessionId: string)
		{
			// the text moves into the caption, so a popup left here would keep a query of erased text
			if (this.showMention)
			{
				this.closeMentionPopup();
			}
			// the toolbar shares its popup id with the caption one, so it has to go the same way
			this.getToolbarManager().hide();

			this.previewSessionId = sessionId;
		},
		// closing the popup ends the composing for this textarea only, so the batch is released and
		// not destroyed: another textarea of the same dialog may still be composing into it
		discardPreviewSession()
		{
			this.releasePreviewSession(this.previewSessionId);
			this.previewSessionId = null;
		},
		// the batch can be shared with another textarea of the same dialog, so this gives up the lease
		// of this component only, and the holder dies with its last owner. The id comes in explicitly
		// because a session that arrives after beforeUnmount never reaches previewSessionId.
		releasePreviewSession(sessionId: ?string)
		{
			if (!sessionId)
			{
				return;
			}

			this.getUploadingService().releasePreviewSession(sessionId, this.previewSessionOwnerId);
		},
		notifyValidationErrors(errors: ResolvedValidationError[])
		{
			errors.forEach((error: ResolvedValidationError) => {
				Notifier.file.showValidationError(error.text);
			});
		},
		// the batch limit refuses files without a validation error behind it, and the popup message
		// about it needs a popup: the very first portion over the limit has none yet
		notifyBatchLimitRefusal(overLimitCount: number)
		{
			if (overLimitCount > 0)
			{
				Notifier.file.showValidationError(this.loc('IM_TEXTAREA_UPLOAD_PREVIEW_POPUP_FILES_LIMIT_MESSAGE_100'));
			}
		},
		isOwnInsertEvent(payload: InsertTextEvent | InsertMentionEvent): boolean
		{
			if (this.dialogId !== payload.dialogId)
			{
				return false;
			}

			return (payload.target ?? TextareaTarget.main) === TextareaTarget.main;
		},
		onInsertMention(event: BaseEvent<InsertMentionEvent>)
		{
			const {
				mentionText,
				mentionReplacement,
				mentionedUserId = null,
				isMentionSymbol = true,
				registerReplacement = true,
			} = event.getData();

			let { textToReplace = '' } = event.getData();
			if (!this.isOwnInsertEvent(event.getData()))
			{
				return;
			}

			if (registerReplacement)
			{
				const mentions = this.mentionReplacementMap.add(
					mentionText,
					mentionReplacement,
					mentionedUserId,
				);
				this.getDraftManager().setDraftMentions(this.draftKey, mentions);
			}

			const mentionSymbol = isMentionSymbol ? this.mentionDetector.getMentionSymbol() : '';
			textToReplace = `${mentionSymbol}${textToReplace}`;
			this.text = Textarea.insertMention(this.$refs.textarea, {
				textToInsert: mentionText,
				textToReplace,
			});
			this.mentionDetector.clearMentionSymbol();
		},
		onInsertText(event: BaseEvent<InsertTextEvent>)
		{
			if (!this.isOwnInsertEvent(event.getData()))
			{
				return;
			}
			this.text = Textarea.insertText(this.$refs.textarea, event.getData());
		},
		onEditMessage(event: BaseEvent<{ messageId: number, dialogId: string }>)
		{
			const { messageId, dialogId } = event.getData();
			if (this.dialogId !== dialogId)
			{
				return;
			}
			this.openEditPanel(messageId);
		},
		onReplyMessage(event: BaseEvent<{ messageId: number, dialogId: string }>)
		{
			const { messageId, dialogId } = event.getData();
			if (this.dialogId !== dialogId)
			{
				return;
			}
			this.openReplyPanel(messageId);
		},
		onClosePanelRequest(event: BaseEvent<{ dialogId: string }>)
		{
			const { dialogId } = event.getData();
			if (this.dialogId !== dialogId)
			{
				return;
			}
			this.closePanel();
		},
		onInsertForward(event: BaseEvent<{ messagesIds: number[], dialogId: string }>)
		{
			const { messagesIds, dialogId } = event.getData();
			if (this.dialogId !== dialogId)
			{
				return;
			}

			this.openForwardPanel(messagesIds);
		},
		async onPaste(event: ClipboardEvent)
		{
			this.text = Textarea.handlePasteUrl(this.$refs.textarea, event, this.isMarkdownInputAvailable);

			if (!this.withUploadMenu || !this.dialogReady)
			{
				return;
			}

			if (!event.clipboardData || !isFilePasted(event.clipboardData))
			{
				return;
			}

			event.preventDefault();

			await this.addFilesToPreviewSession(await getFilesFromDataTransfer(event.clipboardData));
		},
		async onOpenUploadPreview(event: BaseEvent<{ dialogId: string, files: File[] }>)
		{
			const { dialogId, files } = event.getData();
			if (this.dialogId !== dialogId)
			{
				return;
			}

			await this.addFilesToPreviewSession(files);
		},
		onMarketIconClick()
		{
			this.toggleMarketPanel();
		},
		onMessageDeleted(event: BaseEvent<{ messageId: number }>)
		{
			const { messageId } = event.getData();

			if (this.panelContext.messageId === messageId)
			{
				this.closePanel();
			}

			if (this.panelContext.messagesIds && this.panelContext.messagesIds.includes(messageId))
			{
				this.closePanel();
			}
		},
		onShowFormatToolbar(event: BaseEvent<{ bindPosition: BindPosition }>)
		{
			const { bindPosition } = event.getData();
			this.formatToolbarPosition = bindPosition;
			this.showFormatToolbar = true;
		},
		onHideFormatToolbar()
		{
			this.showFormatToolbar = false;
		},
		onFormatToolbarUpdateText(newText: string)
		{
			this.text = newText;
		},
		initResizeManager()
		{
			this.resizeManager = new ResizeManager({
				direction: ResizeDirection.up,
				maxHeight: TextareaHeight.max,
				minHeight: this.minHeight,
			});

			this.resizeManager.subscribe(ResizeManager.events.onHeightChange, ({ data: { newHeight } }) => {
				Logger.warn('Textarea: Resize height change', newHeight);
				this.textareaHeight = newHeight;
			});
			this.resizeManager.subscribe(ResizeManager.events.onResizeStop, () => {
				Logger.warn('Textarea: Resize stop');
				this.resizedTextareaHeight = this.textareaHeight;
				this.saveTextareaHeight();
			});
		},
		initSendingService()
		{
			if (this.sendingService)
			{
				return;
			}

			this.sendingService = SendingService.getInstance();
		},
		getDialogReadyPromise(): Promise<void>
		{
			if (!this.dialogReadyPromise)
			{
				this.dialogReadyPromise = this.initDialogReadyPromise();
			}

			return this.dialogReadyPromise;
		},
		async initDialogReadyPromise(): Promise<void>
		{
			if (this.deferredDialogPromise)
			{
				try
				{
					await this.deferredDialogPromise;
				}
				catch (error)
				{
					Logger.error('ChatTextarea: deferredDialogPromise rejected', error);
				}
				// wait for parent to finish flushing prop updates (withMention/dialogId)
				await this.$nextTick();
			}

			void this.restorePanels();

			if (this.withMention || this.slashCommandEnabled)
			{
				await this.initMentionReplacementMap();
				this.initMentionDetector();
			}

			if (this.slashCommandEnabled)
			{
				this.initSlashCommandManager();
			}

			this.dialogReady = true;
		},
		async restoreOwnDraft(): Promise<void>
		{
			// re-read storage first so a draft sent in another tab does not resurface
			await this.getDraftManager().reloadDraftFromStorage(this.draftKey);

			if (this.text === '')
			{
				await this.restorePanel();
			}

			this.restoreMarketPanel();
		},
		async initMentionReplacementMap()
		{
			const {
				mentions = {},
			} = await this.getDraftManager().getDraft(this.draftKey);

			// markRaw keeps the private fields of the map reachable: a reactive proxy would break them
			this.mentionReplacementMap = markRaw(new MentionReplacementMap());
			this.mentionReplacementMap.set(mentions);
		},
		initMentionDetector()
		{
			this.mentionDetector = new MentionDetector({
				textareaElement: this.$refs.textarea,
				context: { emitter: this.getEmitter() },
			});

			this.mentionDetector.subscribe(MentionDetectorEvents.showMentionPopup, (event) => {
				const { mentionQuery } = event.getData();
				this.showMentionPopup(mentionQuery);
			});

			this.mentionDetector.subscribe(MentionDetectorEvents.hideMentionPopup, () => {
				this.closeMentionPopup();
			});
		},
		initSlashCommandManager()
		{
			this.slashCommandManager = new SlashCommandManager({
				textareaElement: this.$refs.textarea,
				context: { emitter: this.getEmitter() },
				getHasItems: () => this.slashCommandHasItems,
			});

			this.slashCommandManager.subscribe(SlashCommandManagerEvents.showSlashCommandPopup, (event) => {
				const { query } = event.getData();
				this.showSlashCommandPopup(query);
			});

			this.slashCommandManager.subscribe(SlashCommandManagerEvents.hideSlashCommandPopup, () => {
				this.closeSlashCommandPopup();
			});
		},
		getSendingService(): SendingService
		{
			return this.sendingService;
		},
		getInputActionService(): InputSenderService
		{
			if (!this.inputSenderService)
			{
				this.inputSenderService = new InputSenderService(this.dialogId);
			}

			return this.inputSenderService;
		},
		getDraftManager(): DraftManager
		{
			if (!this.draftManager)
			{
				this.draftManager = DraftManager.getInstance();
			}

			return this.draftManager;
		},
		getToolbarManager(): FormatToolbarManager
		{
			if (!this.toolbarManager)
			{
				this.toolbarManager = new FormatToolbarManager();
				this.toolbarManager.subscribe(FormatToolbarManager.events.show, this.onShowFormatToolbar);
				this.toolbarManager.subscribe(FormatToolbarManager.events.hide, this.onHideFormatToolbar);
			}

			return this.toolbarManager;
		},
		getMessageService(): MessageService
		{
			if (!this.messageService)
			{
				this.messageService = new MessageService({ chatId: this.dialog.chatId });
			}

			return this.messageService;
		},
		getUploadingService(): UploadingService
		{
			if (!this.uploadingService)
			{
				this.initUploadingService();
			}

			return this.uploadingService;
		},
		initUploadingService()
		{
			this.uploadingService = UploadingService.getInstance();

			// freeing an orphaned session reaches the service after beforeUnmount unsubscribed:
			// a textarea already gone must not subscribe again, nothing would unsubscribe it
			if (this.isUnmounted)
			{
				return;
			}

			this.startFileUploadAction = () => {
				this.getInputActionService().startAction(InputAction.sendingFile);
			};

			this.stopFileUploadAction = () => {
				this.getInputActionService().stopAction(InputAction.sendingFile);
			};
			this.uploadingService.subscribe(UploadingService.event.uploadStart, this.startFileUploadAction);
			this.uploadingService.subscribe(UploadingService.event.uploadComplete, this.stopFileUploadAction);
			this.uploadingService.subscribe(UploadingService.event.uploadCancel, this.stopFileUploadAction);
			this.uploadingService.subscribe(UploadingService.event.uploadError, this.stopFileUploadAction);
		},
		unbindUploadingService()
		{
			if (!this.uploadingService)
			{
				return;
			}

			this.uploadingService.unsubscribe(UploadingService.event.uploadStart, this.startFileUploadAction);
			this.uploadingService.unsubscribe(UploadingService.event.uploadComplete, this.stopFileUploadAction);
			this.uploadingService.unsubscribe(UploadingService.event.uploadCancel, this.stopFileUploadAction);
			this.uploadingService.unsubscribe(UploadingService.event.uploadError, this.stopFileUploadAction);
		},
		getUploadManager(): UploadManager
		{
			if (!this.uploadManager)
			{
				this.uploadManager = new UploadManager();
			}

			return this.uploadManager;
		},
		async onSendFilesFromPreviewPopup(event)
		{
			const { sessionId, text, files, sendAsFile } = event;
			// the send flow owns the session from now on: closing the popup must not destroy it, and
			// the service must stop handing it out, otherwise files picked while the batch is being
			// sent would join a holder about to die
			this.previewSessionId = null;
			this.getUploadingService().unregisterPreviewSession(sessionId);

			const replyId = this.replyIdForContent;
			const panel = { type: this.panelType, context: this.panelContext };
			let textWithMentions = text;
			let sentSomething = false;

			try
			{
				textWithMentions = this.mentionReplacementMap?.apply(text) ?? text;

				// the caption is handed over to the sending pipeline right away, so the whole state goes
				// down before the upload await: afterwards the field may hold the next typed message
				this.closePanel();
				this.resetTextarea();

				const diskFiles = files.filter((file: UploaderFile) => file.getOrigin() === FileOrigin.SERVER);
				const localFiles = files.filter((file: UploaderFile) => file.getOrigin() !== FileOrigin.SERVER);

				if (Type.isArrayFilled(diskFiles))
				{
					this.getUploadingService().sendDiskFilesFromPreview({
						files: diskFiles,
						dialogId: this.dialogId,
						text: textWithMentions,
						replyId,
						sendAsFile,
					});
					sentSomething = true;
				}

				if (Type.isArrayFilled(localFiles))
				{
					const policy = this.getUploadManager().getPolicy(this.dialogId);
					const multiUploadingResult = await this.getUploadManager().upload({
						files: localFiles,
						dialogId: this.dialogId,
						autoUpload: false,
						sendAsFile,
						maxFilesCount: policy?.maxFilesPerMessage,
					});

					await multiUploadingResult.loadAllComplete;

					multiUploadingResult.uploaderIds.forEach((uploaderId: string, index) => {
						this.getUploadingService().sendMessageWithFiles({
							uploaderId,
							text: index === 0 && diskFiles.length === 0 ? textWithMentions : '',
							replyId,
						});
					});

					sentSomething = sentSomething || Type.isArrayFilled(multiUploadingResult.uploaderIds);
				}
			}
			catch (error)
			{
				// the batch itself cannot be handed back: part of it may already be on its way, so its
				// holder dies with the send. What comes back is the caption, to be sent again as is,
				// but only while nothing left with it, otherwise it would be sent twice
				Logger.error('ChatTextarea: sending the batch from the preview popup failed', error);
				Notifier.onDefaultError();

				if (!sentSomething)
				{
					this.restoreUnsentCaption({ text, textWithMentions, panel });
				}

				return;
			}
			finally
			{
				// the holder outlives the send: its files are read while the batch is being re-added
				this.getUploadingService().destroyPreviewSession(sessionId);
			}

			// the control is already closed and the files went with it, so a silent return would
			// read as "nothing happened" - a mix of disk and local files may lose only one half
			if (!sentSomething)
			{
				Notifier.onDefaultError();
				this.restoreUnsentCaption({ text, textWithMentions, panel });

				return;
			}

			this.focus();
		},
		restoreUnsentCaption({ text, textWithMentions, panel })
		{
			// the user may have started the next message while the files were uploading: their input wins
			if (this.text !== '' || this.panelType !== PanelType.none)
			{
				return;
			}

			if (this.mentionReplacementMap)
			{
				const mentions = this.mentionReplacementMap.extract(textWithMentions);
				this.mentionReplacementMap.set(mentions);
				this.getDraftManager().setDraftMentions(this.draftKey, mentions);
			}

			// the text goes back through the field, so its own watcher restores the draft text
			this.text = text;

			if (this.canRestorePanel(panel))
			{
				this.panelType = panel.type;
				this.panelContext = panel.context;
				this.getDraftManager().setDraftPanel(this.draftKey, panel.type, panel.context);
			}

			if (this.canRestoreFocus())
			{
				this.focus();
			}
		},
		canRestorePanel(panel: { type: string, context: PanelContextWithMultipleIds }): boolean
		{
			if (panel.type === PanelType.none)
			{
				return false;
			}

			// only a message-bound panel can go stale: its message may be deleted during the upload
			if (!MESSAGE_ACTION_PANELS.has(panel.type))
			{
				return true;
			}

			return this.verifyPanelContext(panel.context);
		},
		canRestoreFocus(): boolean
		{
			// the closed control leaves the focus on the body, but an element the user moved to keeps it
			const { activeElement } = document;

			return !activeElement || activeElement === document.body || activeElement === this.$refs.textarea;
		},
		closeMentionPopup()
		{
			this.showMention = false;
			this.mentionQuery = '';
			this.mentionDetector.onMentionPopupClose();
		},
		getInputElement(): ?HTMLTextAreaElement
		{
			return this.$refs.textarea;
		},
		getText(): string
		{
			return this.text;
		},
		hasMentionOfUser(userId: string | number): boolean
		{
			return this.mentionReplacementMap?.hasMentionOfUser(this.text, userId) ?? false;
		},
		showMentionPopup(mentionQuery: string)
		{
			this.mentionQuery = mentionQuery;
			this.showMention = true;
		},
		closeSlashCommandPopup()
		{
			this.showSlashCommand = false;
			this.slashCommandQuery = '';
			this.slashCommandHasItems = false;
			this.slashCommandManager?.onSlashCommandPopupClose();
		},
		onSlashCommandItemsChanged(event: BaseEvent<{ dialogId: string, hasItems: boolean }>)
		{
			const { dialogId, hasItems } = event.getData();
			if (this.dialogId !== dialogId)
			{
				return;
			}
			this.slashCommandHasItems = hasItems;
		},
		showSlashCommandPopup(query: string)
		{
			this.slashCommandQuery = query;
			this.showSlashCommand = true;
		},
		onCloseSlashCommandPopupRequest(event: BaseEvent<{ dialogId: string }>)
		{
			const { dialogId } = event.getData();
			if (this.dialogId !== dialogId || !this.showSlashCommand)
			{
				return;
			}
			this.closeSlashCommandPopup();
		},
		onSlashCommandButtonClick()
		{
			if (!this.slashCommandManager)
			{
				return;
			}

			const textarea = this.$refs.textarea;
			textarea.focus({ preventScroll: true });

			const textareaLike = { value: textarea.value, selectionEnd: textarea.selectionEnd };

			if (this.showSlashCommand || isSlashLineStillOpen(textareaLike))
			{
				const line = getCurrentLineText(textareaLike);
				const slashIndex = line.indexOf('/');
				if (slashIndex >= 0)
				{
					// place the caret at the end of the slash fragment so the whole command (e.g. "/help")
					// becomes the query and is replaced on select - otherwise only the "/" would be replaced
					const lineStart = textarea.value.lastIndexOf('\n', textarea.selectionEnd - 1) + 1;
					const nextLineBreak = textarea.value.indexOf('\n', lineStart);
					const caretPosition = nextLineBreak === -1 ? textarea.value.length : nextLineBreak;

					textarea.selectionStart = caretPosition;
					textarea.selectionEnd = caretPosition;
				}

				this.slashCommandManager.openSlashCommandPopup();

				return;
			}

			// "/" is inserted only into a completely empty line: a command must reach the server at the
			// line start (^\/), so we never place it after a mention, existing text or whitespace.
			const lineStart = textarea.value.lastIndexOf('\n', textarea.selectionEnd - 1) + 1;
			const nextLineBreak = textarea.value.indexOf('\n', lineStart);
			const lineEnd = nextLineBreak === -1 ? textarea.value.length : nextLineBreak;
			if (textarea.value.slice(lineStart, lineEnd) !== '')
			{
				return;
			}

			const caretPosition = lineStart + 1;
			const newValue = `${textarea.value.slice(0, lineStart)}/${textarea.value.slice(lineStart)}`;

			textarea.value = newValue;
			textarea.selectionStart = caretPosition;
			textarea.selectionEnd = caretPosition;
			this.text = newValue;

			this.slashCommandManager.openSlashCommandPopup();
		},
		focus(): void
		{
			this.$refs.textarea?.focus({ preventScroll: true });
		},
		loc(phraseCode: string): string
		{
			return this.$Bitrix.Loc.getMessage(phraseCode);
		},
		onAudioInputStart()
		{
			if (this.isEmptyText)
			{
				return;
			}

			this.text += ' ';
		},
		onAudioInputResult(inputText: string)
		{
			this.text += inputText;
		},
		onCloseComments()
		{
			this.restoreTextareaHeight();
		},
		getEmitter(): EventEmitter
		{
			return this.$Bitrix.eventEmitter;
		},
	},
	template: `
		<div class="bx-im-send-panel__scope bx-im-send-panel__container --ui-context-content-light">
			<div class="bx-im-textarea__container">
				<div
					@mousedown="onResizeStart"
					class="bx-im-textarea__drag-handle"
					data-testid="im-textarea-drag-handle"
				></div>
				<TextareaPanel
					:type="panelType"
					:context="panelContext"
					:dialogId="dialogId"
					@close="closePanel"
				/>
				<div class="bx-im-textarea__content" ref="textarea-content" @click="focus">
					<div class="bx-im-textarea__top">
						<div
							:class="{'bx-im-textarea__upload-menu-wrapper': true, 'bx-im-textarea__upload-menu-wrapper--muted': !dialogReady }"
							v-if="withUploadMenu"
							:aria-disabled="!dialogReady ? 'true' : undefined"
							data-testid="im-textarea-upload-menu-wrapper"
						>
							<UploadMenu
								:dialogId="dialogId"
								@fileSelect="onFileSelect"
								@diskFileSelect="onDiskFileSelect"
							/>
						</div>
						<BIcon
							v-if="showSlashCommandButton"
							:name="OutlineIcons.COMMANDS"
							:title="loc('IM_TEXTAREA_ICON_SLASH_COMMAND')"
							:size="ICON_SIZE"
							:color="slashCommandIconColor"
							class="bx-im-textarea__icon bx-im-textarea__slash-command-icon"
							data-testid="im-textarea-slash-command-btn"
							@click="onSlashCommandButtonClick"
						/>
						<textarea
							v-model="text"
							:style="textareaStyle"
							:placeholder="textareaPlaceholder"
							:maxlength="textareaMaxLength"
							@keydown="onKeyDown"
							@mouseup="onMouseUp"
							@paste="onPaste"
							class="bx-im-textarea__element"
							ref="textarea"
							rows="1"
							data-testid="im-textarea-input"
						></textarea>
					</div>
					<div class="bx-im-textarea__bottom">
						<slot name="bottom-panel-buttons"></slot>
						<AutoDeleteSelector
							v-if="isAutoDeleteEnabled"
							:dialogId="dialogId"
						/>
						<BIcon
							v-if="showMarketIcon"
							:name="OutlineIcons.APPS"
							:title="loc('IM_TEXTAREA_ICON_APPLICATION')"
							:size="ICON_SIZE"
							:color="marketIconColor"
							class="bx-im-textarea__icon"
							@click="onMarketIconClick"
						/>
						<EmoteSelector
							v-if="withSmileSelector"
							:dialogId="dialogId"
						/>
						<AudioInput
							:dialogId="dialogId"
							:isDisabled="isAudioInputDisabled"
							@inputStart="onAudioInputStart"
							@inputResult="onAudioInputResult"
						/>
						<SendButton
							:dialogId="dialogId"
							:editMode="editMode"
							:isDisabled="isDisabled"
							:isStopGenerationState="isStopGenerationState"
							:data-testid="isStopGenerationState ? 'copilot-generation-stop-btn' : 'im-textarea-send-btn'"
							@click="sendMessage"
							@stop="stopGeneration"
						/>
					</div>
				</div>
			</div>
			<UploadPreviewPopup
				v-if="previewSessionId"
				:dialogId="dialogId"
				:sessionId="previewSessionId"
				:textareaValue="text"
				:draftKey="draftKey"
				:mentionReplacementMap="mentionReplacementMap"
				:withCopilot="withCopilot"
				@close="discardPreviewSession"
				@sendFiles="onSendFilesFromPreviewPopup"
			/>
			<MentionPopup
				v-if="withMention && showMention"
				:bindElement="$refs['textarea-content']"
				:dialogId="dialogId"
				:query="mentionQuery"
				:withCopilot="withCopilot"
				@close="closeMentionPopup"
				@onFocusTextarea="focus"
			/>
			<SlashCommandPopup
				v-if="slashCommandEnabled && showSlashCommand"
				:bindElement="$refs['textarea-content']"
				:dialogId="dialogId"
				:query="slashCommandQuery"
				@close="closeSlashCommandPopup"
			/>
			<FormatToolbar
				v-if="showFormatToolbar"
				:dialogId="dialogId"
				:textarea="$refs.textarea"
				:targetPosition="formatToolbarPosition"
				:useMarkdown="isMarkdownInputAvailable"
				@updateText="onFormatToolbarUpdateText"
				@close="showFormatToolbar = false"
			/>
		</div>
	`,
};
