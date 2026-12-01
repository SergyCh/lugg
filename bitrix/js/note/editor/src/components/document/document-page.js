import { createDocumentFeature } from '../../feature/create-document-feature';
import { createDocumentState } from '../../feature/create-document-state';
import { DocumentActionMenuService } from '../../services/document-action-menu-service';
import { DownloadService } from '../../application/download-service';
import { DocumentHeaderComponent } from './document-header';
import { DocumentContentComponent } from './document-content';
import { DocumentChildrenComponent } from './document-children';
import { VersionTimelineComponent, createHistoryMessages, HistoryApi, isRestoreDirtyWindowError } from 'note.ui.document-history';
import { HotkeysPanelComponent } from 'note.ui.hotkeys';
import { Browser, Loc, Type } from 'main.core';
import { BaseEvent, EventEmitter } from 'main.core.events';
import { NoteEvent, NoteRailOwner } from 'note.sidebar';
import { BIcon, Outline } from 'ui.icon-set.api.vue';
import 'ui.icon-set.outline';
import 'ui.notification';
import { markRaw } from 'ui.vue3';
import { NoteAnalytics } from 'note.analytics';
import { notify, notifyError } from 'note.ui.notify';
import { copyTextToClipboard } from '../../utils/clipboard';
import { openLinkNative } from '../../utils/open-link';
import { CollaborationStatus } from '../../collaboration/collaboration-status';
import { showErrorToast } from '../../utils/show-error-toast';
import { ImportMdErrorCode } from '../../feature/import/import-md-service';
import { FileUploadService } from '../../services/file-upload-service';
import { NativeFileService } from '../../services/native-file-service';
import { buildInternalDocumentUrl } from '../../utils/internal-link';
import { TeleportTargetMixin } from '../../utils/teleport-target';

const HISTORY_PANEL_LAYER = 'document-history';

export const NoteDocumentPageComponent = {
	name: 'NoteDocumentPage',
	mixins: [TeleportTargetMixin],
	components: {
		DocumentHeaderComponent,
		DocumentContentComponent,
		DocumentChildrenComponent,
		VersionTimelineComponent,
		HotkeysPanelComponent,
		BIcon,
	},
	props: {
		documentId: {
			type: Number,
			required: true,
		},
		routeDocumentContext: {
			type: Object,
			required: true,
		},
		children: {
			type: Array,
			default: () => [],
		},
		childrenLoading: {
			type: Boolean,
			default: false,
		},
		childrenHasMore: {
			type: Boolean,
			default: false,
		},
		// Reads the level of the open document. Called when its block is opened for the first time:
		// the page itself does not ask for a list that comes up collapsed.
		loadChildren: {
			type: Function,
			default: () => {},
		},
		loadMoreChildren: {
			type: Function,
			default: () => {},
		},
		documentActions: {
			type: Object,
			default: () => ({}),
		},
	},
	// One inject block per component: a second one silently replaces the first (plain object
	// literal semantics).
	inject: {
		sidebarState: {
			from: 'noteSidebarState',
			default: () => ({}),
		},
		// Personal "documents at full width" preference (provided by note.app): `{ state, toggle }`.
		// Absent when the page renders outside the app shell - the menu item is then dropped.
		documentWidthActions: {
			from: 'noteDocumentWidthActions',
			default: null,
		},
		// Gates the Disk source of the editor's file button. Injected here, in note.app's own app, and
		// handed to the editor as a prop below: the editor lives in a separate app where this provide
		// does not reach.
		diskAttachmentsEnabled: { default: false },
		// Gates the three ways to turn a video link into a player: the toolbar item, the paste of a
		// bare link and the source panel of a standing player. Reaches the editor the same way as the
		// flag above — injected here, handed over as a prop.
		videoEmbedLinkEnabled: { default: false },
		// ALG-02, provided by note.app: the registry of layers a back press of the native shell takes
		// off instead of stepping through the history. Null outside that app.
		navigationState: { from: 'noteNavigationState', default: null },
		// DTO-01: the server's verdict on AI in the editor, plus the region-aware product name and the
		// prompt categories. Handed to the editor app as props the same way diskAttachmentsEnabled is.
		aiEditorEnabled: { default: false },
		aiEditorImageEnabled: { default: false },
		aiEditorName: { default: '' },
		aiEditorCategory: { default: '' },
		aiEditorReadonlyCategory: { default: '' },
		// Hidden in the public circuit: the copy-link item of the mobile more-menu, the phone counterpart of the
		// header button hidden by DocumentHeaderComponent.
		isPublicMode: { default: false },
		// The base of the addresses of the circuit; handed to the editor as a prop below for
		// the same reason as the flag - note.app's provide() stops at the editor's own app.
		noteRouterBase: { default: '/note/' },
	},
	data()
	{
		return {
			state: createDocumentState(),
			feature: null,
			actionMenuService: null,
			// AC-015: the "More" trigger in the header tells assistive technology whether its menu
			// is open; the menu itself lives here, so the flag does too.
			moreMenuOpen: false,
			Outline,
			// History sidebar open/closed - purely local UI state, not persisted.
			historyOpen: false,
			// Hotkeys help panel open/closed. Mutually exclusive with the history sidebar — both are
			// the single right-hand rail (see openHotkeys / openHistory). Purely local UI state.
			hotkeysOpen: false,
			// Last seen occupant of the right rail, including our own announcements. Two
			// jobs: deciding whether an `owner: null` of ours would clobber someone else's claim, and
			// driving the shift of the floating hotkeys button.
			railOwner: null,
			// [#11 rework] Which version (if any) the main editor currently shows a read-only
			// preview of — 0 means "no preview". Drives VersionTimelineComponent's active-tile
			// highlight, DocumentHeaderComponent's Edit→Restore morph, and the actual preview
			// content pushed across the EditorMount boundary (see handleVersionPreview below).
			previewVersionId: 0,
			previewRestoring: false,
			// [version-diff] Timeline "highlight changes" toggle — when on, an opened version
			// preview overlays its diff against the PREVIOUS version N-1 (see handleVersionPreview /
			// handleToggleDiff). A UI preference, persisted across version switches, not per-open.
			highlightChanges: false,
			// Markdown of the previous version (N-1), delivered by getVersion alongside the opened
			// version's own body — the diff base. Kept so a highlight toggle re-overlays without a
			// second fetch. Empty when the opened version is the document's first.
			previewBaseMarkdown: '',
		};
	},
	created()
	{
		// Plain instance field on purpose: a DOM node in data() would be wrapped in a reactive proxy,
		// and the proxy no longer compares equal to activeElement.
		this.hotkeysFocusOrigin = null;
		this.onRailOccupancyChanged = null;
		this.feature = createDocumentFeature({
			state: this.state,
			getDocumentId: () => this.documentId,
			nextTick: () => this.$nextTick(),
			onOpenInternalLink: (payload) => this.handleOpenInternalLink(payload),
			onHardDelete: ({ mode }) => this.handleRemoteHardDelete(mode),
			onAccessRevoked: () => this.handleAccessRevoked(),
			// The activity line's chip now lives inside the editor's own
			// Vue app (see note-editor.js) — bridge its click back to this component's local
			// historyOpen state, same as it did when ActivityLineComponent was mounted here.
			// [#3] A repeat click toggles the sidebar closed instead of always (re-)opening it.
			onOpenHistory: () => this.toggleHistory(),
			// Bootstrap UI flag threaded to the isolated editor app for the subscription bell.
			notificationsEnabled: Boolean(this.sidebarState?.notificationsEnabled),
			diskAttachmentsEnabled: Boolean(this.diskAttachmentsEnabled),
			videoEmbedLinkEnabled: Boolean(this.videoEmbedLinkEnabled),
			// DTO-01: same channel again, for the AI entry point in the toolbar.
			aiEditorEnabled: Boolean(this.aiEditorEnabled),
			aiEditorImageEnabled: Boolean(this.aiEditorImageEnabled),
			aiEditorName: String(this.aiEditorName ?? ''),
			aiEditorCategory: String(this.aiEditorCategory ?? ''),
			aiEditorReadonlyCategory: String(this.aiEditorReadonlyCategory ?? ''),
			isPublicMode: Boolean(this.isPublicMode),
			routerBase: String(this.noteRouterBase || '/note/'),
		});
		this.actionMenuService = markRaw(new DocumentActionMenuService(this.feature?.messages ?? {}));
		// Not an immediate watcher: that one fires before created(), while the feature does not exist
		// yet. A page opened by a link from outside a document gets its route context already ready
		// and never changing afterwards, so a skipped first sync would leave the loader up for good.
		void this.syncRouteDocumentContext();
	},
	computed: {
		routeContextSyncKey(): Object
		{
			const context = this.routeDocumentContext ?? {};

			return {
				status: String(context.status || ''),
				docId: Number(context.docId || 0),
				errorMessage: String(context.errorMessage || ''),
				document: Type.isPlainObject(context.document)
					? context.document
					: null,
			};
		},
		messages(): Object
		{
			return this.feature?.messages ?? {};
		},
		// note.ui.document-history owns its own lang now (see that extension's src/messages.js) —
		// VersionTimelineComponent no longer reads from this page's own `messages`.
		historyMessages(): Object
		{
			return createHistoryMessages();
		},
		// [#11 rework] Whether the main editor currently shows a read-only version preview —
		// gates VersionTimelineComponent's active-tile highlight and DocumentHeaderComponent's
		// Edit→Restore morph.
		isPreviewing(): boolean
		{
			return this.previewVersionId > 0;
		},
		isEditMode(): boolean
		{
			return this.feature?.isEditMode?.() ?? false;
		},
		canEdit(): boolean
		{
			return this.feature?.canEdit?.() ?? false;
		},
		// Why finishing the edit session is unavailable while the right to edit is still there - null when
		// it is available. Editing stays open in that state; saving does not.
		saveBlockedReason(): ?string
		{
			return this.feature?.saveBlockedReason?.() ?? null;
		},
		isMobile(): boolean
		{
			return Boolean(this.sidebarState?.isMobile);
		},
		// notifications_enabled bootstrap flag - gates the subscription bell.
		notificationsEnabled(): boolean
		{
			return Boolean(this.sidebarState?.notificationsEnabled);
		},
		// Which optional features the shortcuts panel may advertise (see its `features` prop).
		enabledHotkeyFeatures(): Array<string>
		{
			return this.diskAttachmentsEnabled ? ['diskAttachments'] : [];
		},
		canEditCollection(): boolean
		{
			return Boolean(this.state.canEditCollection);
		},
		canManagePermissions(): boolean
		{
			return Boolean(this.state.canManagePermissions);
		},
		collectionId(): number
		{
			return Number(this.state.collectionId || 0);
		},
		// The state of the base, not of the document: a live base is opened from the path even when
		// the document lying in it is archived or deleted.
		collectionState(): string
		{
			return String(this.state.collectionState || 'live');
		},
		sharedAccess(): boolean
		{
			return Boolean(this.state.sharedAccess);
		},
		isArchived(): boolean
		{
			return Boolean(this.state.isArchived);
		},
		isTrashed(): boolean
		{
			return Boolean(this.state.isTrashed);
		},
		trashedAt(): string | null
		{
			return this.state.trashedAt ?? null;
		},
		isOrphan(): boolean
		{
			return Boolean(this.state.isOrphan);
		},
		canRestore(): boolean
		{
			return Boolean(this.state.canRestore);
		},
		canHardDelete(): boolean
		{
			return Boolean(this.state.canHardDelete);
		},
		headerDocumentTitle(): string
		{
			return this.feature?.headerDocumentTitle?.() ?? '';
		},
		collectionLabel(): string
		{
			// The public answer of a document names no knowledge base (the only one it can be is the base
			// of the link), so its name is read from the panel, which knows the base of the scope. In the
			// combat circuit the answer carries the name and the panel is not asked.
			if (this.isPublicMode)
			{
				return this.publicCollectionLabel;
			}

			return this.feature?.collectionLabel?.() ?? '';
		},
		publicCollectionLabel(): string
		{
			const collections = this.sidebarState?.collections;
			if (!Array.isArray(collections) || collections.length === 0)
			{
				return '';
			}

			const collectionId = Number(this.state.collectionId) || 0;
			const collection = collections.find((item) => Number(item?.id) === collectionId) ?? collections[0];

			return String(collection?.name ?? '');
		},
		ancestors(): Array
		{
			return Array.isArray(this.state.ancestors) ? this.state.ancestors : [];
		},
		viewMode(): string
		{
			const mode = String(this.routeDocumentContext?.viewMode || '');

			return mode === '' ? 'normal' : mode;
		},
		collaborationParticipants(): Array
		{
			// While disconnected (idle timeout, offline) presence goes stale — we no longer receive
			// updates, so peers may have left without us knowing. Collapse to just self until we
			// reconnect; sync() re-broadcasts join and active peers repopulate the list.
			const remote = (
				Array.isArray(this.state.participants)
				&& this.state.collaborationStatus !== CollaborationStatus.DISCONNECTED
			)
				? this.state.participants
				: [];

			const self = this.state.currentUser || {};
			const selfId = Number(self.id) || 0;

			// Show the current user's own avatar as soon as the document is loaded — even alone,
			// so presence is visible from entry. Without a resolved self, fall back to remote peers.
			if (selfId <= 0)
			{
				return remote;
			}

			// Self is listed first, but rendered beneath peers in the stack (see header z-index).
			return [
				{
					id: selfId,
					name: String(self.name || ''),
					color: String(self.color || '#999999'),
					avatar: (typeof self.avatar === 'string' && self.avatar !== '') ? self.avatar : null,
					mode: this.state.mode === 'edit' ? 'edit' : 'view',
					hasCursor: false,
					isSelf: true,
				},
				...remote,
			];
		},
		// Whether the page holds the block at all - the same answer the block gives itself. It is
		// known before any level is read, from the counter of the open context: the text stops
		// stretching to the bottom of the screen right away, and the block does not jump up from
		// the footer once the list arrives.
		hasChildrenBlock(): boolean
		{
			return this.childCount > 0 || this.children.length > 0;
		},
		// The state the nested documents are looked for in: a deleted node holds deleted documents,
		// an archived one archived.
		documentState(): string
		{
			if (this.isTrashed)
			{
				return 'trashed';
			}

			return this.isArchived ? 'archived' : 'live';
		},
		childCount(): number
		{
			return Number(this.state.childCount) || 0;
		},
		trashExpiresAt(): string | null
		{
			return this.state.trashExpiresAt ?? null;
		},
		trashedWithCollection(): boolean
		{
			return Boolean(this.state.trashedWithCollection);
		},
		hotkeysButtonLabel(): string
		{
			return Loc.getMessage('NOTE_HOTKEYS_ACTION_HELP_OPEN') || '';
		},
		// A panel of keyboard shortcuts has nothing to offer a phone, and mounting it there costs
		// the page its height: the panel keeps itself collapsed with height:100% + overflow:hidden,
		// and the mobile layout is built on min-height, so the percentage never resolves and the
		// closed panel contributes its full intrinsic height below the document.
		hotkeysAvailable(): boolean
		{
			return !this.isMobile;
		},
	},
	watch: {
		routeContextSyncKey(): void
		{
			void this.syncRouteDocumentContext();
		},
		// The panel is set and unset from half a dozen places (the chip, the X, a rival for the rail,
		// the two-screen swap on mobile), so the registry is reported to from the field itself.
		historyOpen(isOpen)
		{
			if (isOpen)
			{
				this.navigationState?.openLayer(HISTORY_PANEL_LAYER, () => this.closeHistory());

				return;
			}

			this.navigationState?.closeLayer(HISTORY_PANEL_LAYER);
		},
		'$route.hash'(nextHash)
		{
			if (this.feature && !this.state.isLoading && Type.isStringFilled(nextHash))
			{
				void this.feature.scrollToAnchor(nextHash);
			}
		},
	},
	mounted()
	{
		// Global hotkey listener lives with the panel's owning component (the panel is editor-only),
		// so it binds/unbinds with the document page. Capture phase mirrors the toolbar's own combo
		// handling and lets the input/popup guard run before the editor consumes the key.
		if (this.hotkeysAvailable)
		{
			document.addEventListener('keydown', this.handleHelpKeydown, true);
		}

		// The event only carries CHANGES, and the chat can already be open before this page
		// exists: opened on the workspace root, then a document is opened from the tree. Without this
		// initial read the floating button would come up unshifted, right on top of the open panel.
		this.railOwner = this.sidebarState?.aiChatOpen === true ? NoteRailOwner.AI_CHAT : null;
		this.onRailOccupancyChanged = (event) => this.handleRailOccupancyChanged(event);
		EventEmitter.subscribe(NoteEvent.RAIL_OCCUPANCY_CHANGED, this.onRailOccupancyChanged);
	},
	beforeUnmount()
	{
		// The page leaves with the panel still open when the route changes: the entry of the registry
		// has to go with it, or the back press would be spent closing a layer that is no longer there.
		this.navigationState?.closeLayer(HISTORY_PANEL_LAYER);
		document.removeEventListener('keydown', this.handleHelpKeydown, true);
		if (this.onRailOccupancyChanged)
		{
			EventEmitter.unsubscribe(NoteEvent.RAIL_OCCUPANCY_CHANGED, this.onRailOccupancyChanged);
			this.onRailOccupancyChanged = null;
		}
		this.actionMenuService?.destroy?.();
		this.actionMenuService = null;
		this.feature?.destroy?.();
	},
	methods: {
		async syncRouteDocumentContext(): Promise<void>
		{
			if (!this.feature)
			{
				return;
			}

			// [#11 rework] This component instance persists across document-to-document
			// navigation (the router reuses it for the same route, only `documentId` changes)
			// — local preview state from the PREVIOUS document must not leak into the next
			// one. The editor's own preview state is destroyed for free (applyRouteDocumentContext
			// unmounts/remounts EditorMount), but this page's own bookkeeping needs an explicit reset.
			this.previewVersionId = 0;
			this.previewRestoring = false;
			this.previewBaseMarkdown = '';

			await this.feature.applyRouteDocumentContext(this.routeDocumentContext);

			if (String(this.routeDocumentContext?.status || '') === 'ready' && this.$route?.hash)
			{
				void this.feature.scrollToAnchor(this.$route.hash);
			}
		},
		enterEditMode(): void
		{
			if (this.feature)
			{
				void this.feature.enterEditMode();
			}
		},
		finishEdit(): void
		{
			if (this.feature)
			{
				void this.feature.finishEdit();
			}
		},
		scrollToParticipant(userId: number): void
		{
			this.feature?.scrollToParticipant?.(userId);
		},
		// Claim the rail for one of our two panels.
		announceRail(owner: string): void
		{
			EventEmitter.emit(NoteEvent.RAIL_OCCUPANCY_CHANGED, new BaseEvent({ data: { owner } }));
		},
		/**
		 * Announce the rail as free — but only if we are still its owner. A panel that closed because
		 * someone else walked in must stay silent: its `null` would erase the claim just made, and the
		 * new occupant would be left with the shift of the floating button reset under it.
		 */
		releaseRail(owner: string): void
		{
			if (this.railOwner !== owner)
			{
				return;
			}

			this.announceRail(null);
		},
		handleRailOccupancyChanged(event: Object): void
		{
			const owner = event?.getData()?.owner ?? null;
			this.railOwner = owner;

			if (owner !== NoteRailOwner.AI_CHAT)
			{
				return;
			}

			// Yield the rail without announcing anything: the chat has already claimed it. Closing
			// happens through the fields directly rather than through closeHistory/closeHotkeys — those
			// two also move focus, which belongs to an explicit close by the user, not to being
			// displaced.
			if (this.historyOpen)
			{
				this.historyOpen = false;
				this.exitPreview();
			}
			this.hotkeysOpen = false;
			this.hotkeysFocusOrigin = null;
		},
		openHistory(): void
		{
			// The history sidebar and the hotkeys panel share the single right-hand rail — opening
			// one closes the other.
			this.hotkeysOpen = false;
			this.historyOpen = true;
			// Claim the rail: the chat, the third resident, collapses on this.
			this.announceRail(NoteRailOwner.HISTORY);
		},
		// Reuses the mention-chip navigation contract (open-link.js): native user card in the
		// mobile app, a new tab on desktop. Handed down to the history sidebar's avatar stacks.
		openUserProfile(userId: number): void
		{
			const id = Number(userId);
			if (!Number.isInteger(id) || id <= 0)
			{
				return;
			}

			openLinkNative(`/company/personal/user/${id}/`);
		},
		closeHistory(): void
		{
			this.historyOpen = false;
			// [#11 rework, mockup closeHist→setPreview(false)] Closing the sidebar exits preview too.
			this.exitPreview();
			this.releaseRail(NoteRailOwner.HISTORY);
		},
		// [#3] The chip's own toggle: open when closed, close (same as the X button) when already open.
		toggleHistory(): void
		{
			if (this.historyOpen)
			{
				this.closeHistory();

				return;
			}

			this.openHistory();
		},
		// SC-002/SC-003: the hotkeys help panel. Opening it closes the history sidebar (shared rail).
		openHotkeys(): void
		{
			this.historyOpen = false;
			this.exitPreview();
			this.hotkeysOpen = true;
			// The hotkeys panel is a rail resident too - without this claim it and the chat
			// could be expanded at the same time, squeezing the document with two columns.
			this.announceRail(NoteRailOwner.HOTKEYS);
			// Remember where focus came from: the global shortcut can fire from anywhere on the page, and
			// the FAB is not always the right place to come back to (it is absent on mobile entirely).
			const active = this.$el?.ownerDocument?.activeElement;
			this.hotkeysFocusOrigin = active?.closest?.('.note-hotkeys-panel') ? null : (active ?? null);
			// The FAB turns visibility:hidden while the panel is open, so keyboard focus would land on
			// body. Move it into the panel (the close button is the first stop) — a keyboard anchor from
			// which Escape and Tab work naturally. openHistory() clears hotkeysOpen directly, not via
			// closeHotkeys(), so this focus dance only runs on a genuine open of the hotkeys panel.
			this.$nextTick(() => {
				this.$el?.ownerDocument?.querySelector?.('.note-hotkeys-panel__close')?.focus?.();
			});
		},
		closeHotkeys(): void
		{
			this.hotkeysOpen = false;
			this.releaseRail(NoteRailOwner.HOTKEYS);
			// Give focus back so a keyboard user isn't dropped on body while the close button they were
			// standing on turns inert: the element that opened the panel first, the FAB as a fallback.
			// Only reached on an explicit close (Escape, the close button, or toggling the FAB), never
			// when history takes over the rail.
			const origin = this.hotkeysFocusOrigin;
			this.hotkeysFocusOrigin = null;
			this.$nextTick(() => {
				// An origin that the history panel took with it when it closed sits in an inert
				// subtree, and focus() on it is silently ignored - so ask the document where the
				// focus actually landed before settling for it.
				if (origin?.isConnected && Type.isFunction(origin.focus))
				{
					origin.focus();

					if (this.$el?.ownerDocument?.activeElement === origin)
					{
						return;
					}
				}

				this.$refs.hotkeysFab?.focus?.();
			});
		},
		toggleHotkeys(): void
		{
			if (this.hotkeysOpen)
			{
				this.closeHotkeys();

				return;
			}

			this.openHotkeys();
		},
		// Open the hotkeys panel on ?/Cmd+/ (Ctrl+/ off macOS), and close it (or the history
		// sidebar) on Escape. Skip while typing (input/textarea/contenteditable) or inside an open
		// popup so the combo never swallows a form/editor keystroke.
		handleHelpKeydown(event: KeyboardEvent): void
		{
			if (event.key === 'Escape' && this.hotkeysOpen)
			{
				event.preventDefault();
				this.closeHotkeys();

				return;
			}

			if (!this.isHelpCombo(event))
			{
				return;
			}

			const target = event.target;
			if (
				target
				&& (
					target.tagName === 'INPUT'
					|| target.tagName === 'TEXTAREA'
					|| target.isContentEditable === true
					|| (Type.isFunction(target.closest) && target.closest('.popup-window'))
				)
			)
			{
				return;
			}

			event.preventDefault();
			this.toggleHotkeys();
		},
		isHelpCombo(event: KeyboardEvent): boolean
		{
			const bare = event.key === '?' && !(event.ctrlKey || event.metaKey || event.altKey);
			const slash = event.key === '/'
				&& (Browser.isMac() ? event.metaKey : event.ctrlKey)
				&& !event.altKey;

			return bare || slash;
		},
		// [#11/#12/NEW-A rework] Clicking a restorable tile in VersionTimelineComponent lands
		// here (see version-timeline.js's `preview` emit). A second click on the SAME tile is the
		// explicit "exit preview" path handled by VersionTimelineComponent's own highlight — it
		// keeps emitting `preview` for that tile, so toggle off here when the id repeats.
		async handleVersionPreview({ versionId, item }: { versionId: number, item: Object }): Promise<void>
		{
			const id = Number(versionId);
			if (!Number.isInteger(id) || id <= 0)
			{
				return;
			}

			// [mobile two-screen swap] The history overlay is full-screen on mobile, covering the
			// editor preview and the header Restore button. Tapping a version leaves the list for the
			// preview screen (hide overlay, keep preview alive → editor shows it, header shows
			// Restore). Re-tapping the currently-previewed tile just re-reveals it; NO toggle-off
			// here (that would strand the user with the preview gone and no way back to the tile).
			if (this.isMobile)
			{
				this.historyOpen = false;
				if (this.previewVersionId === id)
				{
					return;
				}
			}
			else if (this.previewVersionId === id)
			{
				this.exitPreview();

				return;
			}

			this.previewVersionId = id;
			const meta = {
				authors: Array.isArray(item?.authors) ? item.authors : [],
				time: typeof item?.createdAt === 'string' ? item.createdAt : '',
			};
			this.feature?.showVersionPreview({ loading: true, meta });

			try
			{
				const version = await HistoryApi.getVersion({ documentId: this.documentId, versionId: id });
				// Stale-response guard: the user may have exited or switched to another version
				// while this request was in flight.
				if (this.previewVersionId !== id)
				{
					return;
				}

				const markdown = String(version?.markdown ?? '');
				// N-1 snapshot for the diff base, delivered with the version body.
				this.previewBaseMarkdown = String(version?.previousMarkdown ?? '');
				this.feature?.showVersionPreview({
					loading: false,
					markdown,
					highlight: this.highlightChanges,
					baseMarkdown: this.previewBaseMarkdown,
					files: Type.isPlainObject(version?.files) ? version.files : null,
				});
			}
			catch (error)
			{
				if (this.previewVersionId !== id)
				{
					return;
				}

				this.feature?.showVersionPreview({ loading: false, error: true });
				showErrorToast(error?.message || this.historyMessages.historyPreviewLoadError);
			}
		},
		// [mobile two-screen swap] The X on the mobile preview screen is a BACK action: return to
		// the history list (reopen the overlay), keeping the preview alive so the originating tile
		// stays highlighted. Full exit to the live document happens from the list's own close button
		// (closeHistory → exitPreview). On desktop the timeline is a side column, so X stays a plain
		// exit-preview.
		handleExitPreview(): void
		{
			if (this.isMobile)
			{
				this.openHistory();

				return;
			}

			this.exitPreview();
		},
		// [#11 rework] Explicit exit path — closing the sidebar (closeHistory) and a repeat click
		// on the active tile (handleVersionPreview) both funnel here.
		exitPreview(): void
		{
			if (this.previewVersionId === 0)
			{
				return;
			}

			this.previewVersionId = 0;
			this.previewBaseMarkdown = '';
			this.feature?.hideVersionPreview();
		},
		// [version-diff] Timeline checkbox flip. Re-pushes only the diff fields to the preview
		// (merge-updatable — the loaded body stays put); the N-1 base was already fetched with
		// the version, so no second request is needed.
		handleToggleDiff(value: boolean): void
		{
			this.highlightChanges = Boolean(value);

			if (!this.isPreviewing)
			{
				return;
			}

			this.feature?.showVersionPreview({
				highlight: this.highlightChanges,
				baseMarkdown: this.previewBaseMarkdown,
			});
		},
		// Relocated from VersionTimelineComponent (see that
		// extension's history — this used to live in the sidebar's own restore button). Always
		// compact the pending patch window before restoring; a 409 NOTE_RESTORE_DIRTY_WINDOW means
		// a patch landed in the gap, so compact once more and retry exactly once.
		// `operationId` is the claim this tab made before asking (restorePreviewedVersion): the same value
		// on the retry, because both attempts are the same operation as far as the tab is concerned - the
		// first one wrote nothing.
		async attemptRestore(versionId: number, operationId: ?string = null): Promise<void>
		{
			const compactBeforeRestore = this.feature?.compactBeforeRestore;
			if (typeof compactBeforeRestore === 'function')
			{
				await compactBeforeRestore();
			}

			try
			{
				await HistoryApi.restoreVersion({ documentId: this.documentId, versionId, operationId });
			}
			catch (error)
			{
				if (!isRestoreDirtyWindowError(error))
				{
					throw error;
				}

				if (typeof compactBeforeRestore === 'function')
				{
					await compactBeforeRestore();
				}
				await HistoryApi.restoreVersion({ documentId: this.documentId, versionId, operationId });
			}
		},
		async restorePreviewedVersion(): Promise<void>
		{
			if (!this.canEdit || this.previewVersionId === 0 || this.previewRestoring)
			{
				return;
			}

			const versionId = this.previewVersionId;
			this.previewRestoring = true;

			// The restore comes back as a documentContentOverwritten push, which an open edit session
			// otherwise treats as a rewrite from outside and refuses to apply over the local text. Here
			// the replacement is exactly what the user asked for, so the tab says so in advance - and
			// names the operation, so only the push reporting THIS restore is taken for the answer.
			const operationId = this.feature?.expectContentOverwrite?.() ?? null;

			try
			{
				await this.attemptRestore(versionId, operationId);
				// The restore push (documentContentOverwritten) refreshes the live editor content —
				// NEW-B suppresses the "changed by another user" toast for this, our own, restore.
				this.exitPreview();
			}
			catch (error)
			{
				// No push is coming, so the claim has to go - left behind it would let the next rewrite
				// from outside overwrite an open edit session's text.
				this.feature?.cancelExpectedContentOverwrite?.();
				showErrorToast(error?.message || this.historyMessages.historyRestoreError);
			}
			finally
			{
				this.previewRestoring = false;
			}
		},
		openChildDocument(child: Object): void
		{
			// Navigation to another document from within the editor.
			NoteAnalytics.documentViewed('document');
			this.$router.push({ name: 'document', params: { id: child.id } });
		},
		openAncestorDocument(documentId: number): void
		{
			const id = Number(documentId);
			if (!Number.isInteger(id) || id <= 0 || id === Number(this.documentId))
			{
				return;
			}

			// Breadcrumb navigation to another (ancestor) document from within the editor.
			NoteAnalytics.documentViewed('document');
			this.$router.push({ name: 'document', params: { id } });
		},
		openCollection(collectionId: number): void
		{
			const id = Number(collectionId);
			if (!Number.isInteger(id) || id <= 0)
			{
				return;
			}

			NoteAnalytics.collectionViewed('context_menu');
			this.$router.push({ name: 'workspace', params: { id } });
		},
		openRoot(routeName: string): void
		{
			if (typeof routeName !== 'string' || routeName === '')
			{
				return;
			}

			this.$router.push({ name: routeName });
		},
		handleRemoteHardDelete(mode: string): void
		{
			const allowedModes = ['recyclebin', 'archive', 'home'];
			const target = allowedModes.includes(mode) ? mode : 'home';
			this.$router.replace({ name: target });
		},
		handleAccessRevoked(): void
		{
			this.$router.replace({ name: 'home' });
		},
		handleOpenInternalLink(payload: Object): mixed
		{
			if (!payload)
			{
				return;
			}

			if (payload.type === 'anchor')
			{
				const anchorHash = String(payload.hash || '').trim();
				if (anchorHash === '')
				{
					return;
				}

				// When the hash actually changes, the `$route.hash` watcher runs
				// scrollToAnchor - calling it here too would double every jump
				// (two DOM passes, two pinning sessions). Scroll directly only
				// when the hash is unchanged and the watcher won't fire.
				const nextHash = `#${anchorHash}`;
				this.$router.replace({ hash: nextHash }).catch(() => {});
				if (this.$route.hash === nextHash)
				{
					void this.feature?.scrollToAnchor(anchorHash);
				}

				return;
			}

			if (payload.type === 'collection')
			{
				// Same in-place navigation as openCollection() (child-document collection links):
				// workspace is a flat list page, no heading-anchor scroll semantics, so hash is ignored.
				const id = Number(payload.id);
				if (!Number.isInteger(id) || id <= 0)
				{
					return;
				}

				this.$router.push({ name: 'workspace', params: { id } });

				return;
			}

			if (payload.type !== 'document')
			{
				return;
			}

			const id = Number(payload.id);
			if (!Number.isInteger(id) || id <= 0)
			{
				return;
			}

			const rawHash = String(payload.hash || '').trim();
			const hash = rawHash.startsWith('#') ? rawHash.slice(1) : rawHash;

			if (Number(this.documentId) === id)
			{
				if (hash !== '')
				{
					const nextHash = `#${hash}`;
					this.$router.replace({ hash: nextHash }).catch(() => {});
					if (this.$route.hash === nextHash)
					{
						void this.feature?.scrollToAnchor(hash);
					}
				}

				return;
			}

			if (!Type.isFunction(this.documentActions?.openInternalDocument))
			{
				return 'rejected';
			}

			return this.documentActions.openInternalDocument({
				id,
				hash,
				origin: payload.origin === 'keyboard' ? 'keyboard' : 'pointer',
			});
		},
		buildDocumentLink(): string
		{
			const id = Number(this.documentId);
			if (!Number.isInteger(id) || id <= 0)
			{
				return '';
			}

			return buildInternalDocumentUrl(id, { absolute: true, base: String(this.noteRouterBase || '/note/') });
		},
		async copyDocumentLink(): Promise<void>
		{
			const url = this.buildDocumentLink();
			if (!url)
			{
				return;
			}

			const success = await copyTextToClipboard(url);
			NoteAnalytics.documentLinkCopied(Boolean(success));
			if (success)
			{
				notify({
					content: this.messages.copyLinkDone,
					position: 'top-right',
				});
			}
		},
		async copyDocumentMarkdown(): Promise<void>
		{
			const markdown = this.feature?.getEditorMarkdown?.();
			if (!Type.isStringFilled(markdown))
			{
				notifyError({
					content: this.messages.unavailable,
					position: 'top-right',
				});

				return;
			}

			if (await copyTextToClipboard(markdown))
			{
				notify({
					content: this.messages.copyMarkdownDone,
					position: 'top-right',
				});
			}
		},
		resolveImportMarkdownErrorMessage(error: Object): string
		{
			switch (error?.code)
			{
				case ImportMdErrorCode.INVALID_EXTENSION:
					return this.messages.importMdErrExtension;
				case ImportMdErrorCode.FILE_TOO_LARGE:
					return this.messages.importMdErrTooLarge;
				case ImportMdErrorCode.UNREADABLE:
					return this.messages.importMdErrUnreadable;
				default:
					return this.messages.importMdErrGeneric;
			}
		},
		async importDocumentMarkdown(): Promise<void>
		{
			// Said before the file picker, and with the reason rather than the generic import error: an
			// import replaces the whole body at once, so on a document that no longer saves it would
			// destroy the very text the open session exists to let the user copy out.
			if (this.saveBlockedReason)
			{
				notifyError({
					content: this.saveBlockedReason,
					position: 'top-right',
				});

				return;
			}

			// Inside the shell the field of a file of a page opens nothing: the app has a picker of its
			// own and the choice comes back as the body of the file, already read.
			let file = null;
			try
			{
				file = NativeFileService.isDeclared()
					? await NativeFileService.requestTextFile({ type: 'text/markdown' })
					: await FileUploadService.pickFile({ accept: '.md' });
			}
			catch (error)
			{
				notifyError({
					content: this.resolveImportMarkdownErrorMessage(error),
					position: 'top-right',
				});

				return;
			}

			if (!file)
			{
				return;
			}

			try
			{
				const { degraded } = await this.feature.importMarkdown(file);
				if (degraded)
				{
					notifyError({
						content: this.messages.importMdDegraded,
						position: 'top-right',
					});
				}
			}
			catch (error)
			{
				notifyError({
					content: this.resolveImportMarkdownErrorMessage(error),
					position: 'top-right',
				});
			}
		},
		// The one way back for a deleted or archived document: the header carries it, where the edit
		// button stands on an ordinary one, and the menu behind the dots keeps only what destroys.
		restoreDocument(): void
		{
			const actions = this.documentActions ?? {};
			if (this.isTrashed)
			{
				// The editor owns the freshest recycleBinId and isOrphan - they are synced through
				// getMyAccess after a push flips the mode, while the app-level handler shares no state
				// with it. So the values are handed over at click time instead of being read there
				// from a stale route context.
				actions.restoreFromTrash?.(this.documentId, {
					recycleBinId: Number(this.state.recycleBinId) || 0,
					isOrphan: this.isOrphan,
				});

				return;
			}

			if (this.isArchived)
			{
				actions.restore?.(this.documentId);
			}
		},
		openMoreMenu(target: HTMLElement): void
		{
			if (!this.actionMenuService || !target)
			{
				return;
			}

			const actions = this.documentActions ?? {};
			this.actionMenuService.open(this.documentId, target, {
				isMain: Boolean(this.state.isMain),
				isArchived: this.isArchived,
				isTrashed: this.isTrashed,
				isOrphan: this.isOrphan,
				canRestore: this.canRestore,
				canHardDelete: this.canHardDelete,
				canEditCollection: this.canEditCollection,
				canManagePermissions: this.canManagePermissions,
				canEdit: this.canEdit,
				// On mobile the standalone copy-link icon is dropped from the header row;
				// surface it inside the more menu instead. Desktop keeps its own button.
				onCopyLink: this.isMobile && !this.isPublicMode ? () => this.copyDocumentLink() : null,
				onCopyMarkdown: () => this.copyDocumentMarkdown(),
				onDownload: () => {
					void DownloadService.download({
						feature: this.feature,
						documentId: this.documentId,
						documentTitle: this.headerDocumentTitle,
						isPublicMode: Boolean(this.isPublicMode),
					});
				},
				onImportMarkdown: () => this.importDocumentMarkdown(),
				// Mobile has no width to spare, so the preference is desktop-only.
				isFullWidth: Boolean(this.documentWidthActions?.state?.fullWidth),
				onToggleFullWidth: (!this.isMobile && typeof this.documentWidthActions?.toggle === 'function')
					? () => this.documentWidthActions.toggle()
					: null,
				onArchive: typeof actions.archive === 'function' ? () => actions.archive(this.documentId) : null,
				onDelete: typeof actions.delete === 'function' ? () => actions.delete(this.documentId) : null,
				onHardDelete: typeof actions.hardDelete === 'function'
					? () => actions.hardDelete(this.documentId, {
						recycleBinId: Number(this.state.recycleBinId) || 0,
					})
					: null,
				onClose: () => {
					this.moreMenuOpen = false;
				},
			});

			// The same press can just as well have closed an open menu, so the flag is taken from
			// the menu that is there now, not from the intent of the click.
			this.moreMenuOpen = this.actionMenuService.isOpen();
		},
	},
	// language=Vue
	template: `
		<div class="note-editor-document-shell">
			<div class="note-editor-document-main" data-testid="note-document-main">
				<teleport v-if="hasTeleportTarget('#note-page-header-slot')" to="#note-page-header-slot">
					<DocumentHeaderComponent
						:collection-label="collectionLabel"
						:collection-id="collectionId"
						:collection-state="collectionState"
						:ancestors="ancestors"
						:header-document-title="headerDocumentTitle"
						:is-loading="state.isLoading"
						:is-archived="isArchived"
						:is-trashed="isTrashed"
						:is-edit-mode="isEditMode"
						:is-previewing="isPreviewing"
						:is-restoring-version="previewRestoring"
						:can-edit="canEdit"
						:can-restore="canRestore"
						:can-edit-collection="canEditCollection"
						:save-blocked-reason="saveBlockedReason"
						:is-saving="state.isSaving"
						:is-mobile="isMobile"
						:shared-access="sharedAccess"
						:view-mode="viewMode"
						:collaboration-status="state.collaborationStatus"
						:participants="collaborationParticipants"
						:messages="messages"
						@open-collection="openCollection"
						@open-root="openRoot"
						@open-document="openAncestorDocument"
						@enter-edit-mode="enterEditMode"
						@finish-edit="finishEdit"
						@copy-link="copyDocumentLink"
						:more-menu-open="moreMenuOpen"
						@open-more="openMoreMenu"
						@scroll-to-participant="scrollToParticipant"
						@restore-version="restorePreviewedVersion"
						@restore-document="restoreDocument"
						@exit-preview="handleExitPreview"
					/>
				</teleport>
				<DocumentContentComponent
					:is-loading="state.isLoading"
					:loading-label="messages.loading"
					:editor-mount-id="state.editorMountId"
					:has-children-block="hasChildrenBlock"
					:is-edit-mode="isEditMode"
					:can-edit="canEdit"
					:is-archived="isArchived"
					:is-trashed="isTrashed"
					:trashed-at="trashedAt"
					:trash-expires-at="trashExpiresAt"
					:trashed-with-collection="trashedWithCollection"
					:is-orphan="isOrphan"
					:can-restore="canRestore"
					:is-saving="state.isSaving"
					:messages="messages"
				>
					<DocumentChildrenComponent
						v-if="!state.isLoading"
						:children="children"
						:children-loading="childrenLoading"
						:children-has-more="childrenHasMore"
						:load-children="loadChildren"
						:load-more-children="loadMoreChildren"
						:documents-label="messages.documents"
						:collection-id="collectionId"
						:document-id="documentId"
						:document-state="documentState"
						:child-count="childCount"
						:shared-access="sharedAccess"
						@open-child="openChildDocument"
					/>
				</DocumentContentComponent>
			</div>
			<button
				v-if="hotkeysAvailable"
				ref="hotkeysFab"
				type="button"
				class="note-hotkeys-fab"
				:class="{ 'is-hidden': hotkeysOpen, 'is-shifted': railOwner !== null }"
				:title="hotkeysButtonLabel"
				:aria-label="hotkeysButtonLabel"
				:aria-pressed="hotkeysOpen.toString()"
				@click="toggleHotkeys"
			>
				<BIcon class="note-hotkeys-fab__icon" :name="Outline.KEYBOARD" :size="24" />
			</button>
			<teleport v-if="hasTeleportTarget('#note-page-history-slot')" to="#note-page-history-slot">
				<VersionTimelineComponent
					:open="historyOpen"
					:document-id="documentId"
					:preview-version-id="previewVersionId"
					:highlight-changes="highlightChanges"
					:messages="historyMessages"
					:open-user-profile="openUserProfile"
					@close="closeHistory"
					@preview="handleVersionPreview"
					@toggle-diff="handleToggleDiff"
				/>
				<HotkeysPanelComponent
					v-if="hotkeysAvailable"
					:open="hotkeysOpen"
					:features="enabledHotkeyFeatures"
					@close="closeHotkeys"
				/>
			</teleport>
		</div>
	`,
};
