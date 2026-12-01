import { Event, Loc, Tag, Text, Type } from 'main.core';
import { EventEmitter } from 'main.core.events';
import { BitrixVue, reactive, watchEffect } from 'ui.vue3';
import { createSidebarFeature, DialogService, NoteEvent } from 'note.sidebar';
import { openOrphanRestorePopup, RecycleBinService } from 'note.recyclebin';
import { getNoteClient, setPublicScope, setRefusalHandler } from 'note.client';
import { NoteTheme, NoteThemeContext } from 'note.ui.theme-context';
import { NoteBridgeEvent, NoteMobileBridge } from 'note.ui.mobile-bridge';
import { NoteAnalytics } from 'note.analytics';
import { notify, notifyError } from 'note.ui.notify';
import 'ui.notification';
import { AirButtonStyle, Button, ButtonSize } from 'ui.buttons';
import { Dialog } from 'ui.system.dialog';

import { NoteLayout } from '../layouts/note-layout';
import { createNoteRouter } from '../router/router';
import { createThemeApi } from '../services/theme-api';
import { LocalPreferences } from '../services/local-preferences';
import {
	isPublicMode as readPublicModeOption,
	PUBLIC_MODE_INJECT_KEY,
	resolveRouterBase,
	ROUTER_BASE_INJECT_KEY,
} from '../public/public-mode';
import { PasswordDialog } from '../public/password-dialog';
import { ACCESS_PROBE_ACTION, PublicRefusalRouter } from '../public/public-refusals';
import { showTreeTooLargeNotification } from '../public/tree-too-large-notification.ts';
import { PublicPullSubscription } from '../public/public-pull';
import { destroyAccessDeniedDialog } from '../public/access-denied-dialog';
import { createDocumentWidthApi } from '../services/document-width-api';
import {
	ROUTE_NAME_ARCHIVE,
	ROUTE_NAME_DOCUMENT,
	ROUTE_NAME_HOME,
	ROUTE_NAME_RECYCLE_BIN,
	ROUTE_NAME_SEARCH,
	ROUTE_NAME_SHARED,
	ROUTE_NAME_WORKSPACE,
} from '../router/routes';
import { NoteNavigationState } from './navigation-state';
import { RouteDocumentResolver } from './route-document-resolver';
import { DocumentLinkNavigation } from './document-link-navigation.ts';
import { showDocumentUnavailableNotification } from './document-unavailable-notification.ts';
import { redirectTariffBlockedRoute } from './tariff-block-route.ts';

// The width below which the layout turns mobile. One constant for the whole application: the same
// number decides the panel state and the note-mobile class, and the two must never disagree.
const MOBILE_LAYOUT_MAX_WIDTH = 640;

export class NoteApp
{
	#app: Object | null = null;
	#router: Object | null = null;
	#options: Object = {};
	#sidebarFeature: Object | null = null;
	#routeDocumentResolver: RouteDocumentResolver | null = null;
	#documentLinkNavigation: DocumentLinkNavigation | null = null;
	#routeDocumentContext: Object | null = null;
	#removeRouteAfterEach: (() => void) | null = null;
	#navigationState: NoteNavigationState | null = null;
	#removeNavigationAfterEach: (() => void) | null = null;
	#unsubscribeNavigationBack: (() => void) | null = null;
	#unsubscribeTheme: (() => void) | null = null;
	#routeSyncId: number = 0;
	// The address the last sync started from. The route can move while a sync is awaiting, and
	// during the boot there is no afterEach yet to report that move.
	#lastSyncedRouteKey: string = '';
	#initialCollections: Object | null = null;
	#hasInitialCollectionsHydration: boolean = false;
	#initialSidebarContext: Object | null = null;
	#hasInitialSidebarHydration: boolean = false;
	#isInitialRouteContextConsumed: boolean = false;
	#basePageTitle: string = '';
	#handleDocRenamed: Function | null = null;
	#handleCollectionRenamed: Function | null = null;
	#handleChildrenChanged: Function | null = null;
	#childrenWatchStop: Function | null = null;
	#documentActions: Object | null = null;
	#dialogService: DialogService = new DialogService();
	#lastKnownCollectionId: number = 0;
	#lastKnownCollectionTitle: string = '';
	#previousRouteName: string = '';
	#themeState: Object | null = null;
	#themeActions: Object | null = null;
	#themeRoot: Element | null = null;
	#documentWidthApi: Object | null = null;
	#documentWidthState: Object | null = null;
	#documentWidthActions: Object | null = null;
	#documentWidthRoot: Element | null = null;
	#tariffBlocked: boolean = false;
	// Read once from the mount options and never recomputed. The combat circuit has no such
	// option, so it stays false there.
	#isPublicMode: boolean = false;
	// Exists only in the public circuit - the combat one gets its subscription from the pull
	// prolog of the portal page.
	#publicPull: PublicPullSubscription | null = null;
	// Exists only while the public link asks for a password. One instance for the whole
	// circuit - the window raised on mount and the one raised by a refusal are the same window.
	#passwordDialog: PasswordDialog | null = null;
	// The resolvers of the requests the client interrupted and is holding until the password
	// is confirmed.
	#passwordWaiters: Array<(isConfirmed: boolean) => void> = [];
	#refusalRouter: PublicRefusalRouter | null = null;
	#themeApi: Object | null = null;
	#mobileLayoutQuery: Object | null = null;
	#handleMobileLayoutChange: Function | null = null;

	mount(target: string, options?: Object): NoteApp
	{
		if (!Type.isStringFilled(target))
		{
			throw new Error('Target selector is required');
		}

		this.destroy();
		this.#options = Type.isPlainObject(options) ? options : {};
		this.#tariffBlocked = Boolean(this.#options.tariffBlocked);
		this.#isPublicMode = readPublicModeOption(this.#options);
		// Before anything can make a request: the features created below and the bootstrap that
		// follows the mount must already be covered by the interception and by the scope of the link.
		this.#installPublicScope();
		this.#installPublicRefusalRouter();
		this.#themeApi = createThemeApi(this.#isPublicMode);
		this.#documentWidthApi = createDocumentWidthApi(this.#isPublicMode);
		this.#basePageTitle = this.#resolveCurrentPageTitle();
		this.#initialCollections = this.#extractInitialCollections(this.#options.initialCollections);
		this.#initialSidebarContext = this.#extractInitialSidebarContext(this.#options.initialSidebarContext);
		const sidebarOptions = this.#resolveSidebarOptions();
		const isMobileLayout = this.#isMobileLayout(this.#watchMobileLayout());
		this.#themeState = reactive({ theme: this.#resolveInitialTheme() });
		this.#themeActions = {
			state: this.#themeState,
			toggle: () => this.#toggleTheme(),
			set: (theme: string) => this.#setTheme(theme),
		};
		this.#documentWidthState = reactive({ fullWidth: this.#resolveInitialDocumentFullWidth() });
		this.#documentWidthActions = {
			state: this.#documentWidthState,
			toggle: () => this.#toggleDocumentWidth(),
		};
		this.#router = createNoteRouter({
			base: this.#options.routerBase,
			publicMode: this.#isPublicMode,
			publicCollectionId: this.#publicCollectionId(),
		});
		this.#checkRouterBase();
		this.#startNavigationTracking();
		this.#startShellTracking();
		this.#routeDocumentResolver = new RouteDocumentResolver({
			publicMode: this.#isPublicMode,
			collectionId: this.#publicCollectionId(),
		});
		this.#documentLinkNavigation = new DocumentLinkNavigation({
			resolver: this.#routeDocumentResolver,
			chooseFullContext: (documentId) => !this.#isDocumentLoadedInSidebar(documentId),
			push: (route) => this.#router.push(route),
			notifyUnavailable: () => showDocumentUnavailableNotification(),
			reportViewed: () => NoteAnalytics.documentViewed('document'),
		});
		this.#routeDocumentContext = reactive(this.#createRouteDocumentContext());
		this.#sidebarFeature = createSidebarFeature({
			router: this.#router,
			emitAction: (name, payload) => this.#emitAction(name, payload),
			getRouteDocumentContext: () => this.#routeDocumentContext,
			reloadRouteDocumentContext: async () => {
				await this.#syncRouteState(false, true);
			},
			routeNames: {
				home: ROUTE_NAME_HOME,
				document: ROUTE_NAME_DOCUMENT,
				search: ROUTE_NAME_SEARCH,
				shared: ROUTE_NAME_SHARED,
				archive: ROUTE_NAME_ARCHIVE,
				recyclebin: ROUTE_NAME_RECYCLE_BIN,
				workspace: ROUTE_NAME_WORKSPACE,
			},
			sidebarOptions,
			// First page of the favorites block, server-rendered with the collections. Handed to
			// the feature rather than hydrated afterwards: the feature reads the first page itself the
			// moment it is created, and a payload arriving later would come after that request.
			initialFavorites: this.#extractInitialFavorites(this.#options.initialFavorites),
			// DTO-02, the same server pass the first page comes from: whether the user follows anything
			// at all. Without it the section hides with the favorites empty and the notifications mode
			// is out of reach.
			hasSubscriptions: Boolean(this.#options.hasSubscriptions),
			isMobile: isMobileLayout,
			notificationsEnabled: Boolean(this.#options.notificationsEnabled),
			// The visitor's panel state has nowhere to go on the portal: no account, no CUserOptions.
			persistSidebarState: this.#isPublicMode
				? (state) => LocalPreferences.saveSidebarState(state)
				: null,
			publicMode: this.#isPublicMode,
		});

		this.#documentActions = this.#createDocumentActions();

		// Live-mirror the open document's sidebar branch into the editor children-block.
		// Every create/rename/move/remove the store applies reaches the block without a
		// per-event re-sync — getChildren returns the reactive docsByParent array.
		this.#childrenWatchStop = watchEffect(() => {
			const ctx = this.#routeDocumentContext;
			if (!ctx || !this.#sidebarFeature)
			{
				return;
			}

			const docId = Number(ctx.docId);
			const shared = ctx.document?.sharedAccess === true;
			const collectionId = this.#branchCollectionId(ctx.document);
			if (!Number.isInteger(docId) || docId <= 0 || !Number.isInteger(collectionId) || collectionId <= 0)
			{
				ctx.children = [];
				ctx.childrenHasMore = false;

				return;
			}

			// A shared document keeps its children in the accessible-tree namespace: the collection
			// branch is empty for this user by definition (no collection access).
			ctx.children = shared
				? this.#sidebarFeature.state.getSharedChildren(collectionId, docId)
				: this.#sidebarFeature.state.getChildren(collectionId, docId)
			;
			ctx.childrenHasMore = shared
				? this.#sidebarFeature.state.hasNextSharedChildren(collectionId, docId)
				: this.#sidebarFeature.hasNextChildren(collectionId, docId)
			;
		});

		this.#app = BitrixVue.createApp(NoteLayout, {
			state: this.#sidebarFeature.state,
			actions: this.#sidebarFeature.actions,
			store: this.#sidebarFeature.store,
			messages: this.#sidebarFeature.messages,
			routeDocumentContext: this.#routeDocumentContext,
			documentActions: this.#documentActions,
			themeActions: this.#themeActions,
			documentWidthActions: this.#documentWidthActions,
		});
		// Same path: the knowledge-base page reads it to decide whether the actions menu offers the
		// "External access" item at all - the only entry point of the settings window.
		this.#app.provide('externalAccessEnabled', Boolean(this.#options.externalAccessEnabled));
		// Same path again: the toolbar reads it to decide whether the file button opens a menu of
		// sources at all. With the flag off the button behaves exactly as it does today.
		this.#app.provide('diskAttachmentsEnabled', Boolean(this.#options.diskAttachmentsEnabled));
		// Same path again: the editor reads it to decide whether a video link may become a player —
		// the toolbar item, the paste handler and the source panel of a standing player.
		this.#app.provide('videoEmbedLinkEnabled', Boolean(this.#options.videoEmbedLinkEnabled));
		// Static server values, so they go the short way like the flags above instead of
		// into reactive state: the verdict and the region-aware product name for the phrases.
		this.#app.provide('aiChatEnabled', Boolean(this.#options.aiChatEnabled));
		this.#app.provide('aiChatName', String(this.#options.aiChatName ?? ''));
		// ALG-02. The registry of layers that take a back press: the drawer of the sidebar lives in
		// this app, the panel of the version history in the app of the editor, and both reach the
		// same object this way instead of through an import across extensions.
		this.#app.provide('noteNavigationState', this.#navigationState);
		// The editor's own AI verdict travels the same channel with the same normalization. Every
		// reason for a refusal (tariff, tool, region, mobile hit) is already folded into these fields
		// on the server, so nothing here recomputes them: a missing field reads as "no entry point".
		// The consumer is note.editor's NoteDocumentPageComponent: it is rendered inside this app, so it
		// injects these here and hands them to the isolated editor app as props - the same route
		// diskAttachmentsEnabled takes. Drop a provide and both AI entry points go dark with no error.
		this.#app.provide('aiEditorEnabled', Boolean(this.#options.aiEditorEnabled));
		this.#app.provide('aiEditorImageEnabled', Boolean(this.#options.aiEditorImageEnabled));
		this.#app.provide('aiEditorName', String(this.#options.aiEditorName ?? ''));
		this.#app.provide('aiEditorCategory', String(this.#options.aiEditorCategory ?? ''));
		this.#app.provide('aiEditorReadonlyCategory', String(this.#options.aiEditorReadonlyCategory ?? ''));
		// Single source of the public-circuit flag for the components of the shell: they hide
		// what the permissions dictionary cannot (it has no key for a search input or a copy-link
		// button). Same path as the flags above, and the same default of false without a provide.
		this.#app.provide(PUBLIC_MODE_INJECT_KEY, this.#isPublicMode);
		// The base of the addresses of the rows: `/note/` for the combat circuit, `/pub/note/{token}/`
		// for the public one. One source for both, so no row builds an address inside the portal from a
		// hardcoded prefix of its own.
		this.#app.provide(ROUTER_BASE_INJECT_KEY, resolveRouterBase(this.#options.routerBase));
		// @chef-ignore
		this.#app.use(this.#router);
		// Before the mount, not after: the mobile rules hide the sidebar off-screen, so a first frame
		// drawn without the class shows the panel as a desktop column and then snaps it shut.
		this.#applyMobileClass(isMobileLayout);
		this.#app.mount(target);
		this.#themeRoot = document.querySelector(target);
		this.#documentWidthRoot = document.querySelector(target);
		this.#applyThemeClass(this.#themeState.theme);
		this.#applyDocumentWidthClass(this.#documentWidthState.fullWidth);

		this.#handleDocRenamed = (event) => {
			const { id, title } = event.getData();
			if (this.#routeDocumentContext?.docId === id && this.#routeDocumentContext?.document)
			{
				this.#routeDocumentContext.document.title = title;
				this.#syncPageTitle();
			}
		};

		this.#handleCollectionRenamed = (event) => {
			const { id, name } = event.getData();
			if (
				this.#routeDocumentContext?.document
				&& Number(this.#routeDocumentContext.document.collectionId) === id
			)
			{
				this.#routeDocumentContext.document.collectionTitle = name;
			}

			if (Number(id) > 0 && Number(id) === this.#lastKnownCollectionId)
			{
				this.#lastKnownCollectionTitle = String(name ?? '');
			}
		};

		this.#handleChildrenChanged = (event) => {
			const { parentId, collectionId } = event.getData();
			if (
				this.#routeDocumentContext
				&& this.#sidebarFeature
				&& Number(this.#routeDocumentContext.docId) === parentId
			)
			{
				// Display is handled reactively by the children watchEffect; we only need
				// to fetch an unloaded branch (first remote child of a leaf) so it has
				// something to mirror. ensureChildrenLoaded is a no-op once hydrated.
				void this.#sidebarFeature.ensureChildrenLoaded(Number(collectionId), parentId);
			}
		};
		EventEmitter.subscribe(NoteEvent.DOCUMENT_RENAMED, this.#handleDocRenamed);
		EventEmitter.subscribe(NoteEvent.COLLECTION_RENAMED, this.#handleCollectionRenamed);
		EventEmitter.subscribe(NoteEvent.DOCUMENT_CHILDREN_CHANGED, this.#handleChildrenChanged);

		this.#startPublicPull();
		this.#requestPublicPassword();

		this.#trackWelcomeEntry();

		void this.#bootstrap();

		return this;
	}

	// The revoke has to reach a visitor who is doing nothing at all, so the channel is the only
	// way in. Started after the mount: the window it raises goes over a shell that is already on the
	// screen.
	#startPublicPull(): void
	{
		if (!this.#isPublicMode)
		{
			return;
		}

		this.#publicPull = new PublicPullSubscription({
			pullConfig: this.#options.pullConfig,
			onRevoked: () => {
				void this.#handlePublicRevoke();
			},
		});
		this.#publicPull.start();
	}

	// A revoke is not one event but two. Switching the link off is one; changing the password is the
	// other, and the server counts it as a revoke on purpose - a page already open would otherwise go
	// on receiving live updates under a password that no longer exists.
	//
	// The command does not say which of the two happened, and it does not need to: one read against
	// the link answers it, because the filter of the public namespace already answers "the password is
	// required" and "the link is gone" differently. The refusal travels the ordinary path of the
	// circuit, so a changed password raises the password window over the page the visitor is reading -
	// he types the new one and stays where he was - while a dead link ends in the same dead end as
	// before. Nothing is decided here beyond asking the question.
	async #handlePublicRevoke(): Promise<void>
	{
		try
		{
			await getNoteClient().run(ACCESS_PROBE_ACTION, {});
		}
		catch
		{
			// The verdict has already been delivered by the refusal router; a probe that failed for any
			// other reason - the network, the portal - leaves the visitor reading what he has, and the
			// next request of his own asks again.
		}
	}

	// The address of the link reaches the client once, here: every public action carries the scope
	// because the client adds it by the name of the action, not because a service remembered to pass
	// it. A scope-less public call is refused before the request leaves the browser.
	//
	// What travels is the router base and not the token alone: the base is the one form of the
	// address the server built (the directory of the site included), and the client reads the token
	// out of it. Handing over the token would make the client assemble the base back - a second model
	// of the same address.
	#installPublicScope(): void
	{
		setPublicScope(this.#isPublicMode ? resolveRouterBase(this.#options.routerBase) : '');
	}

	// The single point of interception for the whole public circuit: the client publishes a
	// refusal, the router below decides which of the three codes it is, and the client repeats the
	// request once the password is confirmed. The combat circuit installs nothing, so its
	// requests keep the behaviour they always had.
	#installPublicRefusalRouter(): void
	{
		if (!this.#isPublicMode)
		{
			return;
		}

		this.#refusalRouter = new PublicRefusalRouter({
			requestPassword: () => this.#awaitPasswordConfirmation(),
			// "Not found" is not a loss of access: the shell and the tree stay, and the visitor gets
			// the same notification the combat circuit shows for an unreachable document.
			notifyNotFound: () => showDocumentUnavailableNotification(),
			// The contents panel is what such a base loses, and nothing else: the visitor keeps the
			// article, the list of articles and the files, so this is a notice and not a screen.
			notifyTreeTooLarge: () => showTreeTooLargeNotification(),
		});
		setRefusalHandler((error, action) => this.#refusalRouter.handle(error, action));
	}

	// The window stands over the skeleton the mount has already rendered: the panel holds no
	// names and no titles until the confirmation, so there is nothing behind it to read.
	#requestPublicPassword(): void
	{
		if (!this.#isPublicMode || this.#options.passwordRequired !== true)
		{
			return;
		}

		this.#openPasswordDialog();
	}

	// The window is created once and re-opened: raised by the mount when the link is known to ask for
	// a password, and by a refusal when the confirmation is lost mid-session. Two instances would
	// mean two windows over one another with two captcha fields.
	#openPasswordDialog(): void
	{
		if (!this.#passwordDialog)
		{
			this.#passwordDialog = new PasswordDialog({
				onConfirmed: () => this.#onPasswordConfirmed(),
				onDenied: () => this.#releasePasswordWaiters(false),
			});
		}

		this.#passwordDialog.open();
	}

	// Returns to the client the verdict of the visitor: true means the interrupted request may be
	// repeated. The window itself never repeats anything.
	#awaitPasswordConfirmation(): Promise<boolean>
	{
		if (!this.#isPublicMode)
		{
			return Promise.resolve(false);
		}

		return new Promise((resolve) => {
			this.#passwordWaiters.push(resolve);
			this.#openPasswordDialog();
		});
	}

	#onPasswordConfirmed(): void
	{
		this.#releasePasswordWaiters(true);
		// Called in both cases on purpose. The interrupted requests bring back their own answers, but
		// they are not guaranteed to be the whole set: a wave can interrupt the tree and never reach
		// the route sync at all, and then a retry alone would leave the shell half filled. The price
		// is one repeated read of the tree at the moment of confirmation.
		void this.#fillPublicShell();
	}

	#releasePasswordWaiters(isConfirmed: boolean): void
	{
		const waiters = this.#passwordWaiters;
		this.#passwordWaiters = [];
		waiters.forEach((resolve) => resolve(isConfirmed));
	}

	// The owner of the transition "skeleton -> filled shell" is the application root, and it is
	// the only place that knows the order: first the tree, then the route. The password window merely
	// reports the success - it writes nothing into the store and loads nothing itself.
	async #fillPublicShell(): Promise<void>
	{
		if (!this.#sidebarFeature)
		{
			return;
		}

		try
		{
			await this.#sidebarFeature.store.loadCollections();
		}
		catch
		{
			// the store reports load errors on its own
		}

		// Forced: the route context was already resolved once over the skeleton, and without the force
		// the content area would keep the empty document of that first pass.
		await this.#syncRouteState(true, true);
	}

	// welcome_points: one event per KB entry (mount runs once per entry, not per SPA re-render).
	// The ?source scrub is deferred to #bootstrap (post router.isReady) — see #scrubWelcomeSourceFromUrl.
	#trackWelcomeEntry(): void
	{
		NoteAnalytics.welcomePoint(this.#resolveWelcomeSource());
	}

	#resolveWelcomeSource(): string
	{
		const optionSource = this.#options?.welcomeSource;
		if (Type.isStringFilled(optionSource))
		{
			return optionSource;
		}

		try
		{
			const querySource = new URLSearchParams(window.location.search).get('source');
			if (Type.isStringFilled(querySource))
			{
				return querySource;
			}
		}
		catch
		{
			// ignore malformed location
		}

		return 'left_menu';
	}

	// Drop ?source= from the address bar once it has been read for analytics. It is a one-shot entry
	// marker (e.g. the wiki post-import redirect), so leaving it would litter the URL and re-fire
	// welcome_points on reload. Called after router.isReady() so vue-router has already written its
	// initial history state; replaceState only rewrites the bar and triggers no navigation.
	#scrubWelcomeSourceFromUrl(): void
	{
		try
		{
			const url = new URL(window.location.href);
			if (!url.searchParams.has('source'))
			{
				return;
			}

			url.searchParams.delete('source');
			const query = url.searchParams.toString();
			const cleaned = url.pathname + (query ? `?${query}` : '') + url.hash;
			window.history.replaceState(window.history.state, '', cleaned);
		}
		catch
		{
			// ignore malformed location
		}
	}

	// P4.T4. Diagnostics, not a repair: if the inline script of the mobile entry point did not run,
	// the navigation stops anyway — but it stops with a message instead of silently.
	#checkRouterBase(): void
	{
		const base = String(this.#router?.options?.history?.base ?? '');
		const path = String(window.location.pathname ?? '');
		if (base === '' || path === base || path.startsWith(`${base}/`))
		{
			return;
		}

		console.error(`[note] the address of the page (${path}) is outside the base of the router (${base}): `
			+ 'the navigation of the knowledge base will not work');
	}

	// ALG-02. The depth is counted from the mount of the app, so the hook goes up here rather than
	// with the route sync of `#bootstrap()`: that one is installed only once the data has loaded.
	#startNavigationTracking(): void
	{
		this.#navigationState = new NoteNavigationState({
			emit: (state: Object) => {
				// No bridge, no state: in a browser the depth is counted all the same, but nobody is
				// listening, and `send` is the single place that knows it.
				NoteMobileBridge.send(NoteBridgeEvent.NAVIGATION_STATE, state);
			},
			goBack: () => this.#router.back(),
		});

		this.#removeNavigationAfterEach = this.#router.afterEach((to, from, failure) => {
			this.#navigationState?.handleRouteChange({
				// The only runtime mark of a replacing navigation: `buildState()` of the router sets
				// it in `replace()` and nowhere else.
				replaced: this.#router?.options?.history?.state?.replaced === true,
				failure,
			});
		});

		// A press can only arrive through the bridge, so a page without one never reaches `router.back()`.
		this.#unsubscribeNavigationBack = NoteMobileBridge.subscribe(
			NoteBridgeEvent.NAVIGATION_BACK,
			(data: Object) => this.#navigationState?.handleBackPress(data?.pressId),
		);
	}

	// The theme of the app comes through the bridge and nowhere else: in a browser nothing is sent and
	// the subscription stays idle. The shell is told the page is ready only after that subscription
	// stands, because the answer to that word is the theme.
	#startShellTracking(): void
	{
		this.#unsubscribeTheme = NoteMobileBridge.subscribe(
			NoteBridgeEvent.THEME,
			(data: Object) => this.#applyTheme(data?.theme),
		);

		NoteMobileBridge.announceReady();
	}

	#stopThemeTracking(): void
	{
		if (Type.isFunction(this.#unsubscribeTheme))
		{
			this.#unsubscribeTheme();
			this.#unsubscribeTheme = null;
		}
	}

	#stopNavigationTracking(): void
	{
		if (Type.isFunction(this.#removeNavigationAfterEach))
		{
			this.#removeNavigationAfterEach();
			this.#removeNavigationAfterEach = null;
		}

		if (Type.isFunction(this.#unsubscribeNavigationBack))
		{
			this.#unsubscribeNavigationBack();
			this.#unsubscribeNavigationBack = null;
		}

		this.#navigationState = null;
	}

	destroy(): void
	{
		if (this.#publicPull)
		{
			this.#publicPull.stop();
			this.#publicPull = null;
		}

		if (this.#passwordDialog)
		{
			this.#passwordDialog.close();
			this.#passwordDialog = null;
		}

		// Nothing may stay hanging on a window that is gone.
		this.#releasePasswordWaiters(false);

		if (this.#refusalRouter)
		{
			setRefusalHandler(null);
			this.#refusalRouter = null;
		}

		// The scope dies with the application: a token left behind would hand the next mount - the
		// combat one included - a link it was never given.
		setPublicScope('');

		destroyAccessDeniedDialog();

		this.#unwatchMobileLayout();
		this.#applyMobileClass(false);
		this.#stopThemeTracking();
		this.#stopNavigationTracking();
		this.#documentLinkNavigation?.cancelActiveAttempt();

		if (Type.isFunction(this.#childrenWatchStop))
		{
			this.#childrenWatchStop();
			this.#childrenWatchStop = null;
		}

		if (this.#app)
		{
			this.#app.unmount();
			this.#app = null;
		}

		if (this.#sidebarFeature)
		{
			this.#sidebarFeature.destroy();
			this.#sidebarFeature = null;
		}

		if (Type.isFunction(this.#removeRouteAfterEach))
		{
			this.#removeRouteAfterEach();
			this.#removeRouteAfterEach = null;
		}

		if (this.#handleDocRenamed)
		{
			EventEmitter.unsubscribe(NoteEvent.DOCUMENT_RENAMED, this.#handleDocRenamed);
			this.#handleDocRenamed = null;
		}

		if (this.#handleCollectionRenamed)
		{
			EventEmitter.unsubscribe(NoteEvent.COLLECTION_RENAMED, this.#handleCollectionRenamed);
			this.#handleCollectionRenamed = null;
		}

		if (this.#handleChildrenChanged)
		{
			EventEmitter.unsubscribe(NoteEvent.DOCUMENT_CHILDREN_CHANGED, this.#handleChildrenChanged);
			this.#handleChildrenChanged = null;
		}

		this.#documentActions = null;
		this.#documentLinkNavigation = null;
		this.#routeDocumentResolver = null;
		this.#routeDocumentContext = null;
		this.#routeSyncId = 0;
		this.#lastSyncedRouteKey = '';
		this.#restoreBasePageTitle();
		this.#initialCollections = null;
		this.#hasInitialCollectionsHydration = false;
		this.#initialSidebarContext = null;
		this.#hasInitialSidebarHydration = false;
		this.#isInitialRouteContextConsumed = false;
		this.#basePageTitle = '';
		this.#lastKnownCollectionId = 0;
		this.#lastKnownCollectionTitle = '';
		this.#previousRouteName = '';
		this.#router = null;
		this.#themeState = null;
		this.#themeActions = null;
		this.#themeRoot = null;
		this.#documentWidthState = null;
		this.#documentWidthApi = null;
		this.#documentWidthActions = null;
		this.#documentWidthRoot = null;
		this.#tariffBlocked = false;
	}

	#extractTheme(theme: mixed): string
	{
		return theme === NoteTheme.DARK ? NoteTheme.DARK : NoteTheme.LIGHT;
	}

	// In the public circuit the mount data carry no theme (a visitor has no portal settings), so the
	// starting value is what this browser remembers, and the default when it remembers nothing.
	#resolveInitialDocumentFullWidth(): boolean
	{
		if (this.#isPublicMode)
		{
			return LocalPreferences.loadDocumentFullWidth() ?? true;
		}

		return Boolean(this.#options.documentFullWidth);
	}

	#resolveInitialTheme(): string
	{
		if (this.#isPublicMode)
		{
			return this.#extractTheme(LocalPreferences.loadTheme() ?? NoteTheme.LIGHT);
		}

		return this.#extractTheme(this.#options.theme);
	}

	// Same for the panel: browser storage in the public circuit, mount data in the combat one. A
	// browser with storage switched off gives null here, and the sidebar falls back to its defaults.
	#resolveSidebarOptions(): Object | null
	{
		if (this.#isPublicMode)
		{
			return this.#extractSidebarOptions(LocalPreferences.loadSidebarState());
		}

		return this.#extractSidebarOptions(this.#options.sidebarOptions);
	}

	/**
	 * The server flag outranks the width: a mobile entry stays mobile however wide the window is,
	 * because the native wrapping the page carries is built for that layout.
	 */
	#isMobileLayout(isNarrow: mixed): boolean
	{
		return Boolean(this.#options.isMobile) || Boolean(isNarrow);
	}

	// The initial value is taken from the same query as the later ones: window.innerWidth counts the
	// scrollbar and the two measurements part ways right at the threshold.
	#watchMobileLayout(): boolean
	{
		if (!Type.isFunction(window.matchMedia))
		{
			return false;
		}

		this.#mobileLayoutQuery = window.matchMedia(`(max-width: ${MOBILE_LAYOUT_MAX_WIDTH}px)`);
		this.#handleMobileLayoutChange = (event) => {
			this.#applyMobileLayout(this.#isMobileLayout(event.matches));
		};
		Event.bind(this.#mobileLayoutQuery, 'change', this.#handleMobileLayoutChange);

		return this.#mobileLayoutQuery.matches;
	}

	#unwatchMobileLayout(): void
	{
		if (this.#mobileLayoutQuery !== null && this.#handleMobileLayoutChange !== null)
		{
			Event.unbind(this.#mobileLayoutQuery, 'change', this.#handleMobileLayoutChange);
		}

		this.#mobileLayoutQuery = null;
		this.#handleMobileLayoutChange = null;
	}

	#applyMobileLayout(isMobile: boolean): void
	{
		this.#sidebarFeature?.setSidebarMobile(isMobile);
		this.#applyMobileClass(isMobile);
	}

	#applyMobileClass(isMobile: boolean): void
	{
		const root = document.documentElement;
		if (!root)
		{
			return;
		}

		root.classList.toggle('note-mobile', Boolean(isMobile));
	}

	#applyThemeClass(theme: string): void
	{
		if (!this.#themeRoot)
		{
			return;
		}

		const lightClass = NoteThemeContext.resolveDesignSystemContext(NoteTheme.LIGHT);
		const darkClass = NoteThemeContext.resolveDesignSystemContext(NoteTheme.DARK);
		const targetClass = NoteThemeContext.resolveDesignSystemContext(theme);

		this.#themeRoot.classList.remove(lightClass, darkClass);
		this.#themeRoot.classList.add(targetClass);

		// Inside the shell the context goes on the root of the document as well, so that the page has a
		// colour of its own past the edges of the app: the elastic scroll of iOS pulls the content away
		// and shows what lies under it, and under it is the root, which the context on the container
		// never reaches - a white strip in a dark theme. On the web the root belongs to the portal and
		// is left alone.
		if (this.#options.isMobile)
		{
			const root = document.documentElement;
			root.classList.remove(lightClass, darkClass);
			root.classList.add(targetClass);
		}

		NoteThemeContext.set(theme);
	}

	/**
	 * The one path a theme reaches the page by, whoever asked for it.
	 *
	 * @returns whether the theme of the page actually changed.
	 */
	#applyTheme(theme: mixed): boolean
	{
		const normalized = this.#extractTheme(theme);
		if (!this.#themeState || this.#themeState.theme === normalized)
		{
			return false;
		}

		this.#themeState.theme = normalized;
		this.#applyThemeClass(normalized);

		return true;
	}

	// The switch of the panel: the only place the preference of the user is written down. The theme of
	// the app goes the same way without this line, or one visit from a phone would repaint the web.
	#setTheme(theme: string): void
	{
		if (this.#applyTheme(theme))
		{
			void this.#themeApi?.save(this.#themeState.theme);
		}
	}

	#applyDocumentWidthClass(fullWidth: boolean): void
	{
		this.#documentWidthRoot?.classList.toggle('note-editor-app--full-width', fullWidth);
	}

	#toggleDocumentWidth(): void
	{
		if (!this.#documentWidthState)
		{
			return;
		}

		const fullWidth = !this.#documentWidthState.fullWidth;
		this.#documentWidthState.fullWidth = fullWidth;
		this.#applyDocumentWidthClass(fullWidth);
		void this.#documentWidthApi?.save(fullWidth);
	}

	#toggleTheme(): void
	{
		if (!this.#themeState)
		{
			return;
		}

		this.#setTheme(this.#themeState.theme === NoteTheme.DARK ? NoteTheme.LIGHT : NoteTheme.DARK);
	}

	async #bootstrap(): Promise<void>
	{
		try
		{
			await this.#router.isReady();

			// Tariff/tool block: the interface stays mounted behind the tariff slider
			// (template opens it and redirects away on close). Hydrate the sidebar from
			// server data (no AJAX) so it renders, but skip the welcome redirect, sidebar
			// bootstrap and route auto-select — otherwise the HOME->WORKSPACE fallback fires
			// a listByCollection bootstrap AJAX that the server tariff gate rejects, surfacing
			// an error toast on top of the slider. The slider is the only UX under a block.
			if (this.#tariffBlocked)
			{
				this.#hydrateFromInitialCollections();
				this.#hydrateFromInitialSidebarContext();
				await redirectTariffBlockedRoute(this.#router);

				return;
			}

			// After the router settled its initial navigation: scrubbing earlier races with
			// vue-router rewriting history state from the URL it captured at boot (?source would return).
			this.#scrubWelcomeSourceFromUrl();
			await this.#applyWelcomeRedirect();
			const hasInitialCollections = this.#hydrateFromInitialCollections();
			this.#hydrateFromInitialSidebarContext();
			await this.#sidebarFeature.bootstrap({
				skipInitialCollectionsLoad: hasInitialCollections,
			});
			await this.#syncRouteState(true);
			if (!Type.isFunction(this.#removeRouteAfterEach))
			{
				this.#removeRouteAfterEach = this.#router.afterEach((to, from, failure) => {
					this.#previousRouteName = String(from?.name || '');
					const navigation = this.#documentLinkNavigation?.onRouteAfterEach(to, failure) ?? null;

					// Hash-only navigation within the same document: skip resync so an anchor click
					// doesn't refetch/remount the document. The editor scrolls via its own $route.hash watcher.
					const sameRoute = to?.name === from?.name
						&& String(to?.params?.id ?? '') === String(from?.params?.id ?? '');
					if (sameRoute && to?.hash !== from?.hash)
					{
						this.#documentLinkNavigation?.finalizeRouteSync(navigation?.attemptId ?? null);

						return;
					}

					void this.#syncRouteState(false).finally(() => {
						this.#documentLinkNavigation?.finalizeRouteSync(navigation?.attemptId ?? null);
					});
				});
			}

			// afterEach reports a navigation only from the moment it is installed, and everything
			// above it waits on requests. A move made in that window - a visitor clicking a card of
			// the list as it appears - would be reported to nobody, and the page it opened would
			// stay on its loader until a reload. The address is read once more here, with the guard
			// already in place, and a move is caught up on.
			if (this.#currentRouteKey() !== this.#lastSyncedRouteKey)
			{
				await this.#syncRouteState(false);
			}
		}
		catch
		{
			// sidebar/app keep local error handling
		}
	}

	#currentRouteKey(): string
	{
		return String(this.#router?.currentRoute?.value?.fullPath ?? '');
	}

	async #syncRouteState(withCollectionFallback: boolean = false, force: boolean = false): Promise<void>
	{
		const syncId = ++this.#routeSyncId;
		this.#lastSyncedRouteKey = this.#currentRouteKey();
		this.#applyImmediateSharedFlag();
		this.#captureLastKnownCollectionFromRoute();
		await this.#syncRouteDocumentContext(syncId, force);
		if (syncId !== this.#routeSyncId || !this.#sidebarFeature)
		{
			return;
		}

		await this.#sidebarFeature.syncFromRouteContext(withCollectionFallback, {
			previousRouteName: this.#previousRouteName ?? '',
		});
	}

	#applyImmediateSharedFlag(): void
	{
		if (!this.#sidebarFeature)
		{
			return;
		}

		const routeName = String(this.#router?.currentRoute?.value?.name || '');
		if (typeof this.#sidebarFeature.setSharedView === 'function')
		{
			this.#sidebarFeature.setSharedView(routeName === ROUTE_NAME_SHARED);
		}

		if (typeof this.#sidebarFeature.setArchiveView === 'function')
		{
			this.#sidebarFeature.setArchiveView(routeName === ROUTE_NAME_ARCHIVE);
		}

		if (typeof this.#sidebarFeature.setRecycleBinView === 'function')
		{
			this.#sidebarFeature.setRecycleBinView(routeName === ROUTE_NAME_RECYCLE_BIN);
		}
	}

	#captureLastKnownCollectionFromRoute(): void
	{
		if (!this.#sidebarFeature || !this.#router)
		{
			return;
		}

		const route = this.#router.currentRoute?.value ?? null;
		const routeName = String(route?.name || '');
		if (routeName !== ROUTE_NAME_WORKSPACE)
		{
			return;
		}

		const collectionId = Number(route?.params?.id);
		if (!Number.isInteger(collectionId) || collectionId <= 0)
		{
			return;
		}

		const collection = this.#sidebarFeature.findCollection?.(collectionId) ?? null;
		const title = collection?.name;
		this.#updateLastKnownCollection(collectionId, Type.isStringFilled(title) ? String(title) : '');
	}

	#updateLastKnownCollection(collectionId: number, collectionTitle: string): void
	{
		const id = Number(collectionId);
		if (!Number.isInteger(id) || id <= 0)
		{
			return;
		}

		if (id !== this.#lastKnownCollectionId)
		{
			this.#lastKnownCollectionId = id;
			this.#lastKnownCollectionTitle = String(collectionTitle ?? '');

			return;
		}

		// Same collection: keep an existing non-empty title rather than overwriting it with empty
		// (e.g. when sidebar hasn't hydrated the collection name yet during a fast navigation).
		if (Type.isStringFilled(collectionTitle))
		{
			this.#lastKnownCollectionTitle = String(collectionTitle);
		}
	}

	async #syncRouteDocumentContext(syncId: number, force: boolean = false): Promise<void>
	{
		if (!this.#router || !this.#routeDocumentResolver || !this.#routeDocumentContext)
		{
			return;
		}

		const routeDocId = this.#extractRouteDocumentId(this.#router.currentRoute?.value);
		if (this.#applyInitialRouteDocumentContext(routeDocId))
		{
			return;
		}

		// Idempotent guard: the same document is already loaded. A hash-only anchor click (or any
		// spurious route resync where the afterEach hash guard didn't fire due to transient from/to
		// state) must not refetch and remount an already-open document. `force` lets deliberate
		// same-route reloads (restore-from-trash, sidebar reload) bypass this.
		const current = this.#routeDocumentContext;
		if (
			!force
			&& routeDocId > 0
			&& Number(current.docId) === routeDocId
			&& current.status === 'ready'
			&& Type.isPlainObject(current.document)
		)
		{
			return;
		}

		if (routeDocId <= 0)
		{
			this.#setRouteDocumentContext({
				status: 'idle',
				docId: 0,
				document: null,
				ancestors: [],
				errorMessage: '',
				viewMode: this.#resolveViewMode(),
			});

			return;
		}

		this.#setRouteDocumentContext({
			status: 'loading',
			docId: routeDocId,
			document: null,
			preview: this.#extractSidebarDocumentPreview(routeDocId),
			ancestors: [],
			openContext: null,
			errorMessage: '',
			viewMode: this.#resolveViewMode(),
		});

		const routeHash = this.#router.currentRoute?.value?.hash ?? '';
		const prepared = this.#documentLinkNavigation?.consumePrepared(routeDocId, routeHash) ?? null;
		const fullContext = !this.#isDocumentLoadedInSidebar(routeDocId);
		const resolved = prepared ?? await this.#routeDocumentResolver.resolve(routeDocId, { fullContext });
		if (syncId !== this.#routeSyncId)
		{
			return;
		}

		// How much lies inside the document comes with the open context, and the cheap route does not
		// ask for it: the block of nested documents then stayed hidden until something else loaded the
		// branch - hovering the sidebar was enough to make it appear. The node is in the sidebar (that
		// is why the cheap route was taken at all) and its level size came with it.
		if (!fullContext && Type.isPlainObject(resolved.document))
		{
			const sidebarDoc = this.#sidebarFeature?.findLoadedDocumentAnywhere?.(routeDocId) ?? null;
			if (sidebarDoc)
			{
				resolved.document.childCount = Number(sidebarDoc.childCount) || 0;
				resolved.document.hasChildren = Boolean(sidebarDoc.hasChildren);
			}
		}

		this.#setRouteDocumentContext({
			status: resolved.status,
			docId: routeDocId,
			document: resolved.document,
			ancestors: resolved.ancestors,
			openContext: resolved.openContext,
			errorMessage: resolved.errorMessage,
			viewMode: this.#resolveViewModeFromDocument(resolved.document),
		});

		if (resolved.status === 'ready' && Type.isPlainObject(resolved.document))
		{
			const resolvedCollectionId = Number(resolved.document.collectionId);
			const resolvedCollectionTitle = String(resolved.document.collectionTitle ?? '');
			if (Number.isInteger(resolvedCollectionId) && resolvedCollectionId > 0)
			{
				this.#updateLastKnownCollection(resolvedCollectionId, resolvedCollectionTitle);
			}

			this.#armChildDocuments(routeDocId, resolved.document);
		}
	}

	#resolveViewModeFromDocument(document: mixed): string
	{
		if (Type.isPlainObject(document))
		{
			if (document.isTrashed)
			{
				return 'recyclebin';
			}

			if (document.isArchived)
			{
				return 'archive';
			}

			if (document.sharedAccess)
			{
				return 'shared';
			}

			// Loaded document is the source of truth: don't fall back to route hints,
			// otherwise stale previousRouteName (e.g. 'recyclebin' after Restore) keeps
			// the breadcrumb root in trash mode via header's effectiveMode hint branch.
			return 'normal';
		}

		return this.#resolveViewMode();
	}

	#isDocumentLoadedInSidebar(docId: number): boolean
	{
		if (!this.#sidebarFeature || typeof this.#sidebarFeature.isDocumentLoaded !== 'function')
		{
			return false;
		}

		return Boolean(this.#sidebarFeature.isDocumentLoaded(docId));
	}

	#extractSidebarDocumentPreview(docId: number): Object | null
	{
		const sidebarDoc = this.#sidebarFeature?.findLoadedDocumentAnywhere?.(docId) ?? null;
		const sidebarAncestors = Array.isArray(this.#sidebarFeature?.getAncestorsForDocument?.(docId))
			? this.#sidebarFeature.getAncestorsForDocument(docId)
			: []
		;
		let collectionIdRaw = Number(sidebarDoc?.collectionId ?? 0) || 0;
		if (collectionIdRaw === 0)
		{
			// Fallback: when navigating from /workspace/X the doc may not be in the sidebar tree yet
			// (workspace uses listByCollection, not listByParent), but the sidebar still has the
			// originating collection selected — use it for the breadcrumb.
			collectionIdRaw = Number(this.#sidebarFeature?.state?.selectedCollectionId ?? 0) || 0;
		}

		if (collectionIdRaw === 0 && this.#lastKnownCollectionId > 0)
		{
			collectionIdRaw = this.#lastKnownCollectionId;
		}

		if (collectionIdRaw <= 0)
		{
			return sidebarDoc ? {
				title: String(sidebarDoc.title ?? ''),
				collectionId: 0,
				collectionTitle: '',
				isArchived: Boolean(sidebarDoc.isArchived),
				ancestors: sidebarAncestors,
			} : null;
		}

		const collection = this.#sidebarFeature?.findCollection?.(collectionIdRaw) ?? null;
		let collectionTitle = String(sidebarDoc?.collectionTitle || collection?.name || '');
		if (collectionTitle === '' && collectionIdRaw === this.#lastKnownCollectionId)
		{
			collectionTitle = this.#lastKnownCollectionTitle;
		}

		return {
			title: String(sidebarDoc?.title ?? ''),
			collectionId: collectionIdRaw,
			collectionTitle,
			isArchived: Boolean(sidebarDoc?.isArchived),
			ancestors: sidebarAncestors,
		};
	}

	#extractRouteDocumentId(route: Object | null): number
	{
		if (!route || route.name !== ROUTE_NAME_DOCUMENT)
		{
			return 0;
		}

		const docId = Number(route.params?.id);

		return Number.isInteger(docId) && docId > 0 ? docId : 0;
	}

	#createRouteDocumentContext(): Object
	{
		return {
			status: 'idle',
			docId: 0,
			document: null,
			preview: null,
			ancestors: [],
			openContext: null,
			errorMessage: '',
			viewMode: 'normal',
			children: [],
			childrenLoading: false,
			childrenHasMore: false,
			loadChildren: () => {},
			loadMoreChildren: () => {},
		};
	}

	#resolveViewMode(): string
	{
		const routeName = String(this.#router?.currentRoute?.value?.name || '');

		if (routeName === ROUTE_NAME_ARCHIVE)
		{
			return 'archive';
		}

		if (routeName === ROUTE_NAME_RECYCLE_BIN)
		{
			return 'recyclebin';
		}

		if (routeName === ROUTE_NAME_SHARED)
		{
			return 'shared';
		}

		if (routeName !== ROUTE_NAME_DOCUMENT)
		{
			return 'normal';
		}

		// /document/N: prefer the doc's own flags from sidebar — sidebar tree is the most reliable
		// signal during loading (e.g. user came from /archive but clicked a regular collection doc
		// from the sidebar; previousRouteName='archive' must NOT poison the breadcrumb root).
		const docId = this.#extractRouteDocumentId(this.#router?.currentRoute?.value);
		const sidebarDoc = docId > 0
			? (this.#sidebarFeature?.findLoadedDocumentAnywhere?.(docId) ?? null)
			: null
		;
		if (sidebarDoc)
		{
			if (sidebarDoc.isTrashed)
			{
				return 'recyclebin';
			}

			if (sidebarDoc.isArchived)
			{
				return 'archive';
			}

			if (sidebarDoc.sharedAccess)
			{
				return 'shared';
			}

			return 'normal';
		}

		// Sidebar doesn't know the doc: use the source route as a hint while the backend resolves.
		if (this.#previousRouteName === ROUTE_NAME_ARCHIVE)
		{
			return 'archive';
		}

		if (this.#previousRouteName === ROUTE_NAME_RECYCLE_BIN)
		{
			return 'recyclebin';
		}

		if (this.#previousRouteName === ROUTE_NAME_SHARED)
		{
			return 'shared';
		}

		const existingDoc = this.#routeDocumentContext?.document;
		if (Type.isPlainObject(existingDoc))
		{
			if (existingDoc.isTrashed)
			{
				return 'recyclebin';
			}

			if (existingDoc.isArchived)
			{
				return 'archive';
			}

			if (existingDoc.sharedAccess)
			{
				return 'shared';
			}
		}

		return 'normal';
	}

	#getBrowserDocument(): Document | null
	{
		const documentRef = window?.document;

		return documentRef ?? null;
	}

	#setRouteDocumentContext(nextContext: Object): void
	{
		const context = this.#routeDocumentContext;
		if (!context)
		{
			return;
		}

		context.status = String(nextContext?.status || 'idle');
		context.docId = Number(nextContext?.docId || 0);
		context.document = Type.isPlainObject(nextContext?.document) ? nextContext.document : null;
		context.preview = Type.isPlainObject(nextContext?.preview) ? nextContext.preview : null;
		context.ancestors = Array.isArray(nextContext?.ancestors) ? nextContext.ancestors : [];
		context.openContext = Type.isPlainObject(nextContext?.openContext) ? nextContext.openContext : null;
		context.errorMessage = String(nextContext?.errorMessage || '');
		context.viewMode = Type.isStringFilled(nextContext?.viewMode) ? String(nextContext.viewMode) : 'normal';
		context.children = Array.isArray(nextContext?.children) ? nextContext.children : [];
		context.childrenLoading = false;
		context.childrenHasMore = false;
		context.loadChildren = () => {};
		context.loadMoreChildren = () => {};
		context.autoEdit = context.status === 'ready' ? Boolean(context.autoEdit) : false;
		this.#syncPageTitle();
	}

	#syncPageTitle(): void
	{
		const documentRef = this.#getBrowserDocument();
		if (!documentRef)
		{
			return;
		}

		const docTitle = this.#extractRouteDocumentTitle();
		const fallbackTitle = this.#basePageTitle;
		const nextTitle = docTitle === '' ? fallbackTitle : docTitle;
		if (documentRef.title !== nextTitle)
		{
			documentRef.title = nextTitle;
		}
	}

	#extractRouteDocumentTitle(): string
	{
		const context = this.#routeDocumentContext;
		if (!context || String(context.status) !== 'ready' || !Type.isPlainObject(context.document))
		{
			return '';
		}

		return String(context.document.title ?? '').trim();
	}

	#restoreBasePageTitle(): void
	{
		const documentRef = this.#getBrowserDocument();
		if (!documentRef)
		{
			return;
		}

		if (Type.isStringFilled(this.#basePageTitle))
		{
			documentRef.title = this.#basePageTitle;
		}
	}

	#resolveCurrentPageTitle(): string
	{
		const documentRef = this.#getBrowserDocument();
		if (!documentRef)
		{
			return '';
		}

		return String(documentRef.title ?? '');
	}

	#extractInitialSidebarContext(initialSidebarContext: Object | null): Object | null
	{
		return Type.isPlainObject(initialSidebarContext) ? initialSidebarContext : null;
	}

	#extractSidebarOptions(sidebarOptions: Object | null): Object | null
	{
		if (!Type.isPlainObject(sidebarOptions))
		{
			return null;
		}

		const width = Number(sidebarOptions.width);
		if (!Number.isFinite(width))
		{
			return null;
		}

		return {
			width: Math.trunc(width),
			collapsed: Boolean(sidebarOptions.collapsed),
			// Which blocks of the panel stand open. Passed through as they came: absent means "never set",
			// which the sidebar answers with an open block - so a missing key must not become `false` here.
			favoritesOpen: sidebarOptions.favoritesOpen,
			collectionsOpen: sidebarOptions.collectionsOpen,
		};
	}

	#extractInitialCollections(initialCollections: Object | null): Object | null
	{
		if (!Type.isPlainObject(initialCollections))
		{
			return null;
		}

		if (!Array.isArray(initialCollections.items))
		{
			return null;
		}

		return initialCollections;
	}

	// The knowledge base a public link leads to. Server-rendered with the shell and the only base of
	// the payload of a visitor, so the public answers, which carry no base of their own, are read
	// against it.
	#publicCollectionId(): number
	{
		if (!this.#isPublicMode)
		{
			return 0;
		}

		const first = this.#initialCollections?.items?.[0] ?? null;
		const id = Number(Type.isPlainObject(first) ? first.id : 0);

		return Number.isInteger(id) && id > 0 ? id : 0;
	}

	#extractInitialFavorites(initialFavorites: Object | null): Object | null
	{
		if (!Type.isPlainObject(initialFavorites) || !Array.isArray(initialFavorites.items))
		{
			return null;
		}

		return initialFavorites;
	}

	async #applyWelcomeRedirect(): Promise<void>
	{
		const welcomeDocId = Number(this.#options?.initialWelcomeDocId || 0);
		if (!Number.isInteger(welcomeDocId) || welcomeDocId <= 0)
		{
			return;
		}

		if (this.#router.currentRoute.value.name !== ROUTE_NAME_HOME)
		{
			return;
		}

		await this.#router.replace({
			name: ROUTE_NAME_DOCUMENT,
			params: { id: String(welcomeDocId) },
		});
	}

	#hydrateFromInitialCollections(): boolean
	{
		if (!this.#sidebarFeature || !this.#initialCollections)
		{
			return false;
		}

		const hydrated = this.#sidebarFeature.hydrateInitialCollections(this.#initialCollections);
		this.#hasInitialCollectionsHydration = Boolean(hydrated);

		return this.#hasInitialCollectionsHydration;
	}

	#hydrateFromInitialSidebarContext(): boolean
	{
		if (!this.#sidebarFeature || !this.#initialSidebarContext)
		{
			return false;
		}

		const hydrated = this.#sidebarFeature.hydrateFromInitialContext(this.#initialSidebarContext);
		this.#hasInitialSidebarHydration = Boolean(hydrated);

		return this.#hasInitialSidebarHydration;
	}

	#applyInitialRouteDocumentContext(routeDocId: number): boolean
	{
		if (
			this.#isInitialRouteContextConsumed
			|| !this.#hasInitialSidebarHydration
			|| !this.#initialSidebarContext
			|| routeDocId <= 0
		)
		{
			return false;
		}

		const initialDocument = this.#normalizeInitialDocument(this.#initialSidebarContext.document);
		if (!initialDocument)
		{
			return false;
		}

		if (Number(initialDocument.id) !== routeDocId)
		{
			return false;
		}

		this.#setRouteDocumentContext({
			status: 'ready',
			docId: routeDocId,
			document: initialDocument,
			ancestors: [],
			errorMessage: '',
			viewMode: this.#resolveViewModeFromDocument(initialDocument),
		});
		this.#isInitialRouteContextConsumed = true;

		this.#armChildDocuments(routeDocId, initialDocument);

		return true;
	}

	#normalizeInitialDocument(document: Object | null): Object | null
	{
		if (!Type.isPlainObject(document))
		{
			return null;
		}

		const id = Number(document.id);
		const collectionId = Number(document.collectionId);
		if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(collectionId) || collectionId <= 0)
		{
			return null;
		}

		const parentId = (
			document.parentId === null
			|| document.parentId === undefined
			|| document.parentId === ''
		)
			? null
			: Number(document.parentId)
		;

		const markdown = Type.isArray(document.markdown)
			|| Type.isPlainObject(document.markdown)
			|| Type.isString(document.markdown)
			? document.markdown
			: null
		;

		return {
			...document,
			id,
			collectionId,
			parentId,
			title: String(document.title ?? ''),
			collectionTitle: String(document.collectionTitle ?? ''),
			markdown,
			position: Number.isInteger(Number(document.position)) ? Number(document.position) : 0,
			isArchived: Boolean(document.isArchived),
			archivedAt: typeof document.archivedAt === 'string' && document.archivedAt !== '' ? document.archivedAt : null,
			isTrashed: Boolean(document.isTrashed),
			trashedAt: typeof document.trashedAt === 'string' && document.trashedAt !== '' ? document.trashedAt : null,
			recycleBinId: document.recycleBinId == null ? null : Number(document.recycleBinId),
			isOrphan: Boolean(document.isOrphan),
			canRestore: Boolean(document.canRestore),
			canEdit: Boolean(document.canEdit),
			canEditCollection: Boolean(document.canEditCollection),
		};
	}

	// Branch namespace key: a shared document is keyed by its container id, which the read payload
	// reports separately from collectionId (that one stays absent so the breadcrumb container is
	// not clickable).
	#branchCollectionId(document: Object | null): number
	{
		const raw = document?.sharedAccess === true
			? document?.sharedCollectionId
			: document?.collectionId
		;

		return Number(raw);
	}

	// The level of the open document is read when its block is opened, not when the document is.
	// The block comes up collapsed and how much lies inside it is told by the open context, so
	// reading the level on open cost a request for a list nobody had looked at - and the answer,
	// arriving after the page was drawn, resized the column under the reader's eyes.
	#armChildDocuments(docId: number, document: Object): void
	{
		if (!this.#routeDocumentContext || Number(this.#routeDocumentContext.docId) !== docId)
		{
			return;
		}

		this.#routeDocumentContext.loadChildren = () => {
			void this.#loadChildDocuments(docId, document);
		};
	}

	async #loadChildDocuments(docId: number, document: Object): Promise<void>
	{
		if (!this.#sidebarFeature || !document)
		{
			return;
		}

		const shared = document.sharedAccess === true;
		const collectionId = this.#branchCollectionId(document);
		if (!Number.isInteger(collectionId) || collectionId <= 0)
		{
			return;
		}

		// Shared documents are usually opened by URL, without the section ever being expanded, so
		// there is no loaded node to read hasChildren from — the fetch itself decides.
		const sidebarDoc = shared ? null : this.#sidebarFeature.findLoadedDocument(collectionId, docId);
		if (sidebarDoc && !sidebarDoc.hasChildren)
		{
			// Nothing to fetch; the watchEffect already reflects the empty branch.
			this.#syncChildDocumentsState(docId, collectionId);

			return;
		}

		if (this.#routeDocumentContext && Number(this.#routeDocumentContext.docId) === docId)
		{
			this.#routeDocumentContext.childrenLoading = true;
		}

		try
		{
			await (shared
				? this.#sidebarFeature.ensureSharedChildrenLoaded(collectionId, docId)
				: this.#sidebarFeature.ensureChildrenLoaded(collectionId, docId));
		}
		catch
		{
			if (this.#routeDocumentContext && Number(this.#routeDocumentContext.docId) === docId)
			{
				this.#routeDocumentContext.childrenLoading = false;
			}

			return;
		}

		this.#syncChildDocumentsState(docId, collectionId);
	}

	#syncChildDocumentsState(docId: number, collectionId: number): void
	{
		if (!this.#routeDocumentContext || Number(this.#routeDocumentContext.docId) !== docId)
		{
			return;
		}

		// children / childrenHasMore are kept live by the children watchEffect.
		this.#routeDocumentContext.childrenLoading = false;
		this.#routeDocumentContext.loadMoreChildren = () => {
			void this.#loadMoreChildDocuments(docId, collectionId);
		};
	}

	async #loadMoreChildDocuments(docId: number, collectionId: number): Promise<void>
	{
		if (
			!this.#sidebarFeature
			|| !this.#routeDocumentContext
			|| Number(this.#routeDocumentContext.docId) !== docId
			|| this.#routeDocumentContext.childrenLoading
		)
		{
			return;
		}

		const shared = this.#routeDocumentContext.document?.sharedAccess === true;
		const storeChildren = shared
			? this.#sidebarFeature.state.getSharedChildren(collectionId, docId)
			: this.#sidebarFeature.state.getChildren(collectionId, docId)
		;
		if (storeChildren.length > this.#routeDocumentContext.children.length)
		{
			this.#syncChildDocumentsState(docId, collectionId);

			return;
		}

		this.#routeDocumentContext.childrenLoading = true;

		try
		{
			await (shared
				? this.#sidebarFeature.loadMoreSharedChildren(collectionId, docId)
				: this.#sidebarFeature.loadMoreChildren(collectionId, docId));
		}
		catch
		{
			if (this.#routeDocumentContext && Number(this.#routeDocumentContext.docId) === docId)
			{
				this.#routeDocumentContext.childrenLoading = false;
			}

			return;
		}

		this.#syncChildDocumentsState(docId, collectionId);
	}

	#emitAction(name: string, payload: mixed): void
	{
		const callback = this.#options?.actions?.[name];
		if (Type.isFunction(callback))
		{
			callback(payload);
		}
	}

	#resolveLoadedDocument(documentId: number): Object | null
	{
		const id = Number(documentId);
		const doc = this.#routeDocumentContext?.document ?? null;
		if (!doc || Number(doc.id) !== id)
		{
			return null;
		}

		return doc;
	}

	#createDocumentActions(): Object
	{
		return {
			openInternalDocument: (target = {}) => {
				return this.#documentLinkNavigation?.openInternalDocument(target) ?? Promise.resolve('rejected');
			},
			archive: (documentId) => {
				// Confirm (with the optional "with nested" checkbox) lives in the sidebar
				// archiveDocument use-case, mirroring the delete action below.
				const doc = this.#resolveLoadedDocument(documentId);
				if (doc && this.#sidebarFeature)
				{
					void this.#sidebarFeature.actions.archiveDocument(doc);
				}
			},
			restore: (documentId) => {
				const doc = this.#resolveLoadedDocument(documentId);
				if (doc && this.#sidebarFeature)
				{
					void this.#sidebarFeature.actions.restoreDocument(doc);
				}
			},
			delete: (documentId) => {
				const doc = this.#resolveLoadedDocument(documentId);
				if (doc && this.#sidebarFeature)
				{
					void this.#sidebarFeature.actions.deleteDocument(doc);
				}
			},
			restoreFromTrash: (documentId, hints = {}) => {
				void this.#restoreDocumentFromTrash(documentId, hints);
			},
			hardDelete: (documentId, hints = {}) => {
				void this.#hardDeleteDocument(documentId, hints);
			},
		};
	}

	async #restoreDocumentFromTrash(documentId: number, hints: Object = {}): Promise<void>
	{
		const doc = this.#resolveLoadedDocument(documentId);
		// Editor passes the freshest recycleBinId/isOrphan via hints — routeDocumentContext.document
		// stays at its initial-load snapshot and is stale after a push-driven trash flip.
		const recycleBinId = Number(hints?.recycleBinId) || Number(doc?.recycleBinId) || 0;
		const isOrphan = Type.isBoolean(hints?.isOrphan) ? hints.isOrphan : Boolean(doc?.isOrphan);
		if (!doc || recycleBinId <= 0)
		{
			return;
		}

		const recycleBinService = new RecycleBinService();
		let targetCollectionId = null;
		if (isOrphan)
		{
			const result = await openOrphanRestorePopup({
				documentTitle: String(doc.title || ''),
				canCreateCollection: Boolean(this.#sidebarFeature?.state?.permissions?.canEditCollections),
				onCreateCollection: (name: string) => this.#createCollectionForRestore(recycleBinService, name),
			});
			if (!result)
			{
				return;
			}

			targetCollectionId = Number(result.collectionId) || null;
		}

		let restoredDocumentId = 0;
		try
		{
			const result = await recycleBinService.restoreDocument(recycleBinId, targetCollectionId);
			restoredDocumentId = Number(result?.documentId) || 0;
		}
		catch (error)
		{
			this.#notify(Loc.getMessage('NOTE_RECYCLEBIN_PAGE_ERROR_GENERIC') || '', 'error');

			return;
		}

		this.#notify(Loc.getMessage('NOTE_RECYCLEBIN_PAGE_RESTORE_SUCCESS') || '');

		const currentRoute = this.#router?.currentRoute?.value;
		const currentRouteName = String(currentRoute?.name || '');
		const currentDocId = Number(currentRoute?.params?.id) || 0;

		if (restoredDocumentId > 0 && currentRouteName === ROUTE_NAME_DOCUMENT)
		{
			if (currentDocId === restoredDocumentId)
			{
				// Already on the restored document's page; the route stays the same,
				// so refresh resolver state manually to flip the editor out of trashed mode.
				void this.#syncRouteState(false, true);
			}
			else
			{
				void this.#router?.push?.({ name: ROUTE_NAME_DOCUMENT, params: { id: restoredDocumentId } });
			}

			return;
		}

		void this.#router?.push?.({ name: ROUTE_NAME_RECYCLE_BIN });
	}

	async #createCollectionForRestore(
		recycleBinService: RecycleBinService,
		name: string,
	): Promise<{ id: number, title: string } | null>
	{
		try
		{
			return await recycleBinService.createCollection(name);
		}
		catch (error)
		{
			this.#notify(error?.message || (Loc.getMessage('NOTE_RECYCLEBIN_PAGE_ERROR_GENERIC') || ''), 'error');

			return null;
		}
	}

	async #hardDeleteDocument(documentId: number, hints: Object = {}): Promise<void>
	{
		const doc = this.#resolveLoadedDocument(documentId);
		const recycleBinId = Number(hints?.recycleBinId) || Number(doc?.recycleBinId) || 0;
		if (!doc || recycleBinId <= 0)
		{
			return;
		}

		const confirmed = await this.#confirmHardDelete(String(doc.title || ''));
		if (!confirmed)
		{
			return;
		}

		try
		{
			await new RecycleBinService().hardDeleteDocument(recycleBinId);
		}
		catch
		{
			this.#notify(Loc.getMessage('NOTE_RECYCLEBIN_PAGE_ERROR_GENERIC') || '', 'error');

			return;
		}

		this.#notify(Loc.getMessage('NOTE_RECYCLEBIN_PAGE_HARD_DELETE_SUCCESS') || '');
		void this.#router?.push?.({ name: ROUTE_NAME_RECYCLE_BIN });
	}

	#confirmHardDelete(title: string): Promise<boolean>
	{
		return new Promise((resolve) => {
			let resolved = false;
			const finish = (value: boolean): void => {
				if (resolved)
				{
					return;
				}

				resolved = true;
				resolve(value);
			};

			const message = Loc.getMessage('NOTE_APP_HARD_DELETE_CONFIRM_MESSAGE', {
				'#TITLE#': Text.encode(String(title || '')),
			}) || '';

			const content = Tag.render`
				<div class="note-app-hard-delete-confirm-content">
					${message}
				</div>
			`;

			const dialog = new Dialog({
				title: Loc.getMessage('NOTE_APP_HARD_DELETE_CONFIRM_TITLE') || '',
				content,
				hasOverlay: true,
				overlay: true,
				width: 420,
				centerButtons: [
					new Button({
						text: Loc.getMessage('NOTE_APP_HARD_DELETE_CONFIRM_CANCEL') || '',
						size: ButtonSize.LARGE,
						style: AirButtonStyle.FILLED,
						useAirDesign: true,
						dataset: { testid: 'note-dialog-cancel' },
						onclick: () => {
							finish(false);
							dialog.hide();
						},
					}),
					new Button({
						text: Loc.getMessage('NOTE_APP_HARD_DELETE_CONFIRM_OK') || '',
						size: ButtonSize.LARGE,
						style: AirButtonStyle.PLAIN,
						useAirDesign: true,
						dataset: { testid: 'note-dialog-confirm' },
						onclick: () => {
							finish(true);
							dialog.hide();
						},
					}),
				],
				events: {
					onHide: () => {
						finish(false);
					},
				},
			});

			NoteThemeContext.themeDialog(dialog, content);

			dialog.show();
		});
	}

	#notify(content: string, category: string = 'success'): void
	{
		if (!content)
		{
			return;
		}

		const show = category === 'error' ? notifyError : notify;
		show({ content, category, position: 'top-right' });
	}
}
