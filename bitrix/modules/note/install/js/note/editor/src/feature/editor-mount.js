import { BitrixVue } from 'ui.vue3';
import { NoteMobileBridgeContext } from 'note.ui.mobile-bridge';
import { DocumentEditorComponent } from '../components/note-editor';
import { cloneDocumentContent, createEmptyDocument } from './create-document-state';
import { showErrorToast } from '../utils/show-error-toast';
import { unmountVueApp } from '../utils/unmount-vue-app';
import { exportMarkdown, hasAttachments as detectAttachments } from './export/export-markdown-serializer';

export class EditorMount
{
	#state: Object;
	#getDocumentId: () => mixed;
	#messages: Object;
	#editorApp: Object | null;
	#editorVm: Object | null;
	#bridgeUnsubscribe: (() => void) | null;
	#editorTarget: HTMLElement | null;

	constructor({ state, getDocumentId, messages }: {
		state: Object,
		getDocumentId: () => mixed,
		messages: Object,
	})
	{
		this.#state = state;
		this.#getDocumentId = getDocumentId;
		this.#messages = messages;
		this.#editorApp = null;
		this.#editorVm = null;
		this.#bridgeUnsubscribe = null;
		this.#editorTarget = null;
	}

	get vm(): Object | null
	{
		return this.#editorVm;
	}

	async mount(editable: boolean, {
		provider = null,
		currentUser = {},
		readOnly = false,
		title = '',
		titleIcon = '',
		initialViews = null,
		initialBacklinks = null,
		initialFiles = null,
		lastChange = null,
		createdAt = null,
		updatedAt = null,
		initialSubscription = null,
		initialFavorite = null,
		notificationsEnabled = false,
		diskAttachmentsEnabled = false,
		videoEmbedLinkEnabled = false,
		aiEditorEnabled = false,
		aiEditorImageEnabled = false,
		aiEditorName = '',
		aiEditorCategory = '',
		aiEditorReadonlyCategory = '',
		isPublicMode = false,
		routerBase = '/note/',
		showActivityLine = true,
		onRenameTitle = null,
		onOpenInternalLink = null,
		onMentionClick = null,
		onOpenHistory = null,
	}: {
		provider?: Object | null,
		currentUser?: Object,
		readOnly?: boolean,
		title?: string,
		titleIcon?: string,
		initialViews?: Object | null,
		initialBacklinks?: Object | null,
		initialFiles?: Object | null,
		lastChange?: Object | null,
		createdAt?: string | null,
		updatedAt?: string | null,
		initialSubscription?: Object | null,
		initialFavorite?: boolean | null,
		notificationsEnabled?: boolean,
		diskAttachmentsEnabled?: boolean,
		videoEmbedLinkEnabled?: boolean,
		aiEditorEnabled?: boolean,
		aiEditorImageEnabled?: boolean,
		aiEditorName?: string,
		aiEditorCategory?: string,
		aiEditorReadonlyCategory?: string,
		isPublicMode?: boolean,
		routerBase?: string,
		showActivityLine?: boolean,
		onRenameTitle?: Function | null,
		onOpenInternalLink?: Function | null,
		onMentionClick?: Function | null,
		onOpenHistory?: Function | null,
	} = {}): Promise<boolean>
	{
		const target = document.getElementById(this.#state.editorMountId);
		if (!(target instanceof HTMLElement))
		{
			return false;
		}

		try
		{
			this.#editorApp = BitrixVue.createApp(DocumentEditorComponent, {
				modelValue: null,
				content: this.#state.content ?? null,
				editable,
				showToolbar: editable,
				documentId: Number(this.#getDocumentId()),
				collectionId: Number(this.#state.collectionId || 0),
				provider,
				currentUser,
				readOnly,
				title,
				// Glyph of the state of the document - see NoteEditor's titleIcon prop.
				titleIcon,
				// [#6] Base snapshot for the views widget — see create-document-feature.js's
				// applyLoadedDocument(); null falls back to the widget's own getViews call.
				initialViews,
				// Backlinks counter from the same bootstrap - see create-document-feature.js's
				// applyLoadedDocument(); null makes the chip read its own count.
				initialBacklinks,
				// The files map of the same bootstrap - see NoteEditor's initialFiles prop.
				initialFiles,
				// [#2] `{ authors, time } | null` for the activity-line chip's default (non-preview)
				// state — see create-document-feature.js's applyLoadedDocument()/state.lastChange.
				lastChange,
				// ISO creation timestamp for the chip's "Created ..." fallback.
				createdAt,
				// ISO timestamp of the last change - the date a visitor sees instead of the chip.
				updatedAt,
				// Bell state bundled with the bootstrap — the bell adopts it instead of its own getState.
				initialSubscription,
				// Star state from the same bootstrap - the star prefers it over the sidebar
				// store until the store reports a change of its own.
				initialFavorite,
				// UI feature flag for the subscription bell.
				notificationsEnabled,
				// Same channel for the Disk source of the file button: note.app's provide() does not
				// reach this app, so the flag arrives as a prop.
				diskAttachmentsEnabled,
				// Same channel again: gates the video link entry points of the toolbar, of the paste
				// handler and of a standing player's source panel.
				videoEmbedLinkEnabled,
			// DTO-01 verdict for the AI entry point in the toolbar, over the same boundary.
				aiEditorEnabled,
				aiEditorImageEnabled,
			aiEditorName,
			aiEditorCategory,
			aiEditorReadonlyCategory,
			isPublicMode,
			routerBase,
				showActivityLine,
				// Activity line renders inside DocumentEditorComponent (right
				// under the title) and builds its own lang via note.ui.document-history's
				// createHistoryMessages() — it no longer needs this bundle's own messages. The
				// open-history bridge still crosses this createApp() boundary.
				onRenameTitle,
				openInternalLink: onOpenInternalLink,
				onOpenInternalLink,
				onMentionClick,
				onOpenHistory,
			});
			this.#editorTarget = target;
			this.#editorVm = this.#editorApp.mount(`#${this.#state.editorMountId}`);
			// The native shell announces its bridge after the first frame, and props of this app stop
			// flowing in once it is mounted (same boundary as diskAttachmentsEnabled above). So the flag
			// is not handed over as a value: the editor is redrawn when it changes and reads it itself.
			this.#bridgeUnsubscribe?.();
			this.#bridgeUnsubscribe = NoteMobileBridgeContext.subscribe(() => {
				this.#editorVm?.$forceUpdate?.();
			});

			return true;
		}
		catch (error)
		{
			showErrorToast(error?.message || this.#messages.loadError);

			return false;
		}
	}

	unmount(): void
	{
		this.#bridgeUnsubscribe?.();
		this.#bridgeUnsubscribe = null;

		if (this.#editorApp)
		{
			this.#editorVm?.editor?.off('update', this.handleEditorUpdate);
			unmountVueApp(this.#editorApp, this.#editorTarget);
			this.#editorApp = null;
			this.#editorVm = null;
			this.#editorTarget = null;
		}
	}

	isMounted(): boolean
	{
		return this.#editorVm !== null;
	}

	setEditable(value: boolean): void
	{
		this.#editorVm?.setEditable?.(value);
	}

	setShowToolbar(value: boolean): void
	{
		this.#editorVm?.setShowToolbar?.(value);
	}

	// The state of the document changed under an editor that is already mounted - restored from
	// the bin, sent to the archive. Same bridge pattern as setEditable above.
	setTitleIcon(value: string): void
	{
		this.#editorVm?.setTitleIcon?.(value);
	}

	// [#11/NEW-A rework] Bridges document-page.js's version-preview state across the
	// BitrixVue.createApp() boundary — same pattern as setEditable/setShowToolbar above.
	// See DocumentEditorComponent.setPreview() for the merge semantics.
	setPreview(payload: Object): void
	{
		this.#editorVm?.setPreview?.(payload);
	}

	clearPreview(): void
	{
		this.#editorVm?.clearPreview?.();
	}

	focusTitleAndSelectAll(): void
	{
		this.#editorVm?.focusTitleAndSelectAll?.();
	}

	readData(): Object | null
	{
		try
		{
			return cloneDocumentContent(this.#editorVm?.editor?.getJSON?.() || createEmptyDocument());
		}
		catch
		{
			return null;
		}
	}

	readMarkdown(): string | null
	{
		try
		{
			const markdown = this.#editorVm?.editor?.getMarkdown?.();

			return typeof markdown === 'string' ? markdown : null;
		}
		catch
		{
			return null;
		}
	}

	async exportMarkdown(mode: 'links' | 'zip'): Promise<string | null>
	{
		try
		{
			const editor = this.#editorVm?.editor;
			if (!editor)
			{
				return null;
			}

			return await exportMarkdown(editor, Number(this.#getDocumentId()), mode);
		}
		catch
		{
			return null;
		}
	}

	hasAttachments(): boolean
	{
		try
		{
			const editor = this.#editorVm?.editor;

			return editor ? detectAttachments(editor) : false;
		}
		catch
		{
			return false;
		}
	}
}
