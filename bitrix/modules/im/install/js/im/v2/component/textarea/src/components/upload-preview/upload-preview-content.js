import { Dom, Event, Extension, Runtime, Type } from 'main.core';
import { Vue as CheckboxVue, CheckboxSize } from 'ui.system.checkbox';
import { TextMd } from 'ui.system.typography.vue';
import { FileStatus, getFilesFromDataTransfer, isFilePasted } from 'ui.uploader.core';
import { mapState } from 'ui.vue3.vuex';

import { EventType, FileType, TextareaTarget } from 'im.v2.const';
import { Analytics } from 'im.v2.lib.analytics';
import { CopilotManager } from 'im.v2.lib.copilot';
import { DraftManager } from 'im.v2.lib.draft';
import { Feature, FeatureManager } from 'im.v2.lib.feature';
import { isNewLineCombination, isSendMessageCombination, isTextDecorationCombination } from 'im.v2.lib.hotkey';
import { Logger } from 'im.v2.lib.logger';
import { Notifier } from 'im.v2.lib.notifier';
import { Textarea } from 'im.v2.lib.textarea';
import { makeChunks, UploadManager, type ResolvedValidationError } from 'im.v2.lib.uploading';
import { Utils } from 'im.v2.lib.utils';
import { UploadingService } from 'im.v2.provider.service.uploading';
import { MediaGallery } from 'im.v2.component.elements.media-gallery';
import { SendButton } from 'im.v2.component.elements.send-button';

import { FormatToolbarManager, type BindPosition } from '../../classes/format-toolbar-manager';
import { MentionDetector, MentionDetectorEvents } from '../../classes/mention-detector';
import { ResizeDirection, ResizeManager } from '../../classes/resize-manager';
import { FormatToolbar } from '../format-toolbar/format-toolbar';
import { MentionPopup } from '../mention/mention-popup';
import { AddMoreButton } from './add-more-button';
import { FileItem } from './file-item';
import { PreviewDropZone } from './preview-drop-zone';

import '../../css/upload-preview/upload-preview-content.css';

import type { JsonObject } from 'main.core';
import type { BaseEvent, EventEmitter } from 'main.core.events';
import type { UploaderFile } from 'ui.uploader.core';
import type { InsertMentionEvent } from 'im.v2.const';
import type { ImModelFile } from 'im.v2.model';

type PopupHeightMetrics = {
	availableHeight: number,
	containerHeight: number,
	clippedHeight: number,
	previewHeight: number,
	textareaHeight: number,
};

const ERROR_STATUSES = new Set([
	FileStatus.LOAD_FAILED,
	FileStatus.UPLOAD_FAILED,
]);

// mirrors MAX_FILES_COUNT of im.v2.lib.uploading, which owns the limit and enforces it;
// kept local on purpose: a stale cached lib bundle would silently turn the warning off
const MAX_FILES_COUNT = 100;
const LOCAL_SESSION_ORIGIN = 'local';
const TEXT_LIMIT_COUNTER_SHOW_RANGE = 200;
// the height one row of the batch keeps for itself: MIN_PREVIEW_HEIGHT of the gallery rows
// (im.v2.component.elements.media-gallery, not exported) and the row height of a FileItem
const MIN_PREVIEW_HEIGHT = 58;
const WINDOW_RESIZE_DELAY = 100;
// the preview block is 364px wide inside the popup padding, minus the scrollbar gutter on both sides
const GALLERY_WIDTH = 352;
const TextareaHeight = {
	max: 208,
	min: 32,
};
const COMPRESS_CHECKBOX_ID = 'im-upload-preview-send-as-file';

// Take the Vue component from the parent ui.system.checkbox extension: it creates
// the BX.UI.System.Checkbox namespace and re-exports the Vue component (export * as Vue).
// A direct import from ui.system.checkbox.vue crashes at runtime — it has an empty rel.
const Checkbox = CheckboxVue.Checkbox;

// @vue/component
export const UploadPreviewContent = {
	name: 'UploadPreviewContent',
	components: {
		AddMoreButton,
		Checkbox,
		FileItem,
		FormatToolbar,
		MentionPopup,
		PreviewDropZone,
		SendButton,
		MediaGallery,
		TextMd,
	},
	props: {
		dialogId: {
			type: String,
			required: true,
		},
		sessionId: {
			type: String,
			required: true,
		},
		textareaValue: {
			type: String,
			required: false,
			default: '',
		},
		draftKey: {
			type: String,
			required: true,
		},
		mentionReplacementMap: {
			/** @type MentionReplacementMap | null */
			type: Object,
			default: null,
		},
		withCopilot: {
			type: Boolean,
			default: true,
		},
	},
	emits: ['sendFiles', 'close'],
	setup(): JsonObject
	{
		return { CheckboxSize };
	},
	data(): JsonObject
	{
		return {
			text: '',
			showMention: false,
			mentionQuery: '',
			showFormatToolbar: false,
			formatToolbarPosition: {},
			sendAsFile: false,
			// the label is tied to the checkbox by id, and two mounted textareas must not share one
			compressCheckboxId: `${COMPRESS_CHECKBOX_ID}-${Utils.text.getUuidV4()}`,
			order: [],
			textareaHeight: TextareaHeight.min,
			textareaResizedHeight: 0,
			draggedItemEvent: null,
			lastTargetItem: null,
			lastTargetPosition: null,
			highlightDropzone: {},
			draggedFile: null,
			axis: 'x',
			insertPosition: null,
			dropZoneContainer: null,
		};
	},
	computed:
	{
		GALLERY_WIDTH: () => GALLERY_WIDTH,
		TextareaTarget: () => TextareaTarget,
		isMentionAvailable(): boolean
		{
			// without the dialog map the mention would be sent as plain text, so both are required
			if (!this.mentionReplacementMap)
			{
				return false;
			}

			return FeatureManager.isFeatureAvailable(Feature.isUploadCaptionMentionsFormatAvailable);
		},
		isFormatAvailable(): boolean
		{
			return FeatureManager.isFeatureAvailable(Feature.isUploadCaptionMentionsFormatAvailable);
		},
		isMarkdownInputAvailable(): boolean
		{
			return FeatureManager.isFeatureAvailable(Feature.isMarkdownAvailable);
		},
		// the session keeps its files outside Vue reactivity, so the store keys are what
		// makes the batch composition reactive: a file joining it adds a key here
		...mapState({
			storeFileIds: (state) => Object.keys(state.files.collection),
		}),
		sessionFiles(): Array<UploaderFile>
		{
			const knownFileIds: Set<string> = new Set(this.storeFileIds);

			return this.getUploadingService().getPreviewSessionFiles(this.sessionId)
				.filter((file: UploaderFile) => knownFileIds.has(file.getId()));
		},
		// a disk batch is never composed in the popup, so files can only be added to a local one
		canAddFiles(): boolean
		{
			return this.getUploadingService().getPreviewSessionOrigin(this.sessionId) === LOCAL_SESSION_ORIGIN;
		},
		isExternalDropDisabled(): boolean
		{
			// reordering an item is a drag over the same container, but not a file coming from outside
			return !this.canAddFiles || Boolean(this.draggedFile);
		},
		orderedFiles(): Array<ImModelFile>
		{
			return this.order
				.map((fileId: string) => this.$store.getters['files/get'](fileId))
				.filter(Boolean);
		},
		chunks(): Array<Array<ImModelFile>>
		{
			return makeChunks({ files: this.orderedFiles });
		},
		files(): Array<ImModelFile>
		{
			return this.chunks.flat();
		},
		uploaderFiles(): Array<UploaderFile>
		{
			const sessionFilesById: Map<string, UploaderFile> = new Map(
				this.sessionFiles.map((file: UploaderFile) => [file.getId(), file]),
			);

			return this.files
				.map((file: ImModelFile) => sessionFilesById.get(file.id))
				.filter(Boolean);
		},
		// the batch is not allowed to grow past the limit, so being at it means the next add is refused
		isAtMaxFilesLimit(): boolean
		{
			return this.orderedFiles.length >= MAX_FILES_COUNT;
		},
		hasValidationErrors(): boolean
		{
			return this.files.some((file: ImModelFile) => {
				return Boolean(file.validationError);
			});
		},
		isMediaOnly(): boolean
		{
			if (this.hasValidationErrors)
			{
				return false;
			}

			return this.files.every((file: ImModelFile) => {
				return (file.type === FileType.image || file.type === FileType.video);
			});
		},
		inputMaxLength(): number
		{
			const settings = Extension.getSettings('im.v2.component.textarea');

			return settings.get('maxLength');
		},
		allowedTextLimit(): number
		{
			return this.inputMaxLength - this.text.length;
		},
		showInputLengthCounter(): boolean
		{
			return this.allowedTextLimit <= TEXT_LIMIT_COUNTER_SHOW_RANGE;
		},
		textareaHeightStyle(): number | string
		{
			return this.textareaHeight === 'auto' ? 'auto' : `${this.textareaHeight}px`;
		},
		hasFailedFiles(): boolean
		{
			return this.uploaderFiles.some((file: UploaderFile) => {
				return ERROR_STATUSES.has(file.getStatus());
			});
		},
		isSendDisabled(): boolean
		{
			return this.hasFailedFiles || this.hasValidationErrors || this.files.length === 0;
		},
		isStopGenerationState(): boolean
		{
			return this.copilotManager.isStopGenerationAvailable(this.dialogId);
		},
	},
	watch:
	{
		async text()
		{
			await this.adjustTextareaHeight();
		},
		sendAsFile(newValue: boolean)
		{
			this.uploaderFiles.forEach((file: UploaderFile) => {
				file.setCustomData('sendAsFile', newValue);
			});
		},
		sessionFiles(sessionFiles: Array<UploaderFile>)
		{
			this.syncOrder(sessionFiles);
		},
		isMentionAvailable()
		{
			this.initMentionDetector();
		},
	},
	created()
	{
		this.uploadManager = new UploadManager();
		this.copilotManager = new CopilotManager();
		this.mentionDetector = null;
		this.toolbarManager = null;
		this.initResizeManager();
		this.syncOrder(this.sessionFiles);

		this.getEmitter().subscribe(EventType.textarea.insertMention, this.onInsertMention);
	},
	async mounted()
	{
		this.text = this.textareaValue;
		this.insertText('');
		this.dropZoneContainer = this.$refs.container;
		this.initWindowResizeListener();

		// the caret must be placed after Vue has flushed the moved text into the element
		await this.$nextTick();

		// the popup may already be closed by now, so there is nothing left to set up
		if (!this.$refs.messageText)
		{
			return;
		}

		this.focusTextarea();
		this.moveCaretToTextEnd();
		this.initMentionDetector();
	},
	beforeUnmount()
	{
		// the text goes back to the main field first: its watcher writes the draft text, and the
		// replacements join the same draft before it is flushed to the storage
		this.insertText(this.text);
		this.saveMentionsWithText();

		this.getEmitter().unsubscribe(EventType.textarea.insertMention, this.onInsertMention);

		this.resizeManager.destroy();
		this.mentionDetector?.destroy();
		this.toolbarManager?.destroy();
		Event.unbind(window, 'resize', this.onWindowResize);
	},
	methods:
	{
		syncOrder(sessionFiles: Array<UploaderFile>)
		{
			const sessionIds: Array<string> = sessionFiles.map((file: UploaderFile) => file.getId());
			const kept: Array<string> = this.order.filter((fileId: string) => sessionIds.includes(fileId));
			const appended: Array<string> = sessionIds.filter((fileId: string) => !kept.includes(fileId));

			// the store keys of any chat signal the composition, so most syncs bring nothing new:
			// keeping the same order spares the gallery a rebuild
			if (appended.length === 0 && kept.length === this.order.length)
			{
				return;
			}

			this.order = [...kept, ...appended];
		},
		async adjustTextareaHeight()
		{
			this.textareaHeight = 'auto';
			await this.$nextTick();

			if (!this.$refs.messageText)
			{
				return;
			}

			const TEXTAREA_BORDERS_WIDTH = 2;
			const contentHeight = this.$refs.messageText.scrollHeight + TEXTAREA_BORDERS_WIDTH;
			const wantedHeight = Math.max(contentHeight, this.resizedTextareaHeight ?? TextareaHeight.min);

			this.textareaHeight = Math.min(wantedHeight, this.getMaxTextareaHeight());
		},
		// the single place the caption height is bounded: typing, the drag handle and a window resize
		// all ask here. The popup clips what does not fit and has no scroll of its own, so the caption
		// may only take the pixels the preview can spare above its last visible row
		getMaxTextareaHeight(): number
		{
			const metrics = this.getPopupHeightMetrics();
			if (!metrics)
			{
				return TextareaHeight.max;
			}

			const unusedHeight = metrics.availableHeight - metrics.containerHeight;
			const spareHeight = metrics.previewHeight - MIN_PREVIEW_HEIGHT;
			const allowedGrowth = unusedHeight + spareHeight - metrics.clippedHeight;
			const maxHeight = metrics.textareaHeight + allowedGrowth;

			return Math.min(TextareaHeight.max, Math.max(TextareaHeight.min, maxHeight));
		},
		// every height comes from one layout state, so growing the caption by what the preview
		// gives up keeps the sum unchanged
		getPopupHeightMetrics(): PopupHeightMetrics | null
		{
			const { container, preview, messageText } = this.$refs;
			if (!container || !preview || !messageText)
			{
				return null;
			}

			// the window bounds the popup through the max-height of the container, and nothing else
			const availableHeight = Number.parseFloat(Dom.style(container, 'maxHeight'));

			return {
				availableHeight: Type.isNumber(availableHeight) ? availableHeight : window.innerHeight,
				containerHeight: container.offsetHeight,
				clippedHeight: container.scrollHeight - container.clientHeight,
				previewHeight: preview.offsetHeight,
				textareaHeight: messageText.offsetHeight,
			};
		},
		getUploadingService(): UploadingService
		{
			if (!this.uploadingService)
			{
				this.uploadingService = UploadingService.getInstance();
			}

			return this.uploadingService;
		},
		onCancel()
		{
			this.$emit('close', { text: this.text });
		},
		onStopGeneration()
		{
			Analytics.getInstance().copilot.onClickStopGeneration(this.dialogId);
			void this.copilotManager.stopGeneration(this.dialogId);
		},
		onSend()
		{
			if (this.isStopGenerationState || this.isSendDisabled)
			{
				return;
			}

			const sendAsFile = this.sendAsFile || !this.isMediaOnly;
			if (sendAsFile)
			{
				this.uploaderFiles.forEach((file: UploaderFile) => {
					this.removePreviewParams(file);
					file.setTreatImageAsFile(true);
					file.setCustomData('sendAsFile', true);
				});
			}

			this.$emit('sendFiles', {
				sessionId: this.sessionId,
				text: this.text,
				files: this.uploaderFiles,
				sendAsFile,
			});

			this.text = '';
		},
		onKeyDownHandler(event: KeyboardEvent)
		{
			this.toolbarManager?.hide();

			if (this.showMention)
			{
				this.mentionDetector.onActiveMentionKeyDown(event);

				return;
			}

			const sendMessageCombination = isSendMessageCombination(event);
			const newLineCombination = isNewLineCombination(event);
			if (sendMessageCombination && !newLineCombination)
			{
				event.preventDefault();
				this.onSend();

				return;
			}

			if (newLineCombination)
			{
				event.preventDefault();
				this.text = Textarea.addNewLine(this.$refs.messageText);

				return;
			}

			if (this.isFormatAvailable && isTextDecorationCombination(event))
			{
				event.preventDefault();
				this.text = Textarea.handleDecorationTag(this.$refs.messageText, event.code, this.isMarkdownInputAvailable);

				return;
			}

			this.mentionDetector?.onKeyDown(event);
		},
		onMouseUp(event: MouseEvent)
		{
			if (!this.isFormatAvailable)
			{
				return;
			}

			this.getToolbarManager().handleTextSelect(event, this.$refs.messageText);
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
		initMentionDetector()
		{
			// the map comes from the owner asynchronously, so mount is not the only moment
			// the detector becomes possible
			if (this.mentionDetector || !this.isMentionAvailable || !this.$refs.messageText)
			{
				return;
			}

			this.mentionDetector = new MentionDetector({
				textareaElement: this.$refs.messageText,
				context: { emitter: this.getEmitter() },
			});

			this.mentionDetector.subscribe(MentionDetectorEvents.showMentionPopup, (event) => {
				const { mentionQuery } = event.getData();
				this.showMentionPopup(mentionQuery);
			});

			this.mentionDetector.subscribe(MentionDetectorEvents.hideMentionPopup, () => {
				this.closeMentionPopup();
			});

			this.mentionDetector.refresh();
		},
		showMentionPopup(mentionQuery: string)
		{
			this.mentionQuery = mentionQuery;
			this.showMention = true;
		},
		closeMentionPopup()
		{
			this.showMention = false;
			this.mentionQuery = '';
			this.mentionDetector.onMentionPopupClose();
		},
		onInsertMention(event: BaseEvent<InsertMentionEvent>)
		{
			const { mentionText, mentionReplacement, isMentionSymbol = true, dialogId, target } = event.getData();
			let { textToReplace = '' } = event.getData();
			// no detector means no dialog map either: such a mention must not reach the caption
			if (!this.mentionDetector || dialogId !== this.dialogId || target !== TextareaTarget.uploadCaption)
			{
				return;
			}

			// the draft gets the replacement only together with the text holding it, on unmount:
			// a map outliving its own text turns the same name typed by hand into a real mention
			this.mentionReplacementMap.add(mentionText, mentionReplacement);

			const mentionSymbol = isMentionSymbol ? this.mentionDetector.getMentionSymbol() : '';
			textToReplace = `${mentionSymbol}${textToReplace}`;
			this.text = Textarea.insertMention(this.$refs.messageText, {
				textToInsert: mentionText,
				textToReplace,
			});
			this.mentionDetector.clearMentionSymbol();
		},
		saveMentionsWithText()
		{
			const mentions = this.mentionReplacementMap?.getAll() ?? {};
			// an empty map means nothing to keep: a send has already cleared both map and draft
			if (Object.keys(mentions).length === 0)
			{
				return;
			}

			this.getDraftManager().setDraftMentions(this.draftKey, mentions);
		},
		focusTextarea()
		{
			this.$refs.messageText?.focus({ preventScroll: true });
		},
		moveCaretToTextEnd()
		{
			const textarea = this.$refs.messageText;
			textarea.selectionStart = textarea.value.length;
			textarea.selectionEnd = textarea.value.length;
		},
		getDraftManager(): DraftManager
		{
			if (!this.draftManager)
			{
				this.draftManager = DraftManager.getInstance();
			}

			return this.draftManager;
		},
		removePreviewParams(file: UploaderFile)
		{
			this.$store.dispatch('files/update', {
				id: file.getId(),
				fields: {
					image: false,
				},
			});
		},
		insertText(text: string)
		{
			this.getEmitter().emit(EventType.textarea.insertText, {
				text,
				dialogId: this.dialogId,
				replace: true,
			});
		},
		initResizeManager()
		{
			this.resizeManager = new ResizeManager({
				direction: ResizeDirection.down,
				minHeight: TextareaHeight.min,
				maxHeight: TextareaHeight.max,
			});
			this.resizeManager.subscribe(ResizeManager.events.onHeightChange, ({ data: { newHeight } }) => {
				this.textareaHeight = Math.min(newHeight, this.getMaxTextareaHeight());
			});
			this.resizeManager.subscribe(ResizeManager.events.onResizeStop, () => {
				this.resizedTextareaHeight = this.textareaHeight;
			});
		},
		initWindowResizeListener()
		{
			// a window shrinking under an open popup takes the pixels back from the caption
			this.onWindowResize = Runtime.throttle(this.adjustTextareaHeight, WINDOW_RESIZE_DELAY);
			Event.bind(window, 'resize', this.onWindowResize);
		},
		onResizeStart(event)
		{
			this.resizeManager.onResizeStart(event, this.textareaHeight);
		},
		onRemoveItem(event: { file: ImModelFile })
		{
			// the file leaves the session too, otherwise the next sync brings it back
			this.getUploadingService().removeFileFromPreviewSession({
				sessionId: this.sessionId,
				fileId: event.file.id,
			});

			this.order = this.order.filter((fileId: string) => fileId !== event.file.id);

			if (this.order.length === 0)
			{
				this.onCancel();
			}
		},
		onItemDragStart(event)
		{
			this.draggedItemEvent = event;
			this.draggedFile = event.file;
			// where the previous drag landed must not decide where this one does
			this.lastTargetItem = null;
			this.lastTargetPosition = null;
			this.axis = event.axis || this.axis;
			// eslint-disable-next-line no-param-reassign
			event.event.dataTransfer.effectAllowed = 'move';
		},
		onItemDragEnd(event)
		{
			event.event.preventDefault();

			delete this.highlightDropzone.fileId;
			delete this.highlightDropzone.position;

			// a dragend can come without a dragstart behind it, or twice: there is nothing to reorder then
			if (!this.draggedFile)
			{
				return;
			}

			// a drag that never hovered an item of the batch has no target: the order stays as it was
			if (!this.lastTargetItem)
			{
				this.draggedFile = null;

				return;
			}

			const order: Array<string> = [...this.order];
			const currentFileIndex = order.indexOf(this.draggedFile.id);
			// the dragged file left the batch during the gesture: splicing at -1 would drop a stranger
			if (currentFileIndex === -1)
			{
				this.draggedFile = null;

				return;
			}

			// the gap the drop mark points at, counted in the order the drag started from
			const dropIndex = (() => {
				const index = order.indexOf(this.lastTargetItem?.id);
				if (this.lastTargetPosition === 'before')
				{
					return index;
				}

				return index + 1;
			})();

			order.splice(currentFileIndex, 1);
			// taking the dragged file out moves every gap behind it one position left
			const insertIndex = dropIndex > currentFileIndex ? dropIndex - 1 : dropIndex;
			order.splice(insertIndex, 0, this.draggedFile.id);

			this.order = order;
			this.draggedFile = null;
		},
		onItemDragOver(event)
		{
			if (this.draggedFile)
			{
				event.event.preventDefault();

				const currentTarget = event.file;
				const currentTargetPosition = (() => {
					const targetRect = event.event.currentTarget.getBoundingClientRect();
					const targetCenter = (() => {
						if (this.axis === 'x')
						{
							return targetRect.left + (targetRect.width / 2);
						}

						return targetRect.top + (targetRect.height / 2);
					})();

					if (
						(this.axis === 'x' && event.event.x > targetCenter)
						|| (this.axis === 'y' && event.event.y > targetCenter)
					)
					{
						return 'after';
					}

					return 'before';
				})();

				if (
					currentTarget !== this.lastTargetItem
					|| (
						currentTarget === this.lastTargetItem
						&& currentTargetPosition !== this.lastTargetPosition
					)
				)
				{
					this.lastTargetPosition = currentTargetPosition;
					this.lastTargetItem = currentTarget;

					this.highlightDropzone = {
						fileId: currentTarget.id,
						position: currentTargetPosition,
					};
				}
			}
		},
		onFilesSelected(files: File[])
		{
			void this.addFiles(files);
		},
		onFilesDropped(files: File[])
		{
			void this.addFiles(files);
		},
		async onPaste(event: ClipboardEvent)
		{
			if (!this.canAddFiles || !event.clipboardData || !isFilePasted(event.clipboardData))
			{
				return;
			}

			event.preventDefault();

			await this.addFiles(await getFilesFromDataTransfer(event.clipboardData));
		},
		// the single add path of the batch: the input selection, an external drop and a paste all come here
		async addFiles(files: File[])
		{
			if (!Type.isArrayFilled(files))
			{
				return;
			}

			try
			{
				const { errors, overLimitCount } = await this.uploadManager.addFilesToPreview({
					files,
					dialogId: this.dialogId,
				});

				errors.forEach((error: ResolvedValidationError) => {
					Notifier.file.showValidationError(error.text);
				});

				// the limit message below the batch is a state hint; this add needs an answer of its own
				if (overLimitCount > 0)
				{
					Notifier.file.showValidationError(this.loc('IM_TEXTAREA_UPLOAD_PREVIEW_POPUP_FILES_LIMIT_MESSAGE_100'));
				}
			}
			catch (error)
			{
				// the add can fail before a single file joins the batch, and then the pick looks ignored
				Logger.error('UploadPreviewContent: adding files to the batch failed', error);
				Notifier.onDefaultError();
			}
		},
		getEmitter(): EventEmitter
		{
			return this.$Bitrix.eventEmitter;
		},
		loc(phraseCode: string, replacements: {[p: string]: string} = {}): string
		{
			return this.$Bitrix.Loc.getMessage(phraseCode, replacements);
		},
	},
	template: `
		<div
			ref="container"
			class="bx-im-upload-preview__container"
			data-testid="im-upload-preview-container"
			@paste="onPaste"
		>
			<div ref="preview" class="bx-im-upload-preview__preview">
				<div class="bx-im-upload-preview__items-container" data-testid="im-upload-preview-items">
					<div v-if="isMediaOnly && !sendAsFile" v-for="chunk in chunks" class="bx-im-upload-preview__items-chunk">
						<MediaGallery
							:files="chunk"
							:width="GALLERY_WIDTH"
							:allowRemoveItem="true"
							:allowSorting="true"
							:viewerGroupBy="sessionId"
							@removeItem="onRemoveItem"
							@itemDragStart="onItemDragStart"
							@itemDragEnd="onItemDragEnd"
							@itemDragOver="onItemDragOver"
							:highlightDropzone="highlightDropzone"
						/>
					</div>
					<div v-else v-for="chunk in chunks" class="bx-im-upload-preview__items-chunk">
						<FileItem
							v-for="fileItem in chunk"
							:file="fileItem"
							:removable="true"
							:allowSorting="true"
							:viewerGroupBy="sessionId"
							@removeItem="onRemoveItem"
							@itemDragStart="onItemDragStart"
							@itemDragEnd="onItemDragEnd"
							@itemDragOver="onItemDragOver"
							:highlightDropzone="highlightDropzone"
						/>
					</div>
				</div>
				<PreviewDropZone
					:container="dropZoneContainer"
					:disabled="isExternalDropDisabled"
					@filesDropped="onFilesDropped"
				/>
			</div>
			<div class="bx-im-upload-preview__controls-container">
				<AddMoreButton v-if="canAddFiles" :dialogId="dialogId" @filesSelected="onFilesSelected" />
				<div
					v-if="isAtMaxFilesLimit"
					class="bx-im-upload-preview__controls-files-limit-message"
					data-testid="im-upload-preview-files-limit-message"
				>
					<span>{{ loc('IM_TEXTAREA_UPLOAD_PREVIEW_POPUP_FILES_LIMIT_MESSAGE_100') }}</span>
				</div>
				<div v-if="isMediaOnly" class="bx-im-upload-preview__control-compress-image">
					<Checkbox
						:id="compressCheckboxId"
						v-model="sendAsFile"
						:size="CheckboxSize.Lg"
						data-testid="im-upload-preview-send-as-file-checkbox"
					/>
					<TextMd
						tag="label"
						:for="compressCheckboxId"
						className="bx-im-upload-preview__control-compress-image-label"
					>
						{{ loc('IM_TEXTAREA_UPLOAD_PREVIEW_POPUP_SEND_WITHOUT_COMPRESSION') }}
					</TextMd>
				</div>
				<div ref="messageTextWrapper" class="bx-im-upload-preview__message-text__wrapper">
					<textarea
						ref="messageText"
						v-model="text"
						:placeholder="loc('IM_TEXTAREA_UPLOAD_PREVIEW_POPUP_INPUT_PLACEHOLDER_2')"
						:aria-label="loc('IM_TEXTAREA_UPLOAD_PREVIEW_POPUP_INPUT_PLACEHOLDER_2')"
						:maxlength="inputMaxLength"
						:style="{'height': textareaHeightStyle}"
						class="bx-im-upload-preview__message-text"
						data-testid="im-upload-preview-input"
						rows="1"
						@keydown="onKeyDownHandler"
						@mouseup="onMouseUp"
					></textarea>
					<div class="bx-im-upload-preview__message-text__actions">
						<div
							v-if="showInputLengthCounter"
							class="bx-im-upload-preview__message-text__counter"
							data-testid="im-upload-preview-input-counter"
						>
							<span>{{ this.allowedTextLimit }}</span>
						</div>
						<SendButton
							:dialogId="dialogId"
							:isDisabled="isSendDisabled"
							:isStopGenerationState="isStopGenerationState"
							data-testid="im-upload-preview-send-btn"
							@click="onSend"
							@stop="onStopGeneration"
						/>
					</div>
					<div @mousedown="onResizeStart" class="bx-im-upload-preview__message-text__drag-handle"></div>
				</div>
			</div>
			<MentionPopup
				v-if="showMention"
				:bindElement="$refs.messageTextWrapper"
				:dialogId="dialogId"
				:query="mentionQuery"
				:withCopilot="withCopilot"
				:target="TextareaTarget.uploadCaption"
				@close="closeMentionPopup"
				@onFocusTextarea="focusTextarea"
			/>
			<FormatToolbar
				v-if="showFormatToolbar"
				:dialogId="dialogId"
				:textarea="$refs.messageText"
				:targetPosition="formatToolbarPosition"
				:useMarkdown="isMarkdownInputAvailable"
				@updateText="onFormatToolbarUpdateText"
				@close="onHideFormatToolbar"
			/>
		</div>
	`,
};
