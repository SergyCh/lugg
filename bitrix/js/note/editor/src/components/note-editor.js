import { Dom, Loc, Runtime, Type } from 'main.core';
import { BIcon } from 'ui.icon-set.api.vue';
import { type Node, type Slice } from '@tiptap/pm/model';
import { type Selection } from '@tiptap/pm/state';
import { type EditorView } from '@tiptap/pm/view';
import { EditorToolbarComponent } from './editor-toolbar';
import { TableContextMenuComponent } from './table-context-menu';
import { TableAlignmentControls } from './nodes/table-alignment-controls';
import { LinkFloatingPopupComponent } from './link-floating-popup';
import { ActivityLineComponent, createHistoryMessages } from 'note.ui.document-history';
import { Loader } from 'note.ui.loader';
import { createEditorExtensions, MAX_IMAGE_SIZE } from '../extensions/registry';
import { FileUploadService } from '../services/file-upload-service';
import { FileMetaStore } from '../services/file-meta-store';
import { createEditorInstance } from '../utils/create-editor-instance';
import { resolveCanRedo, resolveCanUndo, resolveHeadingLevel } from '../utils/editor-state';
import { ToolbarPositionTracker } from '../utils/toolbar-tracking';
import { normalizeCurrentUser } from '../utils/normalize';
import { safeParseMarkdown } from '../utils/safe-parse-markdown';
import type { CurrentUser } from '../type';
import { createLinkSelectionDecorationPlugin } from '../extensions/link-selection-decoration';
import { createAttachmentSelectionDecorationPlugin } from '../extensions/attachment-selection-decoration';
import { buildVersionDiffDoc } from '../extensions/version-diff';
import { buildInternalDocumentUrl, parseInternalNoteLink } from '../utils/internal-link';
import { DOCUMENT_SOURCE } from '../utils/content-source';
import { getDocumentService } from '../application/document-service';
import { isAllowedUrl, openViaMobileApp, openLinkNative } from '../utils/open-link';
import {
	collectNativeUploadIds,
	createScopedUploadService,
	insertDiskAssetNodes,
	insertNativeUploadAssetNodes,
	insertUploadAssetNode,
	replaceNativeUploadTile,
	updateNativeUploadTile,
} from '../services/upload-orchestration';
import { DiskAttachmentStore } from '../services/disk-attachment-store';
import {
	serializePlainText,
	type ClipboardMessages,
	type CopySourceContext,
	type PlainTextContext,
} from '../services/clipboard/plain-text-serializer.ts';
import { DiskPickerService, resolveDiskPickerErrorMessage } from '../services/disk-picker-service';
import { NativeFileService, readDeviceFiles, readDiskObjectIds } from '../services/native-file-service';
import { NoteBridgeEvent, NoteMobileBridge, NoteMobileBridgeContext } from 'note.ui.mobile-bridge';
import { showErrorToast } from '../utils/show-error-toast';
import { AiSelectionTrigger } from '../services/ai-selection-trigger';
import { fitAiBindRect, resolveAiAnchorArea } from '../services/ai-anchor';
import { collectAiContext } from '../services/ai-context-service';
import { AiResultClaim, AiResultNotice } from '../services/ai-result-claim';
import { waitForToolbarLayoutTransition } from '../utils/toolbar-layout-transition.ts';
import { LiveAnnouncer } from 'ui.a11y';
import 'ui.notification';
import '../styles/editor.css';
import '../styles/editor.mobile.css';

// Disk's own picker is a popup with a hard minimum of this size, so a screen it does not fit is a
// screen it must not be offered on — a phone browser included, where it would open wider than the
// window. Inside the native shell the picker of the app stands in its place.
const DISK_PICKER_MIN_WIDTH = 980;
const DISK_PICKER_MIN_HEIGHT = 538;

function fitsDiskPickerWindow(): boolean
{
	const view = globalThis.window;

	return Boolean(view)
		&& view.innerWidth >= DISK_PICKER_MIN_WIDTH
		&& view.innerHeight >= DISK_PICKER_MIN_HEIGHT
	;
}

type CopyObservation = {
	view: EditorView,
	event: ClipboardEvent,
	doc: Node,
	selection: Selection,
	slice: Slice,
	documentId: number | string | null,
	source: CopySourceContext,
};

const DEFAULT_CONTENT = {
	type: 'doc',
	content: [
		{
			type: 'paragraph',
		},
	],
};

// The claim reports what happened to a result by reason; the phrases live here, where Loc does.
const AI_RESULT_NOTICE_PHRASE = {
	[AiResultNotice.PLACED_BELOW]: 'NOTE_EDITOR_AI_RESULT_PLACED_BELOW',
	[AiResultNotice.DEGRADED]: 'NOTE_EDITOR_AI_RESULT_DEGRADED',
	[AiResultNotice.PLACE_GONE]: 'NOTE_EDITOR_AI_RESULT_PLACE_GONE',
	// A generated image that could not be stored is an ordinary failed upload, and says so in the
	// words the editor already uses for one.
	[AiResultNotice.UPLOAD_FAILED]: 'NOTE_EDITOR_UPLOAD_NODE_ERROR_UPLOAD',
};

// The accessible name of both AI buttons when DTO-01 arrives without one. Neither carries a caption
// of its own, so an empty name would leave an icon nobody can address. Same word the server falls
// back to (EditorCopilotAvailability::FALLBACK_NAME) — a product name, not a phrase to translate.
const AI_NAME_FALLBACK = 'BitrixGPT';

// What a press on the button next to a selection opens, by mode of the document: the full dialog
// while the text may be edited, the menu of ready commands while it may only be read.
const AI_POPUP_TYPE = Object.freeze({
	dialog: 'dialog',
	menu: 'menu',
});
function createClipboardHandlers(component: {
	documentId: number | string | null,
	editor: { view: EditorView } | null,
	resolveClipboardTextContext: () => PlainTextContext,
}): {
	observeCopy: (view: EditorView, event: ClipboardEvent) => boolean,
	clipboardTextSerializer: (slice: Slice, view: EditorView) => string,
	clearCopyObservation: () => void,
}
{
	let copyObservation: CopyObservation | null = null;
	const observeCopy = (view: EditorView, event: ClipboardEvent): boolean => {
		copyObservation = null;
		try
		{
			const { doc, selection } = view.state;
			let hasOrderedList = false;
			for (let depth = selection.$from.depth; depth >= 0; depth -= 1)
			{
				if (selection.$from.node(depth).type.name === 'orderedList')
				{
					hasOrderedList = true;
					break;
				}
			}

			if (!hasOrderedList)
			{
				return false;
			}

			const slice = selection.content();
			const orderedListStarts: { [string]: number } = {};
			let node = slice.content.firstChild;
			const path = [];
			for (let depth = 1; node && depth <= slice.openStart; depth += 1)
			{
				path.push(0);
				const sourceDepth = selection.$from.depth - slice.openStart + depth;
				const source = selection.$from.node(sourceDepth);
				if (node.type !== source.type)
				{
					break;
				}

				if (node.type.name === 'orderedList')
				{
					const start = Number.isInteger(source.attrs.start) ? source.attrs.start : 1;
					orderedListStarts[path.join('/')] = start + selection.$from.index(sourceDepth);
				}

				node = node.firstChild;
			}

			const observation = {
				view,
				event,
				doc,
				selection,
				slice,
				documentId: component.documentId,
				source: { orderedListStarts },
			};
			copyObservation = observation;
			queueMicrotask(() => {
				if (copyObservation === observation)
				{
					copyObservation = null;
				}
			});
		}
		catch
		{
			copyObservation = null;
		}

		return false;
	};

	const clipboardTextSerializer = (slice: Slice, view: EditorView): string => {
		const observation = copyObservation;
		copyObservation = null;

		const source = observation
			&& !view.isDestroyed
			&& component.editor?.view === view
			&& observation.view === view
			&& observation.event.eventPhase !== Event.NONE
			&& !observation.event.defaultPrevented
			&& observation.documentId === component.documentId
			&& observation.doc === view.state.doc
			&& observation.selection === view.state.selection
			&& slice.eq(observation.slice)
			? observation.source
			: null
		;

		return serializePlainText(slice, source, component.resolveClipboardTextContext());
	};

	return {
		observeCopy,
		clipboardTextSerializer,
		clearCopyObservation: () => {
			copyObservation = null;
		},
	};
}

export const DocumentEditorComponent = {
	name: 'NoteDocumentEditor',
	components: {
		BIcon,
		EditorToolbarComponent,
		TableContextMenuComponent,
		TableAlignmentControls,
		LinkFloatingPopupComponent,
		ActivityLineComponent,
		Loader,
		// [#11 rework] NoteDocumentEditor (self) is registered right after this object literal —
		// see the self-registration statement at the end of the file and the `contentOnly` prop doc.
	},
	props: {
		// [#11 rework] True only for the nested read-only instance this component mounts for
		// itself while previewing a version (see `isPreviewMode`/`setPreview` below): suppresses
		// the title block and the activity line, which the OUTER instance already renders (the
		// preview only replaces the document body, not the whole page chrome).
		contentOnly: {
			type: Boolean,
			default: false,
		},
		// [version-diff] Preview-only props (set on the nested content-only instance): when
		// `diffHighlight` is on and `diffBaseMarkdown` holds the live document's markdown, the
		// preview overlays a diff of the rendered version against that base (see applyVersionDiff).
		diffHighlight: {
			type: Boolean,
			default: false,
		},
		diffBaseMarkdown: {
			type: String,
			default: null,
		},
		editable: {
			type: Boolean,
			default: true,
		},
		showToolbar: {
			type: Boolean,
			default: true,
		},
		// Off for embedded surfaces that are not a document page (the collection description):
		// the activity line's chip/views/bell belong to a document the user navigated to, and
		// skipping the component also skips its own views/subscription requests.
		showActivityLine: {
			type: Boolean,
			default: true,
		},
		modelValue: {
			type: [Object, String],
			default: null,
		},
		content: {
			type: [Object, String],
			default: null,
		},
		extraExtensions: {
			type: Array,
			default: () => [],
		},
		uploadAdapter: {
			type: Object,
			default: null,
		},
		documentId: {
			type: [Number, String],
			default: null,
		},
		collectionId: {
			type: [Number, String],
			default: null,
		},
		provider: {
			type: Object,
			default: null,
		},
		currentUser: {
			type: Object,
			default: () => ({}),
		},
		readOnly: {
			type: Boolean,
			default: false,
		},
		title: {
			type: String,
			default: '',
		},
		// Glyph of the state the document is in - a box for the archive, a trash can for the bin,
		// nothing for a live one. The page hands over the glyph and not the state itself: the editor
		// draws a document and knows nothing of the surfaces it is read from.
		titleIcon: {
			type: String,
			default: '',
		},
		onMentionClick: {
			type: Function,
			default: null,
		},
		openInternalLink: {
			type: Function,
			default: null,
		},
		// Activity line hub (chip / eye / bell), rendered right under the
		// <h1> title — that DOM lives in this component, not in note-document-page.js.
		// ActivityLineComponent now lives in the note.ui.document-history extension and owns its
		// own lang (see historyMessages below). `lastChange` is `{ authors, time } | null`,
		// normalized upstream in note.app's route-document-resolver.js and threaded through
		// create-document-state.js/EditorMount (the bell is self-contained since P6.T4 — no
		// `subscribed` prop needed).
		lastChange: {
			type: Object,
			default: null,
		},
		// ISO creation timestamp - passed through to ActivityLineComponent for the chip's
		// "Created <date>" fallback when there is no last-change info.
		createdAt: {
			type: String,
			default: null,
		},
		// ISO timestamp of the last change - passed through to ActivityLineComponent, which shows it
		// as a plain date to a visitor (the public answer names it updatedAt and carries no author).
		updatedAt: {
			type: String,
			default: null,
		},
		// Bootstrap UI flag for the subscription bell. Defaults off (hidden).
		notificationsEnabled: {
			type: Boolean,
			default: false,
		},
		// Decides whether the file button offers a choice of sources at all. Off — the button uploads
		// from the device exactly as it always has. A prop and not an inject: this component is the
		// root of its own Vue app (see EditorMount), and note.app's provide() does not cross that
		// boundary — the flag travels the same way notificationsEnabled does.
		diskAttachmentsEnabled: {
			type: Boolean,
			default: false,
		},
		// Gates every way to turn a video link into a player: the "insert by link" toolbar item, the
		// paste handler and the source panel of a standing player. Off — the video button uploads from
		// the device exactly as it always has, and players already in the document keep rendering.
		// A prop for the same reason as the flag above.
		videoEmbedLinkEnabled: {
			type: Boolean,
			default: false,
		},
		// DTO-01: the server's verdict on AI in the editor, the region-aware product name and the
		// prompt categories for the two modes. Props for the same reason as the flag above — the page
		// component injects them, this app does not see note.app's provide. All default to "no entry
		// point": a field the server never sent must not half-enable the feature.
		aiEditorEnabled: {
			type: Boolean,
			default: false,
		},
		aiEditorImageEnabled: {
			type: Boolean,
			default: false,
		},
		aiEditorName: {
			type: String,
			default: '',
		},
		aiEditorCategory: {
			type: String,
			default: '',
		},
		aiEditorReadonlyCategory: {
			type: String,
			default: '',
		},
		// The public-mode flag, travelling as a prop for the same reason as the one above: note.app's
		// provide() does not cross the EditorMount boundary. Passed straight through to the meta line.
		isPublicMode: {
			type: Boolean,
			default: false,
		},
		// Where the content of this editor lives: a document (default) or the description of a
		// knowledge base, which owns files and mentions without owning a document to name them by.
		// The resolvers of files and mentions both read it - see content-source.js.
		contentSource: {
			type: String,
			default: DOCUMENT_SOURCE,
		},
		// The router base of the circuit, a prop for the same reason as the flag above. Feeds the
		// address of a document mention (see NoteMentionResolverExtension).
		routerBase: {
			type: String,
			default: '/note/',
		},
		// [#6] Initial "who viewed" snapshot bundled with the document bootstrap payload —
		// passed straight through to ActivityLineComponent/ViewsWidgetComponent, which uses it
		// as a base and skips its own getViews call when present (see note.editor's type.js).
		initialViews: {
			type: Object,
			default: null,
		},
		// Backlinks counter bundled with the document bootstrap payload - passed through to
		// ActivityLineComponent/BacklinksWidgetComponent, which adopts it instead of reading the count
		// itself (see note.editor's type.js). `null` = nothing reported, the widget asks on its own.
		initialBacklinks: {
			type: Object,
			default: null,
		},
		// Bell state bundled with the document bootstrap — passed through to ActivityLineComponent/
		// SubscriptionBellComponent so the bell skips its own getState call on mount.
		initialSubscription: {
			type: Object,
			default: null,
		},
		// "In favorites" flag bundled with the document bootstrap - passed through to
		// ActivityLineComponent/FavoriteStarComponent so the star is right on the first frame of a
		// document opened by a direct link. `null` = nothing reported, the star reads the sidebar only.
		initialFavorite: {
			type: Boolean,
			default: null,
		},
		// The files map bundled with the document (or the version) answer: `fileId -> payload`.
		// `null` = nothing reported, every file is resolved by a request.
		initialFiles: {
			type: Object,
			default: null,
		},
	},
	emits: ['ready', 'update:modelValue', 'update:content', 'rename-title', 'open-internal-link', 'open-history'],
	data()
	{
		return {
			editor: null,
			editorTick: 0,
			// The shell announces its bridge after the first frame, so this is a value that changes
			// while the editor stands: everything that reads it is redrawn by the subscription below.
			nativeShell: NoteMobileBridgeContext.get(),
			// The picker of Disk needs a window of its own size, and the window is resized while the
			// editor stands: the answer is kept in the state and renewed on resize, not read once.
			diskPickerFits: fitsDiskPickerWindow(),
			lastEmittedModelValue: null,
			internalUpdateDepth: 0,
			toolbarFixed: false,
			toolbarLeft: 0,
			toolbarMaxWidth: 0,
			toolbarTop: 10,
			internalTitle: this.title,
			isTitleEditing: false,
			titleBeforeEdit: '',
			editableLocal: this.editable,
			// The state of a document can change while it is open - it is restored from the bin or
			// sent to the archive - and the editor lives behind its own createApp(): the page pushes
			// the new glyph in through setTitleIcon, the same way it pushes the editable flag.
			titleIconLocal: this.titleIcon,
			showToolbarLocal: this.showToolbar,
			// Toolbar enter/leave animation state. `toolbarInDom` keeps the node mounted
			// through the leave transition; `toolbarShown` toggles the `.is-visible` class
			// the CSS transition animates. Driven by a rAF (not Vue <Transition>, which
			// force-reflows on every toggle).
			toolbarInDom: this.showToolbar,
			toolbarShown: this.showToolbar,
			toolbarLayoutStable: true,
			toolbarLayoutCycle: 0,
			// [#11/#12 rework] Version-preview state — driven imperatively by EditorMount's
			// setPreview()/clearPreview() (see create-document-feature.js's showVersionPreview/
			// hideVersionPreview), not by props: this instance is mounted once via
			// BitrixVue.createApp and its props don't re-flow reactively from outside afterwards
			// (the same reason `title` is pushed via `updateTitle()` instead of a prop watcher).
			previewActive: false,
			previewLoading: false,
			previewMarkdown: null,
			previewMeta: null,
			previewError: false,
			// [version-diff] Diff state pushed down to the nested preview instance as reactive props
			// (unlike the imperative preview-body state above, this crosses an ordinary Vue child
			// boundary, so a plain data->prop binding is enough).
			previewDiffHighlight: false,
			previewDiffBaseMarkdown: null,
			previewFiles: null,
			// Whether an attempt at the AI dialog is still standing, and whether that attempt ever put a
			// dialog on the screen. The first decides what there is to let go of when the attempt ends,
			// however it ends; the second, whether anything took focus that has to give it back. The
			// adapter itself stays a non-reactive handle (see created()).
			aiSurfaceOpen: false,
			aiSurfaceShown: false,
		};
	},
	computed: {
		isPreviewMode(): boolean
		{
			return this.previewActive;
		},
		// The one place the product name of DTO-01 enters the client, and so the one place its absence
		// is answered — both entry points are named from here.
		aiName(): string
		{
			return Type.isStringFilled(this.aiEditorName) ? this.aiEditorName : AI_NAME_FALLBACK;
		},
		// Optional features whose hotkeys the keymap may bind at all (see buildHotkeyShortcuts). Named the
		// same way the shortcuts panel names them, from the same flag.
		enabledHotkeyFeatures(): Array<string>
		{
			return this.diskAttachmentsEnabled ? ['diskAttachments'] : [];
		},
		// Inside the shell every way of attaching a file leads to the picker of the app, so the
		// separate sources — Disk, a picture, a video — have nothing left to offer: which block a file
		// becomes is decided by the file, not by the button that was pressed.
		nativeFileEntry(): boolean
		{
			return this.nativeShell;
		},
		// The web picker of Disk is offered where its window fits and the shell is not there to offer
		// its own. The server no longer answers this: a page reloaded inside the shell arrives without
		// the mobile prefix its entry point stripped, and the hit stops looking mobile.
		showDiskSourceButton(): boolean
		{
			return this.diskAttachmentsEnabled && !this.nativeShell && this.diskPickerFits;
		},
		displayTitle(): string
		{
			if (this.internalTitle)
			{
				return this.internalTitle;
			}

			const id = Number(this.documentId);

			return id > 0 ? `${Loc.getMessage('NOTE_EDITOR_DOCUMENT_TITLE')} #${id}` : '';
		},
		headingLevel(): number
		{
			const current = this.editor;
			const editorTick = this.editorTick;

			void editorTick;

			return resolveHeadingLevel(current);
		},
		canUndo(): boolean
		{
			const current = this.editor;
			const editorTick = this.editorTick;

			void editorTick;

			return resolveCanUndo(current);
		},
		canRedo(): boolean
		{
			const current = this.editor;
			const editorTick = this.editorTick;

			void editorTick;

			return resolveCanRedo(current);
		},
		normalizedCurrentUser(): CurrentUser
		{
			return normalizeCurrentUser(this.currentUser);
		},
		isReadOnly(): boolean
		{
			return Boolean(this.readOnly);
		},
		effectiveEditable(): boolean
		{
			return Boolean(this.editableLocal) && !this.isReadOnly;
		},
		effectiveTitleIcon(): string
		{
			return String(this.titleIconLocal || '');
		},
		// Static per-request lang strings for the history hub (note.ui.document-history owns
		// its own lang now — see that extension's src/messages.js).
		historyMessages(): Object
		{
			return createHistoryMessages();
		},
	},
	watch: {
		editable(nextEditable)
		{
			this.editableLocal = Boolean(nextEditable);
		},
		showToolbar(nextShowToolbar)
		{
			this.showToolbarLocal = Boolean(nextShowToolbar);
		},
		showToolbarLocal(nextShow)
		{
			this.animateToolbar(Boolean(nextShow));
		},
		editableLocal()
		{
			this.applyEditableState();
		},
		readOnly(nextReadOnly)
		{
			void nextReadOnly;
			this.applyEditableState();
		},
		// The AI entry point next to a selection follows the mode of the document: phase 1 offers it
		// while the text may be edited, and [P4.T1] gives the same trigger its own handler for reading.
		effectiveEditable()
		{
			this.syncAiSelectionTrigger();
			// A result claimed while the text could be edited is not held over until the right comes
			// back: the place it named has been read-only in between, and the dialog standing over that
			// place goes with it rather than waiting for a save it can no longer make.
			if (!this.effectiveEditable)
			{
				this.dismissAiSurface();
				this.releaseAiResultClaim();
			}
		},
		// A different document is a different text, so the button of the previous selection goes away,
		// the dialog opened about the previous text closes, and the place a pending result was promised
		// no longer exists.
		documentId()
		{
			this.aiSelectionTrigger?.hide();
			this.dismissAiSurface();
			this.releaseAiResultClaim();
			this.aiReadonlyMenu?.close();
		},
		modelValue(nextValue)
		{
			this.syncIncomingContent(nextValue);
		},
		content(nextValue)
		{
			this.syncIncomingContent(nextValue);
		},
		title(nextValue)
		{
			if (this.isTitleEditing)
			{
				return;
			}

			this.internalTitle = nextValue;
		},
		// [version-diff] The highlight toggle is NOT watched here: the diff is baked into the doc once
		// per version, and showing/hiding it is a pure CSS class flip on the preview wrapper (driven by
		// the parent's previewDiffHighlight) — no content reload, no re-resolve. Only a change of the
		// base document (i.e. a version switch) rebuilds the merged doc. The version body itself is
		// handled by the content watcher → syncIncomingContent → renderPreviewDoc.
		diffBaseMarkdown()
		{
			this.renderPreviewDoc();
		},
	},
	created()
	{
		// Non-reactive handles for the toolbar enter/leave animation.
		this.toolbarEnterRaf = 0;
		this.cancelToolbarLayoutWait = null;
		this.unsubscribeBridge = null;
		this.unsubscribeNativeUploads = [];
		// The single AI adapter of this application and the promise that creates it. Handles, not
		// state: a class instance in data() would be handed to Vue to make reactive.
		this.aiCopilot = null;
		this.aiCopilotLoad = null;
		// The view mode has an entry point of its own and an adapter of its own: its menu can only read
		// the document, and the two are never open at once because the document is in one mode at a time.
		this.aiReadonlyMenu = null;
		this.aiReadonlyMenuLoad = null;
		this.aiSelectionTrigger = null;
		// The place a result belongs to, recorded when the dialog opens and dropped when it can no
		// longer be trusted. One at a time: one dialog claims one place.
		this.aiResultClaim = null;
		// Teardown flag for both AI loaders. beforeUnmount cannot destroy an adapter that does not exist
		// yet and never runs a second time, so a load that outlives the component reads this and stops.
		this.aiTornDown = false;
		// The public circuit is not always entered through createDocumentFeature: the description of a
		// knowledge base mounts this component directly, with no document and no feature around it.
		// Without the flag the file resolver trusts the addresses the content carries - they were
		// written by the workspace, point at the combat file action and answer a visitor with 401.
		// Raised only, never lowered: a combat editor never mounts inside a public page.
		if (this.isPublicMode === true)
		{
			getDocumentService().setPublicMode(true);
		}
	},
	mounted()
	{
		this.createEditor();
		this.subscribeToNativeShell();
		globalThis.window?.addEventListener('resize', this.handleWindowResize);
		this.toolbarTracker = new ToolbarPositionTracker({
			state: this,
			getRoot: () => this.$refs.root,
			getAnchor: () => this.$refs.toolbarAnchor,
		});
		this.toolbarTracker.start();
		this.syncAiSelectionTrigger();
	},
	beforeUnmount()
	{
		this.unsubscribeFromNativeShell();
		globalThis.window?.removeEventListener('resize', this.handleWindowResize);
		this.toolbarLayoutCycle += 1;
		this.clearToolbarAnim();
		this.toolbarTracker?.stop();
		// Everything AI is torn down here and only here: a load still in flight must not resume into a
		// component that is already gone.
		this.aiTornDown = true;
		this.aiSelectionTrigger?.stop();
		this.aiSelectionTrigger = null;
		this.releaseAiResultClaim();
		// Teardown closes the dialog too, and there is nothing left to hand focus back to.
		this.aiSurfaceOpen = false;
		this.aiSurfaceShown = false;
		// destroy, not close: the adapter keeps one shell for the whole session, and that shell holds
		// subscriptions that reach this component through the ports. ai.copilot never lets go of a
		// shell it has shown, so an editor that only closed its dialog would stay alive behind it.
		this.aiCopilot?.destroy();
		this.aiReadonlyMenu?.close();
		this.editor?.off?.('note:hotkey', this.handleEditorHotkeyIntent);
		FileMetaStore.release(this.editor);
		this.editor?.destroy();
		this.editor = null;
	},
	methods: {
		handleWindowResize(): void
		{
			this.diskPickerFits = fitsDiskPickerWindow();
		},
		async activateInternalLink(anchor: HTMLAnchorElement, payload: Object, origin: string): Promise<void>
		{
			const isAnotherDocument = payload.type === 'document'
				&& Number(payload.id) !== Number(this.documentId)
			;
			if (isAnotherDocument && Dom.hasClass(anchor, 'note-editor-link--pending'))
			{
				return;
			}

			if (isAnotherDocument)
			{
				Dom.addClass(anchor, 'note-editor-link--pending');
			}

			try
			{
				const nextPayload = { ...payload, origin };
				if (Type.isFunction(this.openInternalLink))
				{
					await this.openInternalLink(nextPayload);
				}
				else
				{
					this.$emit('open-internal-link', nextPayload);
				}
			}
			finally
			{
				Dom.removeClass(anchor, 'note-editor-link--pending');
			}
		},
		handleEditorAnchorClick(event: MouseEvent): boolean
		{
			if (event.defaultPrevented)
			{
				return false;
			}

			if (
				this.editor?.isEditable
				|| event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
			)
			{
				return false;
			}

			const target = event.target instanceof Element ? event.target : null;
			const anchor = target?.closest('a[href]');
			if (!(anchor instanceof HTMLAnchorElement))
			{
				return false;
			}

			const parsed = parseInternalNoteLink(anchor.getAttribute('href'), undefined, this.routerBase);
			if (parsed)
			{
				event.preventDefault();
				void this.activateInternalLink(anchor, parsed, event.detail === 0 ? 'keyboard' : 'pointer');

				return true;
			}

			// External / non-note link: inside the mobile app route it through the
			// native bridge instead of escaping to the OS browser. Desktop keeps
			// the browser's default anchor navigation.
			// Same scheme allowlist as the mention path — disallowed schemes fall through to default anchor behaviour.
			if (isAllowedUrl(anchor.href) && openViaMobileApp(anchor.href))
			{
				event.preventDefault();

				return true;
			}

			return false;
		},
		handleEditorAnchorKeydown(event: KeyboardEvent): boolean
		{
			if (event.defaultPrevented || this.editor?.isEditable || (event.key !== 'Enter' && event.key !== ' '))
			{
				return false;
			}

			const target = event.target instanceof Element ? event.target : null;
			const anchor = target?.closest('a[href]');
			if (!(anchor instanceof HTMLAnchorElement))
			{
				return false;
			}

			const parsed = parseInternalNoteLink(anchor.getAttribute('href'), undefined, this.routerBase);
			if (!parsed)
			{
				return false;
			}

			event.preventDefault();
			void this.activateInternalLink(anchor, parsed, 'keyboard');

			return true;
		},
		updateTitle(newTitle: string): void
		{
			this.internalTitle = newTitle;
		},
		handleOpenHistory(): void
		{
			this.$emit('open-history');
		},
		// Reuses the mention-chip navigation contract (open-link.js): native user card in the
		// mobile app, a new tab on desktop. Handed down to the activity line's avatar stack.
		openUserProfile(userId: number): void
		{
			const id = Number(userId);
			if (!Number.isInteger(id) || id <= 0)
			{
				return;
			}

			openLinkNative(`/company/personal/user/${id}/`);
		},
		// [#11/NEW-A rework] Called imperatively by EditorMount (see create-document-feature.js's
		// showVersionPreview) — merges partial state so the caller can call it once with
		// `{ loading: true, meta }` to show the loader immediately, then again with just
		// `{ loading: false, markdown }` once the version body has loaded, without re-sending
		// `meta`. Never touches `this.editor` (the live, collaboration-bound instance) — the
		// preview body renders in a separate nested instance of this same component instead
		// (see `contentOnly` prop and the template's `isPreviewMode` branch).
		setPreview({
			loading = false,
			markdown = null,
			meta = null,
			error = false,
			highlight = null,
			baseMarkdown = null,
			files = null,
		}: {
			loading?: boolean,
			markdown?: string | null,
			meta?: Object | null,
			error?: boolean,
			highlight?: boolean | null,
			baseMarkdown?: string | null,
			files?: Object | null,
		} = {}): void
		{
			this.previewActive = true;
			this.previewLoading = loading;
			this.previewError = error;

			if (markdown !== null)
			{
				this.previewMarkdown = markdown;
			}

			if (meta !== null)
			{
				this.previewMeta = meta;
			}

			if (files !== null)
			{
				this.previewFiles = files;
			}

			// [version-diff] Merge-updatable like the fields above: a highlight toggle re-calls
			// setPreview with only `highlight`/`baseMarkdown`, leaving the loaded body untouched.
			if (highlight !== null)
			{
				this.previewDiffHighlight = Boolean(highlight);
			}

			if (baseMarkdown !== null)
			{
				this.previewDiffBaseMarkdown = baseMarkdown;
			}
		},
		clearPreview(): void
		{
			this.previewActive = false;
			this.previewLoading = false;
			this.previewMarkdown = null;
			this.previewMeta = null;
			this.previewError = false;
			this.previewDiffHighlight = false;
			this.previewDiffBaseMarkdown = null;
			this.previewFiles = null;
		},
		// [version-diff] Renders the preview body for the content-only instance, baking the diff into
		// the document ONCE per version. When a base (previous) version is present it builds the merged
		// doc (version N + spliced-in removed N-1 slices, every change tagged by the diffChange mark /
		// diffState attr); otherwise it renders the plain version. Called on create and on a version
		// switch (content / base change) — NOT on the highlight toggle, which is a pure CSS flip. A
		// signature guard skips redundant rebuilds so the two watchers firing on one switch cost one
		// setContent. setContent(doc, false) emits no update and there is no provider — fully inert.
		renderPreviewDoc(): void
		{
			const editor = this.editor;
			if (!editor || !this.contentOnly)
			{
				return;
			}

			const markdown = Type.isString(this.content) ? this.content : '';
			const hasBase = Type.isString(this.diffBaseMarkdown);
			const signature = `${markdown}\0${hasBase ? `1:${this.diffBaseMarkdown}` : `0`}`;
			if (signature === this.previewDocSignature)
			{
				return;
			}
			this.previewDocSignature = signature;

			const versionDocJson = safeParseMarkdown(editor, markdown).doc;
			const doc = hasBase
				? buildVersionDiffDoc(editor.schema, versionDocJson, safeParseMarkdown(editor, this.diffBaseMarkdown).doc)
				: versionDocJson;

			editor.commands.setContent(doc, false);
			this.editorTick += 1;
		},
		setEditable(value: boolean): void
		{
			this.editableLocal = Boolean(value);
		},
		setTitleIcon(value: string): void
		{
			this.titleIconLocal = String(value || '');
		},
		applyEditableState(): void
		{
			const editor = this.editor;
			if (!editor)
			{
				return;
			}

			// contenteditable and spellcheck both live in the root document decoration, so they go in
			// one setOptions and cost one recompute pass instead of two. setEditable() is what used to
			// emit the update below; node views hang their editable-dependent parts on it (upload tiles,
			// video cards, resize handles), so it is emitted here by hand in the same shape.
			editor.setOptions({
				editable: this.effectiveEditable,
				editorProps: this.resolveEditorProps(),
			});
			editor.emit('update', {
				editor,
				transaction: editor.state.tr,
				appendedTransactions: [],
			});

			// Leaving edit mode: drop the lingering selection so the attachment outline doesn't
			// stay drawn (and handles don't re-surface) once back in view mode.
			if (!this.effectiveEditable && !editor.state.selection.empty)
			{
				editor.commands.setTextSelection(editor.state.selection.from);
				editor.commands.blur();
			}
		},
		setShowToolbar(value: boolean): void
		{
			this.showToolbarLocal = Boolean(value);
		},
		animateToolbar(show: boolean): void
		{
			this.clearToolbarAnim();
			const cycle = this.toolbarLayoutCycle + 1;
			this.toolbarLayoutCycle = cycle;
			this.toolbarLayoutStable = false;

			if (show)
			{
				// Mount at the "from" state (no .is-visible), let the browser paint it, then
				// flip to visible so the transition has a committed start value. Double rAF
				// (paint the from-state on frame 1, animate on frame 2) does what Vue's
				// forceReflow() does, but without the synchronous document.body.offsetHeight
				// read that was causing the jank.
				this.toolbarInDom = true;
				this.$nextTick(() => {
					if (cycle !== this.toolbarLayoutCycle)
					{
						return;
					}

					this.toolbarEnterRaf = requestAnimationFrame(() => {
						if (cycle !== this.toolbarLayoutCycle)
						{
							return;
						}

						this.toolbarEnterRaf = requestAnimationFrame(() => {
							this.toolbarEnterRaf = 0;
							if (cycle !== this.toolbarLayoutCycle)
							{
								return;
							}

							this.toolbarShown = true;
							this.$nextTick(() => this.startToolbarLayoutWait(cycle, show));
						});
					});
				});
			}
			else
			{
				this.toolbarShown = false;
				this.$nextTick(() => this.startToolbarLayoutWait(cycle, show));
			}
		},
		startToolbarLayoutWait(cycle: number, show: boolean): void
		{
			if (cycle !== this.toolbarLayoutCycle || this.toolbarShown !== show)
			{
				return;
			}

			const placeholder = this.$refs.toolbarPlaceholder instanceof HTMLElement
				? this.$refs.toolbarPlaceholder
				: null;
			const toolbar = !placeholder && !show && this.$refs.toolbar?.$el instanceof HTMLElement
				? this.$refs.toolbar.$el
				: null;
			const transitionElement = placeholder ?? toolbar;
			this.cancelToolbarLayoutWait = waitForToolbarLayoutTransition(transitionElement, {
				visible: show,
				propertyName: placeholder ? 'height' : 'opacity',
				onComplete: () => {
					this.cancelToolbarLayoutWait = null;
					this.finishToolbarLayoutChange(cycle, show);
				},
			});
		},
		finishToolbarLayoutChange(cycle: number, show: boolean): void
		{
			if (cycle !== this.toolbarLayoutCycle || this.toolbarShown !== show)
			{
				return;
			}

			if (show)
			{
				this.toolbarLayoutStable = true;

				return;
			}

			this.toolbarInDom = false;
			this.$nextTick(() => {
				if (cycle === this.toolbarLayoutCycle && this.toolbarShown === show)
				{
					this.toolbarLayoutStable = true;
				}
			});
		},
		clearToolbarAnim(): void
		{
			if (this.toolbarEnterRaf)
			{
				cancelAnimationFrame(this.toolbarEnterRaf);
				this.toolbarEnterRaf = 0;
			}

			if (this.cancelToolbarLayoutWait)
			{
				this.cancelToolbarLayoutWait();
				this.cancelToolbarLayoutWait = null;
			}
		},
		onTitleFocus(): void
		{
			this.titleBeforeEdit = this.internalTitle;
			this.isTitleEditing = true;
		},
		focusTitleAndSelectAll(): void
		{
			const el = this.$refs.titleEl;
			if (!(el instanceof HTMLElement))
			{
				return;
			}

			el.focus();
			const range = document.createRange();
			range.selectNodeContents(el);
			const selection = window.getSelection();
			if (selection)
			{
				selection.removeAllRanges();
				selection.addRange(range);
			}
		},
		onTitleBlur(): void
		{
			const el = this.$refs.titleEl;
			// Tearing the title down blurs it, and by then the ref is gone: there is no text to read
			// and nothing to rename.
			if (!(el instanceof HTMLElement))
			{
				this.isTitleEditing = false;

				return;
			}

			const newTitle = (el.textContent || '').trim();
			if (newTitle && newTitle !== this.titleBeforeEdit)
			{
				this.internalTitle = newTitle;
				this.$emit('rename-title', newTitle);
			}
			else
			{
				el.textContent = this.titleBeforeEdit;
			}

			this.isTitleEditing = false;
		},
		onTitleKeydown(event: KeyboardEvent): void
		{
			const el = this.$refs.titleEl;
			if (event.key === 'Enter')
			{
				event.preventDefault();
				el.blur();
				this.editor?.commands.focus('start');
			}
			else if (event.key === 'Escape')
			{
				el.textContent = this.titleBeforeEdit;
				el.blur();
			}
		},
		onTitlePaste(event: ClipboardEvent): void
		{
			event.preventDefault();
			const text = event.clipboardData?.getData('text/plain') || '';
			document.execCommand('insertText', false, text);
		},
		createEditor(content?: Object): void
		{
			if (!(this.$refs.content instanceof HTMLElement))
			{
				return;
			}

			const uploadService = this.resolveUploadService();
			const extraExtensions = Array.isArray(this.extraExtensions) ? this.extraExtensions.filter(Boolean) : [];
			const extensions = [
				...createEditorExtensions({
					uploadService,
					provider: this.provider,
					user: this.normalizedCurrentUser,
					documentId: this.documentId,
					onMentionClick: typeof this.onMentionClick === 'function' ? this.onMentionClick : null,
					hotkeyFeatures: this.enabledHotkeyFeatures,
					videoEmbedLinkEnabled: this.videoEmbedLinkEnabled,
					isPublicMode: this.isPublicMode === true,
					contentSource: this.contentSource,
					routerBase: this.routerBase,
				}),
				...extraExtensions,
			];

			this.clipboardHandlers = createClipboardHandlers(this);
			const { clearCopyObservation } = this.clipboardHandlers;

			const resolvedContent = content ?? (this.provider ? undefined : this.resolveInitialContent());
			const isMarkdownContent = Type.isString(resolvedContent);
			this.editor = createEditorInstance({
				element: this.$refs.content,
				editable: this.effectiveEditable,
				extensions,
				enableCoreExtensions: {
					clipboardTextSerializer: false,
				},
				editorProps: this.resolveEditorProps(),
				content: isMarkdownContent ? undefined : resolvedContent,
				// Before the document is built: the node views of the first render already find their files.
				onBeforeCreate: ({ editor }) => {
					FileMetaStore.seed(editor, this.initialFiles);
				},
				onUpdate: ({ editor }) => {
					const json = editor.getJSON();
					this.lastEmittedModelValue = JSON.stringify(json);
					this.internalUpdateDepth += 1;
					this.$emit('update:modelValue', json);
					this.$emit('update:content', json);
					setTimeout(() => {
						this.internalUpdateDepth = Math.max(0, this.internalUpdateDepth - 1);
					}, 0);
					this.editorTick += 1;
				},
				onSelectionUpdate: () => {
					this.editorTick += 1;
				},
				onTransaction: () => {
					this.editorTick += 1;
				},
				onDestroy: clearCopyObservation,
				onCreate: ({ editor }) => {
					this.$emit('ready', editor);
				},
			});
			// The preview instance sets its own body via renderPreviewDoc (baking the diff) below —
			// skip the plain initial setContent for it to avoid a throwaway render + double resolve.
			if (isMarkdownContent && !this.contentOnly)
			{
				const { doc } = safeParseMarkdown(this.editor, resolvedContent);
				this.editor.commands.setContent(doc, false);
			}
			this.editor.registerPlugin(createLinkSelectionDecorationPlugin());
			this.editor.registerPlugin(createAttachmentSelectionDecorationPlugin());
			// The attachments hotkey can't insert an upload node from the keymap (no document/collection
			// context there), so it emits an intent the live editor turns into the same file tile the
			// `+` menu inserts — see handleEditorHotkeyIntent. Preview instances don't edit, so skip.
			if (!this.contentOnly)
			{
				this.editor.on('note:hotkey', this.handleEditorHotkeyIntent);
			}
			// [version-diff] The preview instance bakes the diff into its body here; the live instance
			// (no base markdown) just renders the plain content. Nothing to do for the live editor.
			if (this.contentOnly)
			{
				this.renderPreviewDoc();
			}
		},
		// ProseMirror rebuilds the root attributes from these props on every setProps, so the
		// spellcheck flag lives here and follows the mode. View mode needs an explicit 'false':
		// dropping the attribute falls back to the browser default and leaves the marks drawn.
		// setOptions() swaps this object as a whole, so the clipboard handlers are rebuilt with it —
		// leaving them out would strip the plain-text serializer on the first mode switch.
		resolveEditorProps(): Object
		{
			const { observeCopy, clipboardTextSerializer } = this.clipboardHandlers;

			return {
				clipboardTextSerializer,
				attributes: {
					class: 'note-editor-prose',
					'data-testid': 'note-editor-prose',
					autocomplete: 'off',
					autocorrect: 'off',
					autocapitalize: 'off',
					spellcheck: this.effectiveEditable ? 'true' : 'false',
					'aria-label': Loc.getMessage('NOTE_EDITOR_PROSE_AREA') || '',
				},
				handleDOMEvents: {
					copy: observeCopy,
					cut: observeCopy,
					click: (_view, event) => this.handleEditorAnchorClick(event),
					keydown: (_view, event) => this.handleEditorAnchorKeydown(event),
				},
			};
		},
		resolveClipboardTextContext(): PlainTextContext
		{
			const documentId = Number(this.documentId);
			const editor = this.editor;
			const messages: ClipboardMessages = {
				NOTE_EDITOR_CLIPBOARD_MENTION_UNAVAILABLE: Loc.getMessage('NOTE_EDITOR_CLIPBOARD_MENTION_UNAVAILABLE'),
				NOTE_EDITOR_CLIPBOARD_ATTACHMENT_IMAGE: Loc.getMessage('NOTE_EDITOR_CLIPBOARD_ATTACHMENT_IMAGE'),
				NOTE_EDITOR_CLIPBOARD_ATTACHMENT_IMAGE_NAMED: Loc.getMessage('NOTE_EDITOR_CLIPBOARD_ATTACHMENT_IMAGE_NAMED'),
				NOTE_EDITOR_CLIPBOARD_ATTACHMENT_VIDEO: Loc.getMessage('NOTE_EDITOR_CLIPBOARD_ATTACHMENT_VIDEO'),
				NOTE_EDITOR_CLIPBOARD_ATTACHMENT_VIDEO_NAMED: Loc.getMessage('NOTE_EDITOR_CLIPBOARD_ATTACHMENT_VIDEO_NAMED'),
				NOTE_EDITOR_CLIPBOARD_ATTACHMENT_FILE: Loc.getMessage('NOTE_EDITOR_CLIPBOARD_ATTACHMENT_FILE'),
				NOTE_EDITOR_CLIPBOARD_ATTACHMENT_FILE_NAMED: Loc.getMessage('NOTE_EDITOR_CLIPBOARD_ATTACHMENT_FILE_NAMED'),
				NOTE_EDITOR_CLIPBOARD_ATTACHMENT_DELETED: Loc.getMessage('NOTE_EDITOR_CLIPBOARD_ATTACHMENT_DELETED'),
				NOTE_EDITOR_CLIPBOARD_ATTACHMENT_UNAVAILABLE: Loc.getMessage('NOTE_EDITOR_CLIPBOARD_ATTACHMENT_UNAVAILABLE'),
				NOTE_EDITOR_CLIPBOARD_VIDEO_EMBED: Loc.getMessage('NOTE_EDITOR_CLIPBOARD_VIDEO_EMBED'),
				NOTE_EDITOR_CLIPBOARD_CALLOUT: Loc.getMessage('NOTE_EDITOR_CLIPBOARD_CALLOUT'),
				NOTE_EDITOR_CLIPBOARD_CALLOUT_INFO: Loc.getMessage('NOTE_EDITOR_CLIPBOARD_CALLOUT_INFO'),
				NOTE_EDITOR_CLIPBOARD_CALLOUT_SUCCESS: Loc.getMessage('NOTE_EDITOR_CLIPBOARD_CALLOUT_SUCCESS'),
				NOTE_EDITOR_CLIPBOARD_CALLOUT_WARNING: Loc.getMessage('NOTE_EDITOR_CLIPBOARD_CALLOUT_WARNING'),
				NOTE_EDITOR_CLIPBOARD_CALLOUT_TIP: Loc.getMessage('NOTE_EDITOR_CLIPBOARD_CALLOUT_TIP'),
			};

			return {
				portalOrigin: window.location.origin,
				documentUrl: buildInternalDocumentUrl(documentId, { absolute: true }) || null,
				messages,
				getMention: (entityType, entityId) => {
					try
					{
						const entry = editor?.storage.noteMentionResolver?.get(`${entityType}:${entityId}`);

						return entry ? { label: entry.label, available: entry.available } : null;
					}
					catch
					{
						return null;
					}
				},
				getDiskAttachment: (objectId) => {
					try
					{
						const entry = DiskAttachmentStore.get(documentId, objectId);

						return entry ? { name: entry.name, unavailable: entry.unavailable, deleted: entry.deleted } : null;
					}
					catch
					{
						return null;
					}
				},
			};
		},
		resolveInitialContent(): Object
		{
			return this.modelValue ?? this.content ?? DEFAULT_CONTENT;
		},
		resolveUploadService(): Object
		{
			const uploadAdapter = this.uploadAdapter ?? FileUploadService;

			return createScopedUploadService(uploadAdapter, this.collectionId, this.documentId);
		},
		serializeContent(value: Object | string): string
		{
			if (Type.isString(value))
			{
				return value;
			}

			return JSON.stringify(value);
		},
		syncIncomingContent(nextValue: mixed): void
		{
			if (this.provider)
			{
				return;
			}

			if (!this.editor || nextValue === null || nextValue === undefined)
			{
				return;
			}

			// [version-diff] The preview instance owns its body via renderPreviewDoc, which bakes the
			// diff and dedups by (version + base) signature — bypass the plain-content sync entirely.
			if (this.contentOnly)
			{
				this.renderPreviewDoc();

				return;
			}

			const incomingSerialized = this.serializeContent(nextValue);
			if (this.internalUpdateDepth > 0 && incomingSerialized === this.lastEmittedModelValue)
			{
				return;
			}

			const currentValue = this.editor.getJSON();
			const currentSerialized = this.serializeContent(currentValue);
			if (currentSerialized === incomingSerialized)
			{
				return;
			}

			if (Type.isString(nextValue))
			{
				const { doc } = safeParseMarkdown(this.editor, nextValue);
				this.editor.commands.setContent(doc, false);
			}
			else
			{
				this.editor.commands.setContent(nextValue, false);
			}
			this.editorTick += 1;
		},
		// The shell announces its bridge after the first frame, and the choice of a file comes back as a
		// notification of its own, seconds after it was asked for. Both live here, for as long as this
		// editor does: a subscription that stood only while a request was standing would drop a
		// notification that came late, and with it the file the reader had already chosen.
		subscribeToNativeShell(): void
		{
			if (this.contentOnly)
			{
				return;
			}

			NativeFileService.start();
			this.unsubscribeBridge = NoteMobileBridgeContext.subscribe((event: Object) => {
				this.nativeShell = event?.data?.declared === true;
			});
			// The tile may well be unmounted before the file it stands for arrives, so what an upload
			// says is heard by the editor and written into the document, not into the tile.
			this.unsubscribeNativeUploads = [
				NoteMobileBridge.subscribe(NoteBridgeEvent.FILE_UPLOAD_PROGRESS, this.handleNativeUploadProgress),
				NoteMobileBridge.subscribe(NoteBridgeEvent.FILE_UPLOAD_DONE, this.handleNativeUploadDone),
				NoteMobileBridge.subscribe(NoteBridgeEvent.FILE_UPLOAD_FAILED, this.handleNativeUploadFailed),
			];
		},
		unsubscribeFromNativeShell(): void
		{
			if (this.contentOnly)
			{
				return;
			}

			this.cancelPendingNativeUploads();
			this.unsubscribeNativeUploads.forEach((unsubscribe: Function) => unsubscribe());
			this.unsubscribeNativeUploads = [];
			this.unsubscribeBridge?.();
			this.unsubscribeBridge = null;
			NativeFileService.stop();
		},
		// The reader who left the editing before the file arrived loses the upload, and loses it on
		// purpose: the queue lives in the shell, and a file that lands after the tile is gone would
		// attach itself to the document with nothing in the text to show for it.
		cancelPendingNativeUploads(): void
		{
			collectNativeUploadIds(this.editor).forEach((uploadId: string) => {
				NoteMobileBridge.send(NoteBridgeEvent.FILE_UPLOAD_CANCEL, { uploadId });
			});
		},
		handleNativeUploadProgress(data: Object): void
		{
			const progress = Number(data?.progress);
			updateNativeUploadTile(this.editor, data?.uploadId, {
				status: 'uploading',
				errorMessage: '',
				progress: Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0,
			});
		},
		handleNativeUploadDone(data: Object): void
		{
			if (!Type.isPlainObject(data?.file))
			{
				return;
			}

			replaceNativeUploadTile(this.editor, data.uploadId, data.file);
		},
		handleNativeUploadFailed(data: Object): void
		{
			updateNativeUploadTile(this.editor, data?.uploadId, {
				status: 'error',
				errorMessage: Type.isStringFilled(data?.message)
					? data.message
					: Loc.getMessage('NOTE_EDITOR_UPLOAD_NODE_ERROR_UPLOAD'),
			});
		},
		/**
		 * The one entry point of a file inside the shell, which every way of attaching one leads to.
		 * Answers whether it took the click: outside the shell it takes nothing and the caller carries
		 * on exactly as it did before.
		 */
		requestNativeFilePick({ multiple = true, onPicked = null }: {
			multiple?: boolean,
			onPicked?: ((items: Array<Object>) => void) | null,
		} = {}): boolean
		{
			if (!NativeFileService.isDeclared())
			{
				return false;
			}

			return NativeFileService.requestPick({
				documentId: this.documentId,
				collectionId: this.collectionId,
				multiple,
				onPicked: onPicked ?? ((items: Array<Object>) => {
					void this.insertNativeFiles(items);
				}),
			});
		},
		// Both halves of one choice: a file of Disk is a block already, a file of the device is a tile
		// waiting for one. The tiles go in first and without waiting — attaching on Disk is a request
		// to the server, and the reader is shown what was chosen before it answers.
		async insertNativeFiles(items: Array<Object>): Promise<void>
		{
			insertNativeUploadAssetNodes(this.editor, readDeviceFiles(items), {
				documentId: this.documentId,
				collectionId: this.collectionId,
			});

			const objectIds = readDiskObjectIds(items);
			if (objectIds.length === 0)
			{
				return;
			}

			let attached = [];
			try
			{
				attached = await DiskPickerService.attach(this.documentId, objectIds);
			}
			catch (error)
			{
				showErrorToast(resolveDiskPickerErrorMessage(error, Loc.getMessage('NOTE_EDITOR_DISK_PICKER_ERROR')));

				return;
			}

			// The reader may have left the document while the server was answering.
			if (!this.editor?.isEditable)
			{
				return;
			}

			insertDiskAssetNodes(this.editor, attached);
		},
		handleInsertFileStub(): void
		{
			if (!this.editor?.isEditable || this.requestNativeFilePick())
			{
				return;
			}

			this.insertUploadFileNode();
		},
		// The Disk source has a button of its own next to the file one, so the click goes straight to the
		// picker: nothing to choose between beforehand. Inside the shell that button is not drawn at all,
		// and a call reaching here anyway leads to the one entry point like every other.
		handlePickDiskFile(): void
		{
			if (!this.editor?.isEditable || this.requestNativeFilePick())
			{
				return;
			}

			void this.pickFileFromDisk();
		},
		// Unlike the hotkey toggle (hotkeys-bindings.js), the menu item always opens the calendar:
		// the author came by mouse to pick a value, not just to drop today's date. `insertDate`
		// (note-date-node.js) leaves a NodeSelection on the new node, which the picker owner reads.
		handleInsertDate(): void
		{
			if (!this.editor?.isEditable)
			{
				return;
			}

			this.editor.chain().focus().insertDate().run();
			this.editor.commands.openDatePicker();
		},
		insertUploadFileNode(): void
		{
			insertUploadAssetNode(this.editor, 'file', {
				documentId: this.documentId,
				collectionId: this.collectionId,
			});
		},
		async pickFileFromDisk(): Promise<void>
		{
			if (!this.editor?.isEditable)
			{
				return;
			}

			// Errors of the picker are shown by the picker, and cancelling is not an error at all. What
			// reaches this catch is the failure to even get that far, and the document stays untouched.
			let pickedFiles = [];
			try
			{
				pickedFiles = await DiskPickerService.pick(this.documentId);
			}
			catch (error)
			{
				const fallback = Loc.getMessage('NOTE_EDITOR_DISK_PICKER_ERROR');
				showErrorToast(resolveDiskPickerErrorMessage(error, fallback));

				return;
			}

			insertDiskAssetNodes(this.editor, pickedFiles);
		},
		// Hotkeys whose target is host UI rather than an editor command (see hotkeys-bindings.js).
		// `insertFileNode` drops a file tile at the caret and selects it, so a click
		// browses-and-uploads while an arrow key / click-away just moves on; `pickDiskFile` opens
		// the Disk picker, exactly as its toolbar button does.
		handleEditorHotkeyIntent(payload: Object): void
		{
			if (!this.editor?.isEditable)
			{
				return;
			}

			if (payload?.action === 'pickDiskFile')
			{
				// Inside the shell the picker of the app takes the place of the popup of Disk, exactly as
				// the toolbar button does — the combo must not be the one door that leads nowhere.
				if (this.requestNativeFilePick())
				{
					return;
				}

				// The combo is not even bound where the feature is off (see buildHotkeyShortcuts), so this
				// is the second line of the same defence: the intent bus is open to any caller.
				if (this.showDiskSourceButton)
				{
					void this.pickFileFromDisk();
				}

				return;
			}

			// The table menu has no button of its own any more, and its right click is out of reach
			// from the keyboard on macOS and in Safari: this combo is the keyboard way in.
			if (payload?.action === 'openTableMenu')
			{
				this.$refs.tableContextMenu?.openFromHotkey();

				return;
			}

			if (payload?.action !== 'insertFileNode')
			{
				return;
			}

			if (this.requestNativeFilePick())
			{
				return;
			}

			insertUploadAssetNode(this.editor, 'file', {
				documentId: this.documentId,
				collectionId: this.collectionId,
				select: true,
			});
		},
		handleInsertImageStub(): void
		{
			if (!this.editor?.isEditable || this.requestNativeFilePick())
			{
				return;
			}

			insertUploadAssetNode(this.editor, 'image', {
				documentId: this.documentId,
				collectionId: this.collectionId,
			});
		},
		handleInsertVideoStub(): void
		{
			if (!this.editor?.isEditable || this.requestNativeFilePick())
			{
				return;
			}

			insertUploadAssetNode(this.editor, 'video', {
				documentId: this.documentId,
				collectionId: this.collectionId,
			});
		},
		handleInsertVideoLinkStub(): void
		{
			// With the flag off VideoEmbedForm is not registered and the command does not exist.
			if (!this.videoEmbedLinkEnabled || !this.editor?.isEditable)
			{
				return;
			}

			// No focus() in the chain: the card takes the focus itself, and the editor claiming it
			// back on the next frame would take it out of the field the author is about to type in.
			this.editor.commands.insertVideoEmbedForm();
		},
		/**
		 * Opens the AI dialog and resolves once it is on screen, so a caller can show a loader while it
		 * opens.
		 *
		 * The single adapter of the application lives here: the toolbar button and the button next to a
		 * selection are two ways into one dialog, and this component is the only ancestor they share.
		 *
		 * The dialog sits next to the fragment the request is about: the one the press measured
		 * (`anchorArea`, page coordinates), or, for a press made from the toolbar, the place the result
		 * will land. Only when there is neither, or when neither is on screen by the time the dialog is
		 * shown, does it fall back to the element that was pressed.
		 */
		async openAiCopilot(bindElement: HTMLElement | null = null, anchorArea: Object | null = null): Promise<void>
		{
			// The verdict is the server's, and this is the one place that acts on it.
			if (!this.aiEditorEnabled)
			{
				return;
			}

			// Claimed before the extension is fetched: the place a result belongs to is where the user
			// stood when they asked, not where the caret happens to be once the dialog is up.
			this.claimAiResultPlace();
			this.aiSurfaceOpen = true;
			this.aiSurfaceShown = false;

			try
			{
				const copilot = await this.loadAiCopilot();

				// Torn down while the extension loaded - here or in the press whose cached load this one
				// joined. Either way there is no editor left for a dialog to belong to.
				if (!copilot || this.aiTornDown)
				{
					return;
				}

				await copilot.open({
					bindElement,
					resolveBindRect: () => this.resolveAiBindRect(anchorArea),
				});
				// Only if the attempt is still standing: an open that produced no dialog has already
				// reported its own close, and this line must not undo that.
				this.aiSurfaceShown = this.aiSurfaceOpen;
			}
			catch (error)
			{
				// Every user facing message about AI belongs to the shell, so a failed load leaves the
				// editor exactly as it was - the place claimed for a dialog that never opened and the
				// card bound to it included. Both are let go the same way a closed dialog lets them go.
				this.releaseAiResultClaim();
				this.handleAiSurfaceClose();
				console.error('note.editor: failed to load the AI extension', error);
			}
		},
		/**
		 * The adapter of this application, created on the first press. The promise is cached and the
		 * cache is dropped on failure: a one-off load error must not disable the feature for the rest
		 * of the session.
		 */
		loadAiCopilot(): Promise<Object>
		{
			if (this.aiCopilotLoad)
			{
				return this.aiCopilotLoad;
			}

			this.aiCopilotLoad = Promise.all([
				Runtime.loadExtension('note.ai-copilot'),
				// The shell is by far the biggest step of the chain and depends on nothing the first
				// step brings back - its name is known at the press. Started here it loads alongside
				// instead of a full round trip later; the loader deduplicates, so the request the
				// adapter makes for it finds it ready.
				Runtime.loadExtension('ai.copilot'),
			])
				.then(([{ CopilotAdapter, CopilotAdapterMode }]) => {
					// An adapter built now would outlive the component: beforeUnmount has already run, and
					// the shell holds the ports and onClose below for the rest of the session. So none is
					// built, and the caller is told there is nothing to open.
					if (this.aiTornDown)
					{
						return null;
					}

					this.aiCopilot = new CopilotAdapter({
						category: this.aiEditorCategory,
						mode: CopilotAdapterMode.EDIT,
						withImage: this.aiEditorImageEnabled,
						onClose: () => this.handleAiSurfaceClose(),
						// PORT-01: the document is reached only through this port, and it is read when the
						// dialog opens - the adapter outlives any single selection.
						ports: {
							collectContext: () => collectAiContext(this.editor),
							// PORT-01 again: the adapter outlives any single dialog, so the port asks the
							// claim of the dialog that is open now, not the one it was built with.
							applyText: (text: string, mode: string) => this.aiResultClaim?.applyText(text, mode),
							// The adapter chains onto what it gets back, so a dialog whose claim is already
							// gone is answered with a promise rather than with nothing.
							saveImage: (url: string, mode: string) => (
								this.aiResultClaim?.saveImage(url, mode) ?? Promise.resolve()
							),
						},
					});

					return this.aiCopilot;
				})
				.catch((error: Error) => {
					this.aiCopilotLoad = null;

					throw error;
				})
			;

			return this.aiCopilotLoad;
		},
		/**
		 * The trigger exists while the verdict allows AI, in both modes of the document: [P4.T1] gives
		 * a document the user may only read the same entry point, and only the handler differs.
		 *
		 * The mode is read at the press, not at creation: the right to edit can be revoked while the
		 * document is open, and a handler frozen at creation would then open the wrong thing.
		 */
		syncAiSelectionTrigger(): void
		{
			if (!this.aiEditorEnabled)
			{
				this.aiSelectionTrigger?.stop();
				this.aiSelectionTrigger = null;

				return;
			}

			// The same mode that picks the handler decides what the button says it opens.
			const popupType = this.effectiveEditable ? AI_POPUP_TYPE.dialog : AI_POPUP_TYPE.menu;
			if (this.aiSelectionTrigger)
			{
				this.aiSelectionTrigger.setPopupType(popupType);

				return;
			}

			this.aiSelectionTrigger = new AiSelectionTrigger({
				getRoot: () => this.editor?.view?.dom ?? null,
				label: this.aiName,
				popupType,
				onInvoke: ({ bindElement, anchorArea }) => (
					this.effectiveEditable
						? this.openAiCopilot(bindElement, anchorArea)
						: this.openAiReadonlyMenu(bindElement, anchorArea)
				),
			});
			this.aiSelectionTrigger.start();
		},
		/**
		 * Opens the menu of ready commands over the selection in a document the user may only read.
		 *
		 * Nothing here claims a place in the document and nothing writes to it: the answer stays in the
		 * menu. That is not a rule this method keeps - the adapter it builds is given no port that
		 * could write (see readonly-menu-adapter.ts).
		 *
		 * Bound the same way the dialog is: to the fragment when it could be measured and is on screen
		 * when the menu is shown, to the pressed element otherwise.
		 */
		async openAiReadonlyMenu(bindElement: HTMLElement | null = null, anchorArea: Object | null = null): Promise<void>
		{
			// The verdict is the server's, and it is the same one both modes act on.
			if (!this.aiEditorEnabled)
			{
				return;
			}

			try
			{
				const menu = await this.loadAiReadonlyMenu();

				// Same teardown check the editing mode makes: a menu over a destroyed document reads the
				// document through a port that no longer has one.
				if (!menu || this.aiTornDown)
				{
					return;
				}

				await menu.open({
					bindElement,
					resolveBindRect: () => this.resolveAiBindRect(anchorArea),
				});
			}
			catch (error)
			{
				// Every user facing message about AI belongs to the shell, so a failed load leaves the
				// document exactly as it was - the card bound to a menu that never appeared included.
				// Only the card: this mode claims no place in the document, having nothing to write.
				this.aiSelectionTrigger?.release();
				console.error('note.editor: failed to load the AI extension', error);
			}
		},
		/**
		 * The view-mode adapter of this application, created on the first press and cached the same way
		 * the editing one is; the cache is dropped on failure so a one-off load error does not disable
		 * the feature for the rest of the session.
		 */
		loadAiReadonlyMenu(): Promise<Object>
		{
			if (this.aiReadonlyMenuLoad)
			{
				return this.aiReadonlyMenuLoad;
			}

			this.aiReadonlyMenuLoad = Promise.all([
				Runtime.loadExtension('note.ai-copilot'),
				// Same chain, same shell: the menu of ready commands comes from ai.copilot too.
				Runtime.loadExtension('ai.copilot'),
			])
				.then(([{ CopilotReadonlyMenuAdapter }]) => {
					// Same reason as the editing adapter: nothing is built for a component that is gone.
					if (this.aiTornDown)
					{
						return null;
					}

					this.aiReadonlyMenu = new CopilotReadonlyMenuAdapter({
						// DTO-01 again, and its other category: the prompts of the view mode are not the
						// prompts of the editing one.
						category: this.aiEditorReadonlyCategory,
						// PORT-01: reading only. No applyText, no saveImage - a document the user may not
						// edit must have no way of being changed from here.
						ports: {
							collectContext: () => collectAiContext(this.editor),
						},
					});

					return this.aiReadonlyMenu;
				})
				.catch((error: Error) => {
					this.aiReadonlyMenuLoad = null;

					throw error;
				})
			;

			return this.aiReadonlyMenuLoad;
		},
		/**
		 * There is no dialog any more - it closed, or the open it was asked for never produced one.
		 * Every way an attempt at the dialog can end passes through here, so nothing is ever left held
		 * open for a surface that is not there: the button next to a selection was kept on screen as
		 * its anchor and is let go either way.
		 *
		 * Focus is the one thing the two ways part over. A dialog that was on screen took focus and
		 * left it on the page body, so it owes it back. A dialog that never appeared took nothing: the
		 * user is still standing where they pressed, and moving them from there would cost them their
		 * place for no reason at all.
		 */
		handleAiSurfaceClose(): void
		{
			if (!this.aiSurfaceOpen)
			{
				return;
			}

			const wasShown = this.aiSurfaceShown;

			this.forgetAiSurface();

			if (wasShown)
			{
				this.returnAiFocusToDocument();
			}
		},
		// The dialog is taken off the screen by the change of context, not left by the user: the surface
		// stops counting as open before the shell is asked to hide, so the close reported back returns no
		// focus to a document nobody asked to be put in.
		dismissAiSurface(): void
		{
			if (!this.aiSurfaceOpen)
			{
				return;
			}

			this.forgetAiSurface();
			this.aiCopilot?.close();
		},
		forgetAiSurface(): void
		{
			this.aiSurfaceOpen = false;
			this.aiSurfaceShown = false;
			this.aiSelectionTrigger?.release();
		},
		/**
		 * Focus goes back to the document, not to the button that opened the surface. Neither entry
		 * point can take it: the toolbar button refuses focus on purpose (handleToolbarMouseDown keeps
		 * the selection alive), and the button next to a selection is a floating card that may be gone
		 * by the time an answer arrives. The document is the one target both share, and it is where the
		 * answer landed.
		 */
		returnAiFocusToDocument(): void
		{
			if (this.effectiveEditable)
			{
				// The editor keeps its own selection while it is not focused and restores it here, so the
				// caret comes back to the fragment the request was about.
				this.editor?.commands?.focus();

				return;
			}

			// A document the user may only read is not focusable itself, so the entry point next to the
			// selection is the nearest thing focus can honestly land on.
			this.aiSelectionTrigger?.focusButton();
		},
		// One dialog, one claim: opening again replaces the previous one rather than leaving it
		// listening to the document.
		claimAiResultPlace(): void
		{
			this.releaseAiResultClaim();
			this.aiResultClaim = new AiResultClaim({
				getEditor: () => this.editor,
				getDocumentId: () => this.documentId,
				getCollectionId: () => this.collectionId,
				onNotify: (reason: string) => this.notifyAiResult(reason),
			});
		},
		/**
		 * Where a surface stands, answered at the moment it is shown and not at the press: the AI
		 * extension is loaded in between, and the page is scrolled and the document edited while it
		 * loads.
		 *
		 * The press hands over the band it measured around the fragment it was made about. A press from
		 * the toolbar points at no fragment of its own - it speaks for the whole document - so the place
		 * the result will land stands in for one, and the claim that holds that place follows the
		 * document. Either band is answered only by the part of it that is on screen now; when none of
		 * it is, the caller keeps the element that was pressed.
		 */
		resolveAiBindRect(anchorArea: Object | null = null): Object | null
		{
			const area = anchorArea ?? resolveAiAnchorArea(this.editor, this.aiResultClaim?.getAnchorPos() ?? null);

			return fitAiBindRect(area);
		},
		releaseAiResultClaim(): void
		{
			this.aiResultClaim?.release();
			this.aiResultClaim = null;
		},
		// What became of a result the user cannot see from the document alone: the same toast the
		// import of a markdown file uses for the same kind of news.
		notifyAiResult(reason: string): void
		{
			const phrase = AI_RESULT_NOTICE_PHRASE[reason];
			if (!phrase)
			{
				return;
			}

			// A locale that has not received the phrase yet answers with nothing, and a balloon with no
			// words in it announced as silence is not this news arriving — it is this news lost twice.
			const message = Loc.getMessage(phrase);
			if (!Type.isStringFilled(message))
			{
				return;
			}

			BX.UI.Notification.Center.notify({
				content: message,
				position: 'top-right',
			});
			// The balloon of ui.notification is a plain div with no live region of its own, so the
			// same words are announced as well - otherwise this news never reaches a screen reader.
			LiveAnnouncer.announce(message);
		},
	},
	// language=Vue
	template: `
		<div ref="root" class="note-editor-root" data-testid="note-editor-root" :style="{ '--note-editor-toolbar-sticky-top': toolbarTop + 'px' }">
			<div ref="toolbarAnchor"></div>
			<EditorToolbarComponent
				v-if="toolbarInDom && !isPreviewMode"
				ref="toolbar"
				:class="{ 'is-visible': toolbarShown }"
				:editor="editor"
				:heading-level="headingLevel"
				:editor-tick="editorTick"
				:can-undo="canUndo"
				:can-redo="canRedo"
				:max-image-size="${MAX_IMAGE_SIZE}"
				:fixed="toolbarFixed"
				:fixed-top="toolbarTop"
				:fixed-left="toolbarLeft"
				:fixed-max-width="toolbarMaxWidth"
				:disk-attachments-enabled="showDiskSourceButton"
				:native-file-entry="nativeFileEntry"
				:video-embed-link-enabled="videoEmbedLinkEnabled"
				:ai-editor-enabled="aiEditorEnabled"
				:ai-editor-name="aiName"
				:on-open-ai="openAiCopilot"
				@insertFileStub="handleInsertFileStub"
				@insertImageStub="handleInsertImageStub"
				@insertVideoStub="handleInsertVideoStub"
				@insertVideoLinkStub="handleInsertVideoLinkStub"
				@pickDiskFile="handlePickDiskFile"
				@insertDate="handleInsertDate"
			/>
			<div
				v-if="toolbarInDom && toolbarFixed && !isPreviewMode"
				ref="toolbarPlaceholder"
				class="note-editor-toolbar-placeholder"
				:class="{ 'is-visible': toolbarShown }"
			></div>
			<div v-if="!contentOnly && (displayTitle || effectiveEditable)" class="note-editor-title-block">
				<!-- The state of the document, told the same way the archive and the bin tell it in
						 their lists and on the segments of the path. -->
				<span v-if="effectiveTitleIcon" class="note-editor-title-icon" aria-hidden="true">
					<!-- 34px is the box; the glyph inside it is drawn with fields and takes about
							 three quarters of that, so its visible height matches the cap height of the
							 title (26px at 36px of type). The mock-up holds the same proportion at its own
							 size of the heading: the glyph is a part of the title, not a mark beside it. -->
					<BIcon :name="effectiveTitleIcon" :size="34" />
				</span>
				<h1
					ref="titleEl"
					class="note-editor-title"
					data-testid="note-editor-title"
					:contenteditable="effectiveEditable"
					:spellcheck="effectiveEditable"
					@focus="onTitleFocus"
					@blur="onTitleBlur"
					@keydown="onTitleKeydown"
					@paste="onTitlePaste"
				>{{ displayTitle }}</h1>
			</div>
			<ActivityLineComponent
				v-if="!contentOnly && showActivityLine"
				:document-id="Number(documentId)"
				:collection-id="Number(collectionId) || 0"
				:provider="provider"
				:can-edit="effectiveEditable"
				:messages="historyMessages"
				:last-change="lastChange"
				:created-at="createdAt"
				:updated-at="updatedAt"
				:notifications-enabled="notificationsEnabled"
				:preview-info="isPreviewMode ? previewMeta : null"
				:initial-views="initialViews"
				:initial-backlinks="initialBacklinks"
				:is-public-mode="isPublicMode"
				:initial-subscription="initialSubscription"
				:initial-favorite="initialFavorite"
				:document-title="displayTitle"
				:current-user="normalizedCurrentUser"
				:open-user-profile="openUserProfile"
				@open-history="handleOpenHistory"
				@open-internal-link="$emit('open-internal-link', $event)"
			/>
			<div v-if="isPreviewMode" class="note-editor-content-wrapper note-editor-content-wrapper--preview" :class="{ 'note-editor-content-wrapper--diff': previewDiffHighlight }" role="region" :aria-label="historyMessages.historyPreviewLabel">
				<div v-if="previewLoading" class="note-editor-document-loading" role="status" :aria-label="historyMessages.historyPreviewLabel">
					<Loader :label="historyMessages.historyPreviewLabel" />
				</div>
				<div v-else-if="previewError" class="note-editor-preview-error">{{ historyMessages.historyPreviewLoadError }}</div>
				<NoteDocumentEditor
					v-else
					key="version-preview"
					:document-id="documentId"
					:content="previewMarkdown"
					:read-only="true"
					:editable="false"
					:show-toolbar="false"
					:content-only="true"
					:diff-highlight="previewDiffHighlight"
					:diff-base-markdown="previewDiffBaseMarkdown"
					:initial-files="previewFiles"
				/>
			</div>
			<div v-show="!isPreviewMode" ref="contentWrapper" class="note-editor-content-wrapper">
				<div ref="content" class="note-editor-content"></div>
			</div>
			<TableContextMenuComponent ref="tableContextMenu" :editor="editor" :editor-tick="editorTick" />
			<TableAlignmentControls
				v-if="!isPreviewMode"
				:editor="editor"
				:editor-tick="editorTick"
				:layout-stable="toolbarLayoutStable"
			/>
			<LinkFloatingPopupComponent v-if="effectiveEditable" :editor="editor" :editor-tick="editorTick" />
		</div>
	`,
};

// [#11 rework] Self-registration for the nested read-only preview instance (see `contentOnly`
// prop + template above) — added after the object literal so the reference exists by the time
// Vue resolves `<NoteDocumentEditor>` at render time (component resolution is lazy).
DocumentEditorComponent.components.NoteDocumentEditor = DocumentEditorComponent;
