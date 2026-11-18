import { ajax, Type } from 'main.core';
import { BaseEvent, EventEmitter } from 'main.core.events';
import { NoteEvent } from 'note.sidebar';
import { createDocumentMessages } from './messages';
import { createEmptyDocument, cloneDocumentContent } from './create-document-state';
import { normalizeCurrentUser } from '../utils/normalize';
import { getEditorSchema } from '../utils/build-schema';
import { extractErrorMessage } from '../utils/error-message';
import { resolveFileNodes } from '../utils/resolve-file-nodes';
import { showErrorToast } from '../utils/show-error-toast';
import { computeHeadingEntries } from '../utils/heading-slug';
import { headingAnchorPluginKey } from '../extensions/heading-anchor-plugin';
import { ProviderLifecycle } from './provider-lifecycle';
import { EditorMount } from './editor-mount';
import { saveDocument } from './document-persistence';
import { applyImportedContent } from './import/apply-imported-content';
import { parseInternalNoteLink } from '../utils/internal-link';
import { DocumentService } from '../application/document-service';
import type { CollaborationContext, DocumentData } from '../type';

function extractCollaborationContext(documentData: DocumentData): CollaborationContext
{
	const collaboration = Type.isPlainObject(documentData?.collaboration)
		? documentData.collaboration
		: {};

	return {
		readOnly: Boolean(collaboration.readOnly),
		currentUser: normalizeCurrentUser(collaboration.currentUser),
	};
}

// Debounce window for ACL-driven capability refresh; jitter desynchronises
// reconnecting clients hitting REST after a burst of `documentCapabilities`.
const CAPABILITY_REFRESH_MIN_MS = 80;
const CAPABILITY_REFRESH_JITTER_MS = 220;

class DocumentFeatureController
{
	constructor({
		state,
		getDocumentId,
		nextTick,
		messages,
		onOpenInternalLink = null,
		onHardDelete = null,
		onAccessRevoked = null,
		onContentChange = null,
		onOpenHistory = null,
		historyEnabled = false,
		notificationsEnabled = false,
		showActivityLine = true,
	})
	{
		this.state = state;
		this.getDocumentId = getDocumentId;
		this.nextTick = nextTick;
		this.messages = messages;
		// [P8.T2/T3] Bootstrap-level UI flags. history_enabled gates the chip's history-open
		// affordance; notifications_enabled gates the subscription bell. Default off.
		this.historyEnabled = Boolean(historyEnabled);
		this.notificationsEnabled = Boolean(notificationsEnabled);
		// Embedded surfaces (the collection description) render the editor without the activity line.
		this.showActivityLine = showActivityLine !== false;
		this.onOpenInternalLink = typeof onOpenInternalLink === 'function' ? onOpenInternalLink : null;
		this.onHardDelete = typeof onHardDelete === 'function' ? onHardDelete : null;
		this.onAccessRevoked = typeof onAccessRevoked === 'function' ? onAccessRevoked : null;
		// Optional reporter of the editor's live emptiness so an embedding surface can react to
		// content becoming (non-)empty -- including remote edits -- without a mode/save/ACL flip.
		this.notifyContentEmpty = typeof onContentChange === 'function' ? onContentChange : null;
		// [P1.T5 relocation] Activity line chip lives inside DocumentEditorComponent now
		// (own createApp() instance) — bridge its "open history" click back to the page
		// component the same way onOpenInternalLink bridges mention clicks.
		this.onOpenHistory = typeof onOpenHistory === 'function' ? onOpenHistory : null;

		// Handles internal-link mention clicks (document/collection) from NodeView dispatcher.
		// NodeView dispatches by navKind: slider types open SidePanel directly;
		// internal-link types call this callback so the feature can emit open-internal-link.
		this.onMentionClick = ({ type, id, url }) => {
			void type;
			void id;

			if (!url || !this.onOpenInternalLink)
			{
				return;
			}

			const parsed = parseInternalNoteLink(url);
			if (parsed)
			{
				this.onOpenInternalLink(parsed);
			}
		};
		this.capabilityRefreshTimer = null;
		// When a lifecycle event (trash/archive) triggers the access re-check, its own toast
		// already explains the removal - suppress the redundant access-revoked toast.
		this.silentAccessRevoke = false;

		// Cleanup for the active anchor pinning session (see #keepTargetPinned).
		this.anchorPinCleanup = null;

		// Attached to the editor's `update` on every mount so local and remote content changes
		// report the current emptiness upward. Dropped automatically when the editor is destroyed.
		this.handleEditorContentChange = () => {
			this.notifyContentEmpty?.(this.#isEditorContentEmpty());
		};

		this.editorMount = new EditorMount({ state, getDocumentId, messages });
		this.providerLifecycle = new ProviderLifecycle({
			state,
			schema: getEditorSchema(),
			getEditorMarkdown: () => this.editorMount.readMarkdown(),
			messages,
			onHardDelete: this.onHardDelete,
			onRemoteRename: (title) => this.applyRemoteTitle(title),
			onCapabilities: () => this.scheduleCapabilityRefresh(),
			onLifecycleChange: (reason) => this.#handleLifecycleChange(reason),
			onRemoteContentOverwritten: (params) => { void this.#handleRemoteContentOverwritten(params); },
		});

		this.handleTitleRename = (newTitle) => {
			void this.renameTitleFromEditor(newTitle);
		};

		this.applyRemoteTitle = (title) => {
			if (typeof title !== 'string' || title === '')
			{
				return;
			}

			const changed = this.state.title !== title;
			this.state.title = title;
			this.state.titleDraft = title;
			this.editorMount.vm?.updateTitle?.(title);

			// Notify note-app/sidebar so the browser tab title (document.title) follows a push rename.
			// Guard against the twin push path (PULL_EVENT) re-emitting the same rename.
			if (changed)
			{
				this.#emitDocumentRenamed(title);
			}
		};

		this.handleDocRenamed = (event) => {
			const { id, title } = event.getData();
			if (Number(this.getDocumentId()) === id)
			{
				this.state.title = title;
				this.state.titleDraft = title;
				this.editorMount.vm?.updateTitle?.(title);
			}
		};

		this.handleCollectionRenamed = (event) => {
			const { id, name } = event.getData();
			if (Number(this.state.collectionId) === id)
			{
				this.state.collectionTitle = name;
			}
		};

		// Cross-route bus: react to push payloads handled by the sidebar so the editor's
		// breadcrumb/header stay in sync without an extra BX.PULL subscription.
		this.handlePullEvent = (event) => {
			const { command, params } = event.getData() || {};
			if (!command || !params)
			{
				return;
			}

			if (command === 'documentUpdate')
			{
				this.#applyDocumentRenameFromPull(params);
			}
			else if (command === 'collectionUpdate')
			{
				this.#applyCollectionRenameFromPull(params);
			}
		};

		EventEmitter.subscribe(NoteEvent.DOCUMENT_RENAMED, this.handleDocRenamed);
		EventEmitter.subscribe(NoteEvent.COLLECTION_RENAMED, this.handleCollectionRenamed);
		EventEmitter.subscribe(NoteEvent.PULL_EVENT, this.handlePullEvent);
	}

	#applyDocumentRenameFromPull(params: Object): void
	{
		const id = Number(params.documentId);
		const title = typeof params.title === 'string' ? params.title : '';
		if (!Number.isInteger(id) || id <= 0 || title === '')
		{
			return;
		}

		if (Number(this.getDocumentId()) === id)
		{
			const changed = this.state.title !== title;
			this.state.title = title;
			this.state.titleDraft = title;
			this.editorMount.vm?.updateTitle?.(title);

			// See applyRemoteTitle: keep document.title in sync; guard the twin provider path.
			if (changed)
			{
				this.#emitDocumentRenamed(title);
			}
		}

		// Patch ancestors list - breadcrumb of a child document reflects parent renames.
		if (Array.isArray(this.state.ancestors) && this.state.ancestors.length > 0)
		{
			const next = this.state.ancestors.map((ancestor) => (
				Number(ancestor?.id) === id ? { ...ancestor, title } : ancestor
			));
			this.state.ancestors = next;
		}
	}

	#emitDocumentRenamed(title: string): void
	{
		EventEmitter.emit(NoteEvent.DOCUMENT_RENAMED, new BaseEvent({
			data: {
				id: Number(this.getDocumentId()),
				title,
				collectionId: Number(this.state.collectionId),
			},
		}));
	}

	#applyCollectionRenameFromPull(params: Object): void
	{
		const id = Number(params.collectionId);
		const name = typeof params.name === 'string' ? params.name : '';
		if (!Number.isInteger(id) || id <= 0 || name === '')
		{
			return;
		}

		if (Number(this.state.collectionId) === id)
		{
			this.state.collectionTitle = name;
		}
	}

	isEditMode(): boolean
	{
		return this.state.mode === 'edit';
	}

	canEdit(): boolean
	{
		return Boolean(this.state.canEdit);
	}

	getDocumentTitle(): string
	{
		return String(this.state.title || '');
	}

	headerDocumentTitle(): string
	{
		if (Type.isStringFilled(this.state.title))
		{
			return this.state.title;
		}

		if (this.state.isLoading)
		{
			// Empty string signals the header to render its inline loader in the title slot.
			return '';
		}

		return `${this.messages.document} #${Number(this.getDocumentId())}`;
	}

	collectionLabel(): string
	{
		if (this.state.isTrashed || this.state.isArchived)
		{
			return '';
		}

		// Shared access has no collectionId (the workspace is closed to this user), but the
		// container name is still shown — as plain text, see DocumentHeader.pathCrumbs.
		if (!this.state.sharedAccess && !this.state.collectionId)
		{
			return '';
		}

		if (Type.isStringFilled(this.state.collectionTitle))
		{
			return this.state.collectionTitle;
		}

		return '';
	}

	applyCollaborationContext(context: CollaborationContext): void
	{
		const normalizedContext = Type.isPlainObject(context) ? context : {};

		this.state.readOnly = Boolean(normalizedContext.readOnly);
		this.state.currentUser = normalizeCurrentUser(normalizedContext.currentUser ?? this.state.currentUser);
	}

	resolveDocumentContent(documentData: Object): Object | string
	{
		const markdown = documentData.markdown ?? null;

		if (documentData.contentFormat === 'md' && Type.isString(markdown))
		{
			return markdown;
		}

		if (Type.isPlainObject(markdown) && markdown.type === 'doc')
		{
			return cloneDocumentContent(markdown);
		}

		return createEmptyDocument();
	}

	async convertAndStartCollaboration(documentData: Object): Promise<void>
	{
		if (documentData?.contentFormat !== 'md')
		{
			return;
		}

		const editor = this.editorMount.vm?.editor;
		const documentId = Number(this.getDocumentId());
		if (!editor || documentId <= 0)
		{
			return;
		}

		try
		{
			await resolveFileNodes(editor, documentId);

			const json = this.editorMount.readData();
			if (!json)
			{
				return;
			}

			this.state.content = json;

			const collaboration = documentData?.collaboration ?? {};
			const genesisData = {
				patches: collaboration.patches ?? [],
				lastPatchId: collaboration.lastPatchId ?? null,
				markdown: json,
			};
			await this.providerLifecycle.initialize(
				documentId,
				this.state.currentUser,
				genesisData,
			);
			this.providerLifecycle.startIdleTracking();
			this.editorMount.unmount();
			await this.nextTick();
			// Remount with the CURRENT mode, not a hardcoded false: genesis runs after isLoading is
			// cleared, so the user can enter edit mode while it is still in flight. Remounting
			// read-only then left state.mode = 'edit' with a read-only editor — header "Готово", no
			// toolbar, until the user toggled edit mode again.
			await this.#mountEditorWithContext(this.isEditMode());

			if (this.providerLifecycle.provider)
			{
				this.providerLifecycle.startCompaction();
			}
		}
		catch (error)
		{
			this.providerLifecycle.destroy();
			if (!this.editorMount.vm)
			{
				await this.nextTick();
				await this.#mountEditorWithContext(false);
			}
			showErrorToast(extractErrorMessage(error, this.messages.loadError));
		}
		finally
		{
			// Convert always remounts read-only (#mountEditorWithContext(false) above), so reflect the
			// current state.mode once conversion settles: an edit session opened during the unawaited
			// reload path (applyRouteDocumentContext md branch, where `ready` -> enterEditMode races the
			// convert remount) -> editable editor, not a stuck read-only one. Idempotent for the awaited
			// caller (#handleRemoteContentOverwritten), which re-applies right after.
			this.#applyEditorState();
		}
	}

	async #handleRemoteContentOverwritten(params: Object): Promise<void>
	{
		const documentId = Number(this.getDocumentId());
		if (documentId <= 0 || Number(params?.documentId) !== documentId)
		{
			return;
		}

		// [NEW-B] PushNotificationService::sendDocumentContentOverwritten deliberately does NOT
		// exclude the initiator (unlike documentArchive/documentDelete) — an out-of-band overwrite
		// must reach even the initiator's own open tab so it rebuilds too. That means MY OWN
		// restore/overwrite arrives back at me as this same push. The reload below still has to
		// run (server state genuinely changed), but the "someone else changed it" toast is wrong
		// when byUserId is me — see #notifyContentOverwritten.
		const byUserId = Number(params?.byUserId);
		const currentUserId = Number(this.state.currentUser?.id);
		const isOwnAction = Number.isInteger(byUserId) && byUserId > 0 && byUserId === currentUserId;

		const requestId = this.state.loadRequestId + 1;
		this.state.loadRequestId = requestId;

		this.providerLifecycle.destroy();

		let response = null;
		try
		{
			response = await DocumentService.loadForCollaboration({ documentId });
		}
		catch (error)
		{
			showErrorToast(extractErrorMessage(error, this.messages.loadError));
			return;
		}

		if (this.state.loadRequestId !== requestId || Number(this.getDocumentId()) !== documentId)
		{
			return;
		}

		const data = response?.data ?? {};
		const contentFormat = String(data.contentFormat ?? 'md');
		const patches = Array.isArray(data.patches) ? data.patches : [];
		const lastPatchId = data.lastPatchId ?? null;

		const documentData = {
			markdown: data.markdown ?? null,
			contentFormat,
			collaboration: { patches, lastPatchId },
		};

		// The editor app (which hosts the activity-line chip) is unmounted+remounted below, so its
		// live `content_changed` update is lost — refresh the bootstrap prop from this reload's
		// fresh lastChange, or the chip would revert to the pre-overwrite time (same normalization
		// as applyLoadedDocument).
		this.state.lastChange = Type.isPlainObject(data.lastChange) ? data.lastChange : null;
		// createdAt is immutable; only adopt a fresh value if the reload actually carried one,
		// otherwise keep the bootstrap value so the remounted chip's fallback stays correct.
		if (typeof data.createdAt === 'string' && data.createdAt !== '')
		{
			this.state.createdAt = data.createdAt;
		}
		this.state.content = this.resolveDocumentContent(documentData);
		this.editorMount.unmount();
		await this.nextTick();
		await this.#mountEditorWithContext(this.isEditMode());

		if (contentFormat === 'md')
		{
			// Re-runs the genesis flow: PM JSON -> Y.Doc -> provider.connect with patches=[].
			await this.convertAndStartCollaboration(documentData);
		}
		else
		{
			const providerData = {
				yjsState: data.yjsState ?? null,
				markdown: data.markdown ?? null,
				patches,
				lastPatchId,
			};
			await this.providerLifecycle.initialize(documentId, this.state.currentUser, providerData);
			this.providerLifecycle.startIdleTracking();
			// The editor was mounted above with provider=null (just destroyed); remount so its
			// collaboration binding (ySync/flush/pull) attaches to the freshly created provider.
			this.editorMount.unmount();
			await this.nextTick();
			await this.#mountEditorWithContext(this.isEditMode());
			if (this.providerLifecycle.provider)
			{
				this.providerLifecycle.startCompaction();
			}
		}

		// The yjs branch mounts with isEditMode() but still needs readOnly/toolbar/provider synced here;
		// for the md branch convertAndStartCollaboration already restored state from state.mode -> this is
		// an idempotent re-apply.
		this.#applyEditorState();

		if (!isOwnAction)
		{
			this.#notifyContentOverwritten();
		}
	}

	#notifyContentOverwritten(): void
	{
		const center = BX?.UI?.Notification?.Center;
		if (center && typeof center.notify === 'function')
		{
			center.notify({
				content: BX.message('NOTE_EDITOR_CONTENT_OVERWRITTEN'),
				position: 'top-right',
				autoHideDelay: 5000,
			});
		}
	}

	applyLoadedDocument(documentData: DocumentData): void
	{
		this.state.collectionId = Number(documentData.collectionId || 0);
		this.state.collectionTitle = String(documentData.collectionTitle || '');
		this.state.ancestors = Array.isArray(documentData.ancestors) ? documentData.ancestors : [];
		this.state.canEdit = Boolean(documentData.canEdit);
		this.state.canEditCollection = Boolean(documentData.canEditCollection);
		this.state.canManagePermissions = Boolean(documentData.canManagePermissions);
		this.state.isMain = Boolean(documentData.isMain);
		this.state.isArchived = Boolean(documentData.isArchived);
		this.state.archivedAt = documentData.archivedAt ?? null;
		this.state.isTrashed = Boolean(documentData.isTrashed);
		this.state.recycleBinId = documentData.recycleBinId == null ? null : Number(documentData.recycleBinId);
		this.state.trashedAt = documentData.trashedAt ?? null;
		this.state.isOrphan = Boolean(documentData.isOrphan);
		this.state.canRestore = Boolean(documentData.canRestore);
		this.state.canHardDelete = Boolean(documentData.canHardDelete);
		this.state.sharedAccess = Boolean(documentData.sharedAccess);
		this.state.title = String(documentData.title || '');
		this.state.titleDraft = this.state.title;
		this.state.content = this.resolveDocumentContent(documentData);
		// [#6] Base snapshot for the views widget — null falls back to its own getViews call.
		this.state.initialViews = Type.isPlainObject(documentData.views) ? documentData.views : null;
		// [#2] Bootstrap snapshot for the activity-line chip — already normalized upstream in
		// note.app's route-document-resolver.js (or null if the backend has nothing to report yet).
		this.state.lastChange = Type.isPlainObject(documentData.lastChange) ? documentData.lastChange : null;
		// [P8.T5] ISO creation timestamp — spread from the resolver payload (route-document-resolver's
		// ...row). Used for the chip's "Created …" fallback when there is no last-change info.
		this.state.createdAt = typeof documentData.createdAt === 'string' && documentData.createdAt !== ''
			? documentData.createdAt
			: null;
		// Bell state — null falls back to the bell's own getState call on mount.
		this.state.initialSubscription = Type.isPlainObject(documentData.subscription) ? documentData.subscription : null;
		const collaborationContext = extractCollaborationContext(documentData);
		if (!this.state.canEdit || this.state.isArchived || this.state.isTrashed)
		{
			collaborationContext.readOnly = true;
		}
		this.applyCollaborationContext(collaborationContext);
	}

	applyDocumentPreview(preview: mixed): void
	{
		if (!Type.isPlainObject(preview))
		{
			return;
		}

		const previewTitle = String(preview.title ?? '');
		if (Type.isStringFilled(previewTitle))
		{
			this.state.title = previewTitle;
			this.state.titleDraft = previewTitle;
		}

		const previewCollectionId = Number(preview.collectionId ?? 0);
		if (Number.isInteger(previewCollectionId) && previewCollectionId > 0)
		{
			this.state.collectionId = previewCollectionId;
			this.state.collectionTitle = String(preview.collectionTitle ?? '');
		}

		if (typeof preview.isArchived === 'boolean')
		{
			this.state.isArchived = preview.isArchived;
		}

		if (Array.isArray(preview.ancestors) && preview.ancestors.length > 0)
		{
			this.state.ancestors = preview.ancestors.map((ancestor) => ({
				id: Number(ancestor?.id) || 0,
				title: String(ancestor?.title ?? ''),
			})).filter((ancestor) => ancestor.id > 0);
		}
	}

	resetStateBeforeLoad(): void
	{
		this.providerLifecycle.destroy();
		this.state.isLoading = true;
		this.state.isSaving = false;
		this.state.mode = 'view';
		this.state.collectionTitle = '';
		this.state.ancestors = [];
		this.state.canEdit = false;
		this.state.canEditCollection = false;
		this.state.canManagePermissions = false;
		this.state.isMain = false;
		this.state.isArchived = false;
		this.state.archivedAt = null;
		this.state.isTrashed = false;
		this.state.recycleBinId = null;
		this.state.trashedAt = null;
		this.state.isOrphan = false;
		this.state.canRestore = false;
		this.state.canHardDelete = false;
		this.state.sharedAccess = false;
		this.state.readOnly = false;
		this.state.currentUser = {};
		this.state.initialViews = null;
		this.state.lastChange = null;
		this.state.createdAt = null;
		this.state.initialSubscription = null;
		this.editorMount.unmount();
	}

	async applyRouteDocumentContext(routeContext: mixed): Promise<void>
	{
		const status = String(routeContext?.status || '');
		if (status === 'loading')
		{
			this.providerLifecycle.destroy();
			this.state.loadRequestId += 1;
			this.state.isLoading = true;
			// Drop previous doc identity so the header renders the loader in place of the stale title.
			this.state.title = '';
			this.state.titleDraft = '';
			this.state.collectionId = 0;
			this.state.collectionTitle = '';
			this.state.ancestors = [];
			this.state.isArchived = false;
			this.applyDocumentPreview(routeContext?.preview);

			return;
		}

		const currentRequestId = this.state.loadRequestId + 1;
		this.state.loadRequestId = currentRequestId;
		this.resetStateBeforeLoad();

		if (status === 'idle' && Number(this.getDocumentId()) > 0 && Number(routeContext?.docId || 0) <= 0)
		{
			return;
		}

		if (status === 'ready' && Type.isPlainObject(routeContext?.document))
		{
			const shouldAutoEdit = Boolean(routeContext?.autoEdit);
			const isMdFormat = routeContext.document.contentFormat === 'md';

			this.applyLoadedDocument(routeContext.document);

			if (!isMdFormat)
			{
				const doc = routeContext.document;
				const collaboration = doc?.collaboration ?? {};
				const providerData = {
					yjsState: doc?.yjsState ?? null,
					markdown: doc?.markdown ?? null,
					patches: collaboration.patches ?? [],
					lastPatchId: collaboration.lastPatchId ?? null,
				};
				await this.providerLifecycle.initialize(
					Number(this.getDocumentId()),
					this.state.currentUser,
					providerData,
				);
				this.providerLifecycle.startIdleTracking();
			}

			await this.nextTick();
			if (currentRequestId !== this.state.loadRequestId)
			{
				return;
			}

			await this.#mountEditorWithContext(false);
			this.state.isLoading = false;

			if (!isMdFormat && this.providerLifecycle.provider)
			{
				this.providerLifecycle.startCompaction();
			}

			// Md genesis remounts the editor, so it must run BEFORE entering edit mode: otherwise the
			// toolbar flashes in and vanishes right after a drag-and-drop import. The remount itself
			// now carries the current mode over (see convertAndStartCollaboration), so a mode entered
			// while genesis is in flight survives it.
			if (isMdFormat)
			{
				await this.convertAndStartCollaboration(routeContext.document);
				if (currentRequestId !== this.state.loadRequestId)
				{
					return;
				}
			}

			if (shouldAutoEdit && this.canEdit())
			{
				// A new document is named first: the title owns the focus here, so edit mode must not
				// grab the body (see enterEditMode's focusContent).
				await this.enterEditMode({ focusContent: false });
				await this.nextTick();
				this.editorMount.focusTitleAndSelectAll();
			}

			return;
		}

		// 'error' / 'not_found' statuses are surfaced by pages/document-page.js as a single toast + redirect.
		this.state.isLoading = false;
	}

	async scrollToAnchor(hash: mixed): Promise<void>
	{
		const slug = String(hash ?? '').replace(/^#/, '').trim();
		if (slug === '')
		{
			return;
		}

		const editor = this.editorMount.vm?.editor;
		const editorRoot = editor?.view?.dom;
		if (!editor || !(editorRoot instanceof HTMLElement))
		{
			return;
		}

		// Reveal the target if it sits inside one or more collapsed sections.
		this.#expandAncestorsForSlug(editor, slug);

		await this.nextTick();

		// `slug` comes straight from the URL hash, so it may contain characters
		// (`"`, `]`, `\`) that make an `[id="..."]` selector throw a SyntaxError.
		// CSS.escape keeps the lookup a safe no-match instead of an exception.
		const target = editorRoot.querySelector(`#${CSS.escape(slug)}`);
		if (!(target instanceof HTMLElement))
		{
			return;
		}

		// Desktop: a bounded overflow:auto element (.content) is the scrollport. Mobile: the page
		// scrolls the native viewport, so #findScrollContainer returns null and we align the viewport
		// scroller instead. Both paths reuse the same room/align/pin logic so the heading lands under
		// the sticky actions bar / fixed mobile header (reservedTop), not at raw viewport top 0.
		const scroller = this.#findScrollContainer(target) ?? (document.scrollingElement || document.documentElement);
		if (!(scroller instanceof HTMLElement))
		{
			target.scrollIntoView({ block: 'start', behavior: this.#getAnchorScrollBehavior() });

			return;
		}

		// Extend the scrollable area only as much as needed for this specific
		// target. Documents without anchor navigation keep their natural height
		// - no permanent empty void at the bottom.
		this.#ensureRoomToScrollTargetToTop(scroller, target);

		// Initial alignment is smooth (unless the user prefers reduced motion);
		// every later `realign` inside #keepTargetPinned stays 'auto' - see there.
		this.#alignTargetToTop(scroller, target, this.#getAnchorScrollBehavior());

		// Images above the target may still load later (browser prefetch, user
		// scrolls up). Keep the target visually pinned by re-aligning inside the
		// ResizeObserver callback, which fires after layout but before paint -
		// so the heading never drifts away on screen.
		this.#keepTargetPinned(scroller, target, editorRoot);
	}

	#computeReservedTop(scrollContainer: HTMLElement): { containerTop: number, reservedTop: number }
	{
		const containerRect = scrollContainer.getBoundingClientRect();

		const stickyBar = scrollContainer.querySelector('.note-page-document-actions');
		const stickyOffset = stickyBar instanceof HTMLElement
			? stickyBar.getBoundingClientRect().height
			: 0;

		const pageHeader = document.querySelector('.note-page-header');
		const headerOverlayOffset = pageHeader instanceof HTMLElement
			&& getComputedStyle(pageHeader).position === 'fixed'
			? pageHeader.getBoundingClientRect().height
			: 0;

		return {
			containerTop: containerRect.top,
			reservedTop: Math.max(containerRect.top + stickyOffset, headerOverlayOffset),
		};
	}

	#getAnchorScrollBehavior(): 'smooth' | 'auto'
	{
		const prefersReducedMotion = typeof window.matchMedia === 'function'
			&& window.matchMedia('(prefers-reduced-motion: reduce)').matches;

		return prefersReducedMotion ? 'auto' : 'smooth';
	}

	#alignTargetToTop(scrollContainer: HTMLElement, target: HTMLElement, behavior: 'smooth' | 'auto' = 'auto'): void
	{
		// Land the heading where the document title normally sits - flush against
		// the sticky page actions bar (plus the mobile fixed page header).
		const { reservedTop } = this.#computeReservedTop(scrollContainer);
		const delta = target.getBoundingClientRect().top - reservedTop;

		scrollContainer.scrollTo({
			top: scrollContainer.scrollTop + delta,
			behavior,
		});
	}

	#ensureRoomToScrollTargetToTop(scrollContainer: HTMLElement, target: HTMLElement): void
	{
		const { reservedTop } = this.#computeReservedTop(scrollContainer);
		const desiredScrollTop = scrollContainer.scrollTop
			+ (target.getBoundingClientRect().top - reservedTop);
		const missing = desiredScrollTop + scrollContainer.clientHeight - scrollContainer.scrollHeight;
		if (missing <= 0)
		{
			return;
		}

		const docContent = scrollContainer.querySelector('.note-editor-document-content');
		if (!(docContent instanceof HTMLElement))
		{
			return;
		}

		// Pad just enough - plus a small buffer - and accumulate across repeated
		// in-document anchor jumps. The padding is inline, so it vanishes with
		// the component when the user navigates to another document.
		const current = parseFloat(docContent.style.paddingBottom) || 0;
		docContent.style.paddingBottom = `${current + missing + 16}px`;
	}

	#keepTargetPinned(scrollContainer: HTMLElement, target: HTMLElement, editorRoot: HTMLElement): void
	{
		// Cancel a previous pinning session: rapidly jumping between anchors must
		// not leave an old session that re-aligns to a stale target for up to 5s.
		this.anchorPinCleanup?.();

		let active = true;
		let timerId = null;
		const cleanups = [];

		const realign = () => {
			if (!active)
			{
				return;
			}

			// Re-align synchronously so the same paint that shows the new image
			// also shows the corrected scroll position - no visible jump.
			this.#ensureRoomToScrollTargetToTop(scrollContainer, target);
			this.#alignTargetToTop(scrollContainer, target);
		};

		// Image `load` events don't bubble, but a capture-phase listener on the
		// editor root still receives them - including from Vue NodeViews that
		// mount their <img> after the initial scroll. This is the most direct
		// signal for layout shifts caused by late-loading images above the target.
		const onLoadCapture = (event) => {
			const img = event.target;
			if (!(img instanceof HTMLImageElement))
			{
				return;
			}
			if (!(target.compareDocumentPosition(img) & Node.DOCUMENT_POSITION_PRECEDING))
			{
				return;
			}
			realign();
		};
		editorRoot.addEventListener('load', onLoadCapture, { capture: true });
		cleanups.push(() => editorRoot.removeEventListener('load', onLoadCapture, { capture: true }));

		// ResizeObserver as a fallback for anything else that resizes the editor
		// (videos, web fonts, late NodeView mounting, ...).
		// ResizeObserver always fires once on observe() with the current size (no real change);
		// that spurious 'auto' realign would clobber the smooth scroll scrollToAnchor just started.
		let skipInitialResize = true;
		const observer = new ResizeObserver(() => {
			if (skipInitialResize)
			{
				skipInitialResize = false;

				return;
			}
			realign();
		});
		observer.observe(editorRoot);
		cleanups.push(() => observer.disconnect());

		const stop = () => {
			if (!active)
			{
				return;
			}
			active = false;
			if (this.anchorPinCleanup === stop)
			{
				this.anchorPinCleanup = null;
			}
			if (timerId !== null)
			{
				clearTimeout(timerId);
				timerId = null;
			}
			cleanups.forEach((fn) => fn());
		};

		this.anchorPinCleanup = stop;

		// Stop pinning the moment the user takes scroll into their own hands.
		// Listening for input events distinguishes user gestures from passive
		// scroll anchoring that browsers may apply on their own.
		scrollContainer.addEventListener('wheel', stop, { passive: true, once: true });
		scrollContainer.addEventListener('touchstart', stop, { passive: true, once: true });
		scrollContainer.addEventListener('pointerdown', stop, { passive: true, once: true });
		document.addEventListener('keydown', stop, { passive: true, once: true });
		cleanups.push(() => {
			scrollContainer.removeEventListener('wheel', stop);
			scrollContainer.removeEventListener('touchstart', stop);
			scrollContainer.removeEventListener('pointerdown', stop);
			document.removeEventListener('keydown', stop);
		});

		timerId = setTimeout(stop, 5000);
	}

	#findScrollContainer(el: HTMLElement): HTMLElement | null
	{
		let parent = el.parentElement;
		while (parent)
		{
			const style = getComputedStyle(parent);
			const overflowY = style.overflowY;
			// Don't gate on current overflow: a short document hasn't overflowed
			// yet, but #ensureRoomToScrollTargetToTop pads it so a bottom anchor
			// can still be aligned to the top. The scrollable ancestor is defined
			// by its overflow style, not by whether it happens to overflow now.
			if (overflowY === 'auto' || overflowY === 'scroll')
			{
				// On mobile the height chain is `height:auto` and the page scrolls the native
				// viewport, yet <body> still computes overflow-y:auto (mobile.css's overflow-x:hidden
				// coerces overflow-y to auto). Such a match isn't a real inner scrollport -
				// body.scrollTo() is a no-op - so treat it as "use the window" (return null; the
				// caller falls back to the viewport scroller).
				if (parent === document.body || parent === document.documentElement)
				{
					return null;
				}

				return parent;
			}
			parent = parent.parentElement;
		}

		return null;
	}

	#expandAncestorsForSlug(editor: Object, slug: string): void
	{
		const entries = computeHeadingEntries(editor.state.doc);
		const targetEntry = entries.find((entry) => entry.slug === slug);
		if (!targetEntry)
		{
			return;
		}

		const targetPos = targetEntry.pos;
		const docSize = editor.state.doc.content.size;
		const positionsToExpand = [];

		for (let i = 0; i < entries.length; i++)
		{
			const entry = entries[i];
			// Plain headings (table, blockquote, callout) neither collapse anything
			// nor terminate a range - same rules the collapse mask follows (see
			// heading-anchor-plugin).
			if (!entry.collapsed || entry.plain || entry.pos >= targetPos)
			{
				continue;
			}

			let rangeEnd = docSize;
			for (let j = i + 1; j < entries.length; j++)
			{
				if (!entries[j].plain && entries[j].level <= entry.level)
				{
					rangeEnd = entries[j].pos;
					break;
				}
			}

			if (targetPos < rangeEnd)
			{
				positionsToExpand.push(entry.pos);
			}
		}

		if (positionsToExpand.length === 0)
		{
			return;
		}

		// Edit mode: expanding is a deliberate change the user is allowed to make
		// and persist. Batch every ancestor into a single transaction so the
		// decoration set and editor are reconciled once, not once per level.
		if (editor.isEditable)
		{
			const tr = editor.state.tr;
			for (const pos of positionsToExpand)
			{
				const node = tr.doc.nodeAt(pos);
				if (node && node.attrs?.collapsed)
				{
					tr.setNodeMarkup(pos, undefined, { ...node.attrs, collapsed: false });
				}
			}

			if (tr.docChanged)
			{
				editor.view.dispatch(tr);
			}

			return;
		}

		// View mode: surfacing an anchor target must NOT mutate or persist the
		// shared document. A meta-only transaction (no document steps) tells the
		// anchor plugin to drop the collapse mask locally - FlushManager never
		// sees a non-remote update, so nothing is saved for read-only viewers.
		const tr = editor.state.tr;
		tr.setMeta(headingAnchorPluginKey, { reveal: positionsToExpand });
		tr.setMeta('addToHistory', false);
		editor.view.dispatch(tr);
	}

	/**
	 * `focusContent: false` keeps the caret where the caller wants it. Needed by the autoEdit path
	 * of a freshly created document, whose focus target is the title, not the body: tiptap's focus
	 * command lands through requestAnimationFrame, so a body focus started here would win a frame
	 * AFTER focusTitleAndSelectAll() and steal the title away.
	 */
	async enterEditMode({ focusContent = true }: { focusContent?: boolean } = {}): Promise<void>
	{
		if (this.state.isLoading || this.state.isSaving || this.isEditMode() || !this.canEdit())
		{
			return;
		}

		if (this.#isEditingLocked())
		{
			return;
		}

		this.state.mode = 'edit';
		this.state.titleDraft = this.state.title;
		this.providerLifecycle.setMode('edit');

		if (!this.editorMount.isMounted())
		{
			await this.#mountEditorWithContext(true);
			if (focusContent)
			{
				await this.#focusEditorContent();
			}

			return;
		}

		this.#applyEditorState();
		if (focusContent)
		{
			await this.#focusEditorContent();
		}
	}

	async #focusEditorContent(): Promise<void>
	{
		// A11Y (WCAG 2.4.3 Focus Order): entering edit mode must move focus into the editor.
		// The edit-trigger button unmounts on the mode flip, so without this focus falls back to
		// <body>. The embed hides the title, so land the caret at the start of the document body.
		await this.nextTick();
		this.editorMount.vm?.editor?.commands?.focus?.('start');
	}

	#isEditorContentEmpty(): boolean
	{
		const editor = this.editorMount.vm?.editor;

		return editor ? Boolean(editor.isEmpty) : true;
	}

	async finishEdit(): Promise<void>
	{
		if (!this.isEditMode() || this.state.isSaving)
		{
			return;
		}

		if (this.providerLifecycle.provider)
		{
			this.providerLifecycle.provider.clearCursor();
		}

		this.state.mode = 'view';
		this.state.titleDraft = this.state.title;
		this.providerLifecycle.setMode('view');

		if (!this.editorMount.isMounted())
		{
			await this.#mountEditorWithContext(false);

			return;
		}

		this.#applyEditorState();
	}

	async cancelEdit(): Promise<void>
	{
		return this.finishEdit();
	}

	// Replaces the entire document content from a user-picked `.md` file. Gate duplicates the
	// menu-item visibility check (defence in depth) and guarantees edit mode is entered before
	// resolving the editor instance, since entering edit mode may remount it.
	async importMarkdown(file: File): Promise<{ degraded: boolean, droppedCount: number }>
	{
		if (!this.canEdit() || this.state.isArchived || this.state.isTrashed)
		{
			throw new Error('Document is not editable');
		}

		if (!this.isEditMode())
		{
			await this.enterEditMode();
		}

		const editor = this.editorMount.vm?.editor;
		if (!editor)
		{
			throw new Error('Editor is not mounted');
		}

		return applyImportedContent(editor, file);
	}

	async saveDocumentAction(): Promise<void>
	{
		if (!this.isEditMode() || this.state.isSaving || this.state.isLoading || !this.canEdit())
		{
			return;
		}

		const title = String(this.state.titleDraft || '').trim();
		if (!title)
		{
			showErrorToast(this.messages.titleRequired);

			return;
		}

		const markdown = this.editorMount.readData();
		if (!markdown)
		{
			showErrorToast(this.messages.saveError);

			return;
		}

		this.state.isSaving = true;

		try
		{
			await saveDocument({
				documentId: Number(this.getDocumentId()),
				title,
				markdown,
				state: this.state,
			});
			this.state.mode = 'view';

			if (!this.editorMount.isMounted())
			{
				await this.#mountEditorWithContext(false);
			}
			this.#applyEditorState();
		}
		catch (error)
		{
			if (this.#isTrashedError(error))
			{
				this.#handleTrashedDuringEdit(error);

				return;
			}
			showErrorToast(extractErrorMessage(error, this.messages.saveError));
		}
		finally
		{
			this.state.isSaving = false;
		}
	}

	#isTrashedError(error: mixed): boolean
	{
		if (!Type.isPlainObject(error))
		{
			return false;
		}

		const errors = Array.isArray(error?.errors) ? error.errors : [];
		for (const item of errors)
		{
			if (Type.isPlainObject(item) && String(item?.code || '') === 'DOCUMENT_TRASHED')
			{
				return true;
			}
		}

		return false;
	}

	#handleTrashedDuringEdit(error: mixed): void
	{
		this.state.isTrashed = true;
		this.state.canEdit = false;
		showErrorToast(extractErrorMessage(error, this.messages.saveError));
		this.#applyEditorState();
	}

	async renameTitleFromEditor(newTitle: string): Promise<void>
	{
		const documentId = Number(this.getDocumentId());
		if (documentId <= 0 || !newTitle)
		{
			return;
		}

		try
		{
			await ajax.runAction('note.infrastructure.DocumentController.update', {
				data: {
					id: documentId,
					title: newTitle,
				},
			});

			this.state.title = newTitle;
			this.state.titleDraft = newTitle;

			EventEmitter.emit(NoteEvent.DOCUMENT_RENAMED, new BaseEvent({
				data: {
					id: documentId,
					title: newTitle,
					collectionId: Number(this.state.collectionId),
				},
			}));
		}
		catch
		{
			// Silently ignore - the title in the editor stays as typed
		}
	}

	scheduleCapabilityRefresh({ immediate = false, silentRevoke = false }: { immediate?: boolean, silentRevoke?: boolean } = {}): void
	{
		if (this.capabilityRefreshTimer)
		{
			clearTimeout(this.capabilityRefreshTimer);
			this.capabilityRefreshTimer = null;
		}

		if (silentRevoke)
		{
			this.silentAccessRevoke = true;
		}

		// Lifecycle-driven re-checks resolve the banner-vs-redirect verdict synchronously
		// (no jitter) so a lost-access user is redirected without a recyclebin/archive flash.
		if (immediate)
		{
			void this.#fetchAndApplyCapabilities();

			return;
		}

		const delay = CAPABILITY_REFRESH_MIN_MS + Math.floor(Math.random() * CAPABILITY_REFRESH_JITTER_MS);
		this.capabilityRefreshTimer = setTimeout(() => {
			this.capabilityRefreshTimer = null;
			void this.#fetchAndApplyCapabilities();
		}, delay);
	}

	async #fetchAndApplyCapabilities(): Promise<void>
	{
		const documentId = Number(this.getDocumentId());
		if (!Number.isInteger(documentId) || documentId <= 0)
		{
			return;
		}

		try
		{
			const response = await ajax.runAction('note.infrastructure.DocumentController.getMyAccess', {
				data: { id: documentId },
			});
			const access = response?.data ?? null;
			if (!Type.isPlainObject(access))
			{
				return;
			}

			if (!access.canView)
			{
				this.#handleAccessRevoked();

				return;
			}

			// Access retained - clear any pending lifecycle suppression so a later genuine revoke toasts.
			this.silentAccessRevoke = false;

			const wasInEditMode = this.isEditMode();
			const hadEditRights = Boolean(this.state.canEdit);
			const nextCanEdit = Boolean(access.canEdit);

			this.state.canEdit = nextCanEdit;
			this.state.canEditCollection = Boolean(access.canViewCollection) && Boolean(access.canEditCollection);
			this.state.canManagePermissions = Boolean(access.canManagePermissions);
			this.state.sharedAccess = Boolean(access.sharedAccess);

			// Trash-bookkeeping refetch path: when a cascade COLLECTION_DELETE arrived without
			// a map (requestRefetch), this is how the editor learns its recycleBinId so the
			// in-place restore button is wired.
			const remoteRecycleBinId = Number(access.recycleBinId);
			this.state.recycleBinId = Number.isFinite(remoteRecycleBinId) && remoteRecycleBinId > 0
				? remoteRecycleBinId
				: null;
			this.state.trashedAt = typeof access.trashedAt === 'string' && access.trashedAt !== ''
				? access.trashedAt
				: null;
			// Without these the more-menu's "Restore" / "Delete forever" items stay hidden
			// after a push-driven mode flip - they read state.canRestore/canHardDelete imperatively.
			this.state.canRestore = Boolean(access.canRestore);
			this.state.canHardDelete = Boolean(access.canHardDelete);
			this.state.isOrphan = Boolean(access.isOrphan);
			if (Number.isInteger(Number(access.collectionId)) && Number(access.collectionId) > 0)
			{
				const previousCollectionId = Number(this.state.collectionId) || 0;
				const nextCollectionId = Number(access.collectionId);
				this.state.collectionId = nextCollectionId;
				// documentMove flips state.collectionId - re-extend pull watch on the new
				// collection so cascade/ACL pushes land on this tab.
				if (nextCollectionId !== previousCollectionId)
				{
					const provider = this.providerLifecycle.provider;
					if (provider && typeof provider.refreshCollectionWatch === 'function')
					{
						provider.collectionId = nextCollectionId;
						provider.refreshCollectionWatch();
					}
				}
			}

			// EDIT -> VIEW downgrade: yank the user out of edit mode, lock the mount.
			if (hadEditRights && !nextCanEdit)
			{
				this.#handleEditDowngraded(wasInEditMode);
			}

			// VIEW -> EDIT upgrade: unlock writes so the user can re-enter edit-mode via the header button.
			if (!hadEditRights && nextCanEdit)
			{
				this.#handleEditUpgraded();
			}
		}
		catch
		{
			// Non-critical: background capability refresh failed; retried on the next tick.
		}
	}

	#handleEditDowngraded(wasInEditMode: boolean): void
	{
		this.#applyEditorState();

		if (wasInEditMode)
		{
			this.#showLifecycleToast(this.messages?.editRevokedRemote);
		}
	}

	#handleEditUpgraded(): void
	{
		this.#applyEditorState();
	}

	#handleLifecycleChange(reason: string): void
	{
		if (reason === 'restored')
		{
			this.providerLifecycle.startCompaction();
			// Capabilities may have shifted while the doc was archived/trashed - refetch to settle canEdit.
			this.scheduleCapabilityRefresh();
		}
		else if (reason === 'archived' || reason === 'trashed')
		{
			this.providerLifecycle.stopCompaction();
			// Trash/archive may strip access (e.g. collection delete cascade). Re-check now:
			// access kept -> stay on the recyclebin/archive banner, lost -> redirect, mirroring reload.
			// The lifecycle toast already explains the removal, so the revoke path stays silent.
			this.scheduleCapabilityRefresh({ immediate: true, silentRevoke: true });
		}

		this.#applyEditorState();
	}

	#isEditingLocked(): boolean
	{
		return Boolean(this.state.isArchived)
			|| Boolean(this.state.isTrashed)
			|| Boolean(this.state.recycleBinId)
			|| !this.state.canEdit;
	}

	// Single source of truth for editor UI state - recomputed from `state`, applied to
	// the mounted Vue editor and Yjs provider. All lifecycle / ACL handlers funnel here.
	#applyEditorState(): void
	{
		const locked = this.#isEditingLocked();

		if (locked && this.state.mode === 'edit')
		{
			this.state.mode = 'view';
			this.state.titleDraft = this.state.title;
		}

		this.state.readOnly = locked;

		const editable = this.state.mode === 'edit' && !locked;
		const showToolbar = editable;

		if (this.editorMount.isMounted())
		{
			this.editorMount.setEditable(editable);
			this.editorMount.setShowToolbar(showToolbar);
		}

		const provider = this.providerLifecycle.provider;
		if (provider)
		{
			if (locked)
			{
				provider.freezeWrites();
			}
			else
			{
				provider.unfreezeWrites();
			}
		}

		// Presence action reflects the real editable state (a lock forces 'view' even if mode is edit).
		this.providerLifecycle.setMode(editable ? 'edit' : 'view');
	}

	// [P1.T5 restore flow, SDD 455-468] Exposes the periodic auto-compact path (see
	// provider-lifecycle.js#startCompaction / compact-manager.js) for an on-demand call —
	// the client always compacts the pending patch window right before a version restore.
	async compactBeforeRestore(): Promise<void>
	{
		const provider = this.providerLifecycle.provider;
		if (!provider)
		{
			return;
		}

		await provider.compact(() => this.editorMount.readMarkdown());
	}

	// [#11/NEW-A rework] Bridges document-page.js's version-preview flow into the isolated
	// editor Vue app (EditorMount) — the caller (document-page.js) owns fetching the version
	// markdown (HistoryApi.getVersion) and the restore/compact/409-retry flow (SDD P1.T2); this
	// controller only pushes the resulting state across the createApp() boundary.
	showVersionPreview({ loading = false, markdown = null, meta = null, error = false, highlight = null, baseMarkdown = null }: {
		loading?: boolean,
		markdown?: string | null,
		meta?: Object | null,
		error?: boolean,
		highlight?: boolean | null,
		baseMarkdown?: string | null,
	} = {}): void
	{
		this.editorMount.setPreview({ loading, markdown, meta, error, highlight, baseMarkdown });
	}

	hideVersionPreview(): void
	{
		this.editorMount.clearPreview();
	}

	scrollToParticipant(userId: number): void
	{
		const id = Number(userId);
		if (!Number.isFinite(id) || id <= 0)
		{
			return;
		}

		const root = document.getElementById(this.state.editorMountId) ?? document;
		const caret = root.querySelector(`.collaboration-cursor__caret[data-user-id="${id}"]`);
		if (caret)
		{
			caret.scrollIntoView({ behavior: 'smooth', block: 'center' });
		}
	}

	#showLifecycleToast(content: ?string): void
	{
		if (!Type.isStringFilled(content))
		{
			return;
		}

		const center = BX?.UI?.Notification?.Center;
		if (center && typeof center.notify === 'function')
		{
			center.notify({
				content,
				position: 'top-right',
				autoHideDelay: 4000,
			});
		}
	}

	#handleAccessRevoked(): void
	{
		this.providerLifecycle.freezeForLostAccess();
		this.state.canEdit = false;
		this.state.canEditCollection = false;
		this.state.canManagePermissions = false;
		this.#applyEditorState();
		if (!this.silentAccessRevoke)
		{
			this.#showLifecycleToast(this.messages?.accessRevokedRemote);
		}
		this.silentAccessRevoke = false;

		if (this.onAccessRevoked)
		{
			this.onAccessRevoked({ documentId: Number(this.getDocumentId()) || 0 });
		}
	}

	destroy(): void
	{
		if (this.capabilityRefreshTimer)
		{
			clearTimeout(this.capabilityRefreshTimer);
			this.capabilityRefreshTimer = null;
		}

		this.providerLifecycle.destroy();
		this.editorMount.unmount();

		if (this.handleDocRenamed)
		{
			EventEmitter.unsubscribe(NoteEvent.DOCUMENT_RENAMED, this.handleDocRenamed);
			this.handleDocRenamed = null;
		}

		if (this.handleCollectionRenamed)
		{
			EventEmitter.unsubscribe(NoteEvent.COLLECTION_RENAMED, this.handleCollectionRenamed);
			this.handleCollectionRenamed = null;
		}

		if (this.handlePullEvent)
		{
			EventEmitter.unsubscribe(NoteEvent.PULL_EVENT, this.handlePullEvent);
			this.handlePullEvent = null;
		}
	}

	async #mountEditorWithContext(editable: boolean): Promise<boolean>
	{
		const mounted = await this.editorMount.mount(editable, {
			provider: this.providerLifecycle.provider,
			currentUser: this.state.currentUser,
			readOnly: this.state.readOnly,
			title: this.state.title,
			initialViews: this.state.initialViews,
			lastChange: this.state.lastChange,
			createdAt: this.state.createdAt,
			initialSubscription: this.state.initialSubscription,
			historyEnabled: this.historyEnabled,
			notificationsEnabled: this.notificationsEnabled,
			showActivityLine: this.showActivityLine,
			onRenameTitle: this.handleTitleRename,
			onOpenInternalLink: this.onOpenInternalLink,
			onMentionClick: this.onMentionClick,
			onOpenHistory: this.onOpenHistory,
		});

		// A fresh editor instance is created on every mount; wire live emptiness reporting to it.
		// The listener is dropped when the editor is destroyed on unmount, so no manual off().
		if (mounted && this.notifyContentEmpty)
		{
			this.editorMount.vm?.editor?.on('update', this.handleEditorContentChange);
			this.notifyContentEmpty(this.#isEditorContentEmpty());
		}

		return mounted;
	}
}

export function createDocumentFeature(options)
{
	const messages = createDocumentMessages();
	const controller = new DocumentFeatureController({
		...options,
		messages,
	});

	return {
		messages,
		isEditMode: () => controller.isEditMode(),
		canEdit: () => controller.canEdit(),
		isMain: () => Boolean(controller.state.isMain),
		getDocumentTitle: () => controller.getDocumentTitle(),
		headerDocumentTitle: () => controller.headerDocumentTitle(),
		collectionLabel: () => controller.collectionLabel(),
		applyRouteDocumentContext: (context) => controller.applyRouteDocumentContext(context),
		enterEditMode: () => controller.enterEditMode(),
		cancelEdit: () => controller.cancelEdit(),
		finishEdit: () => controller.finishEdit(),
		saveDocument: () => controller.saveDocumentAction(),
		getEditorMarkdown: () => controller.editorMount.readMarkdown(),
		importMarkdown: (file) => controller.importMarkdown(file),
		getExportMarkdown: (mode) => controller.editorMount.exportMarkdown(mode),
		hasAttachments: () => controller.editorMount.hasAttachments(),
		scrollToAnchor: (hash) => controller.scrollToAnchor(hash),
		compactBeforeRestore: () => controller.compactBeforeRestore(),
		showVersionPreview: (payload) => controller.showVersionPreview(payload),
		hideVersionPreview: () => controller.hideVersionPreview(),
		scrollToParticipant: (userId) => controller.scrollToParticipant(userId),
		destroy: () => controller.destroy(),
	};
}
