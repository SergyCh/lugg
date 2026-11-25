import { Dom, Tag, Type } from 'main.core';
import { Dialog } from 'ui.system.dialog';
import 'main.sidepanel';

import { CatalogEmptyState } from './empty-state';
import { CatalogPopupPositioner } from './popup-positioner';
import { CatalogPopupView } from './popup-view';
import { CatalogSkeleton } from './skeleton';
import { TabController } from './tab-controller';
import { CatalogState, type CatalogStateValue } from './components/popup-state-dropdown';
import { sendCatalogAnalytics } from './utils/analytics';
import { MY_TAB_ID } from './constants';
import { type TabConfig } from './catalog';

const SEARCH_DEBOUNCE_MS = 300;
const SKELETON_TILES = 5;
const EMPTY_TILES_ON_PAGINATION = 3;
const SCROLL_THRESHOLD_PX = 60;

export class CatalogPopup
{
	#tabs: Array<TabConfig>;
	#pageSize: number;
	#forceEmpty: boolean;
	#newAppsCount: number;
	#controllers: Map<string, TabController> = new Map();
	#emptyState: CatalogEmptyState;
	#skeleton: CatalogSkeleton;
	#positioner: CatalogPopupPositioner;
	#activeTabId: string | null = null;
	#onCloseHandlers: Array<() => void> = [];
	#stateSelectedByUser: boolean = false;
	#responseStateApplied: boolean = false;

	#dialog: Dialog | null = null;
	#isShown: boolean = false;
	#bindNode: HTMLElement | null = null;
	#rootNode: HTMLElement | null = null;
	#view: CatalogPopupView | null = null;
	#searchTimer: number | null = null;
	#onNewAppsCount: ((value: number) => void) | null = null;

	constructor(options: {
		tabs: Array<TabConfig>,
		pageSize: number,
		forceEmpty?: boolean,
		newAppsCount?: number,
		onNewAppsCount?: (value: number) => void,
	})
	{
		this.#tabs = options.tabs;
		this.#pageSize = options.pageSize;
		this.#forceEmpty = options.forceEmpty === true;
		this.#onNewAppsCount = options.onNewAppsCount ?? null;
		this.#newAppsCount = Type.isNumber(options.newAppsCount) && options.newAppsCount > 0
			? Math.trunc(options.newAppsCount)
			: 0;

		for (const tab of this.#tabs)
		{
			this.#controllers.set(tab.id, new TabController(tab, this.#pageSize));
		}

		this.#skeleton = new CatalogSkeleton();
		this.#emptyState = new CatalogEmptyState();
		this.#positioner = new CatalogPopupPositioner({
			getRootNode: () => this.#rootNode,
			getBindNode: () => this.#bindNode,
			onReposition: () => this.#view?.updateSubtitleClamps(),
		});
	}

	subscribeOnClose(handler: () => void): void
	{
		this.#onCloseHandlers.push(handler);
	}

	isShown(): boolean
	{
		return this.#isShown;
	}

	setNewAppsCount(value: number): void
	{
		this.#newAppsCount = Type.isNumber(value) && value > 0 ? Math.trunc(value) : 0;
		this.#view?.setNewAppsCount(this.#newAppsCount);
	}

	show(bindNode: HTMLElement | null): void
	{
		if (bindNode)
		{
			this.#bindNode = bindNode;
		}

		if (this.#dialog === null)
		{
			this.#rootNode = this.#forceEmpty
				? Tag.render`<div></div>`
				: Tag.render`<div class="vibecode-catalog__dialog-root"></div>`;
			this.#resetViewState();
			this.#setRootContent(
				this.#forceEmpty
					? this.#emptyState.render()
					: this.#skeleton.renderPopup(SKELETON_TILES),
			);
			this.#dialog = new Dialog({
				hasHorizontalPadding: false,
				hasVerticalPadding: false,
				content: this.#rootNode,
				hasCloseButton: true,
				hasOverlay: true,
				disableScrolling: this.#forceEmpty,
				closeByEsc: true,
				closeByClickOutside: true,
				events: {
					onShow: () => {
						this.#isShown = true;
						this.#positioner.bind();
						this.#syncLayout();
						sendCatalogAnalytics({
							event: 'open_popup',
							p1: this.#forceEmpty ? 'empty' : 'normal',
						});
					},
					onAfterShow: () => {
						this.#syncLayout();
						this.#view?.focusSearch();
					},
					onHide: () => this.#fireCloseHandlers(),
				},
			});
			if (!this.#forceEmpty)
			{
				this.#initializePopup();
			}
		}
		else if (this.#isShown)
		{
			this.#syncLayout();
			this.#view?.focusSearch();

			return;
		}

		this.#dialog.show();
	}

	#initializePopup(): void
	{
		if (!this.#rootNode || this.#dialog === null)
		{
			return;
		}

		this.#stateSelectedByUser = false;
		this.#responseStateApplied = false;

		const initialState = this.#resolveInitialState();
		this.#applyStateToController(initialState);

		this.#resetViewState();
		this.#view = new CatalogPopupView({
			tabs: this.#tabs,
			newAppsCount: this.#newAppsCount,
			initialState,
			onTabSelect: (tabId: string) => this.#switchTo(tabId),
			onStateSelect: (state: string) => {
				this.#stateSelectedByUser = true;
				this.#selectState(state);
			},
			onReloadRequested: () => this.#reloadActiveState(),
			onSearchInput: () => this.#scheduleSearch(),
			onSearchClear: () => {
				this.#clearSearchTimer();
				this.#applySearch();
			},
			onScroll: () => this.#onMaybeLoadMore(),
			onItemOpen: () => this.close(),
			useSearch: true,
			initialSkeletonTiles: SKELETON_TILES,
			paginationSkeletonTiles: EMPTY_TILES_ON_PAGINATION,
		});
		this.#setRootContent(this.#view.render());
		this.#setInitialTab();

		this.#syncLayout();
		this.#view?.focusSearch();
	}

	close(): void
	{
		this.#dialog?.hide();
	}

	#fireCloseHandlers(): void
	{
		this.#positioner.reset();

		if (this.#searchTimer)
		{
			clearTimeout(this.#searchTimer);
			this.#searchTimer = null;
		}

		this.#isShown = false;
		this.#activeTabId = null;
		this.#view?.destroy();
		this.#dialog = null;
		this.#bindNode = null;
		this.#rootNode = null;
		this.#view = null;

		for (const handler of this.#onCloseHandlers)
		{
			handler();
		}
	}

	#setRootContent(content: HTMLElement): void
	{
		if (!this.#rootNode)
		{
			return;
		}

		Dom.clean(this.#rootNode);
		Dom.append(content, this.#rootNode);
	}

	#resetViewState(): void
	{
		this.#view?.destroy();
		this.#view = null;
	}

	#resolveInitialState(): CatalogStateValue
	{
		return this.#newAppsCount > 0 ? CatalogState.New : CatalogState.Active;
	}

	#setInitialTab(): void
	{
		const firstTab = this.#tabs[0];

		if (!firstTab)
		{
			return;
		}

		this.#activeTabId = firstTab.id;
		this.#view?.setActiveTab(firstTab.id);
		this.#renderList();
		void this.#loadIfNeeded(firstTab.id).then(() => this.#applyStateFromResponse());
	}

	#applyStateFromResponse(): void
	{
		if (this.#responseStateApplied || this.#stateSelectedByUser || this.#activeTabId !== MY_TAB_ID)
		{
			return;
		}

		const ctrl = this.#controllers.get(MY_TAB_ID);
		const newAppsCount = ctrl?.getNewAppsCount() ?? null;

		if (!ctrl || newAppsCount === null || ctrl.hasQuery())
		{
			return;
		}

		this.#responseStateApplied = true;
		this.setNewAppsCount(newAppsCount);
		// the value came from the server, so the owner of the badge learns it too instead of
		// waiting for its own recount to land
		this.#onNewAppsCount?.(this.#newAppsCount);

		const state = ctrl.getState();

		if (state === CatalogState.Active && newAppsCount > 0)
		{
			this.#applyState(CatalogState.New);

			return;
		}

		// An empty slice is enough on its own: the counter and the listing are two different
		// reads, and waiting for both to agree would leave the catalog sitting on a slice
		// that has nothing to show.
		if (state === CatalogState.New && ctrl.getItems().length === 0)
		{
			this.#applyState(CatalogState.Active);
		}
	}

	#applyState(state: CatalogStateValue): void
	{
		// the list is re-rendered from scratch below, so a focused item would be dropped; the
		// slice menu closed right after takes the focus with it just the same
		const shouldMoveFocus = this.#view?.isFocusInsideList() === true
			|| this.#view?.isStateMenuOpen() === true;

		this.#view?.closeStateMenu();
		this.#view?.setState(state);
		this.#selectState(state);

		if (shouldMoveFocus)
		{
			this.#view?.focusStateChip();
		}
	}

	#applyStateToController(state: CatalogStateValue): boolean
	{
		const ctrl = this.#controllers.get(MY_TAB_ID);

		if (!ctrl || ctrl.getState() === state)
		{
			return false;
		}

		ctrl.setState(state);
		ctrl.reset();

		return true;
	}

	#switchTo(tabId: string): void
	{
		sendCatalogAnalytics({ event: 'click_tab', p1: tabId });

		const tab = this.#tabs.find((t) => t.id === tabId);
		if (Type.isStringFilled(tab?.navigateUrl))
		{
			BX.SidePanel.Instance.open(tab.navigateUrl);

			return;
		}

		const isSameTab = this.#activeTabId === tabId;
		this.#activeTabId = tabId;
		this.#view?.setActiveTab(tabId);

		if (!isSameTab)
		{
			this.#renderList();
		}

		void this.#loadIfNeeded(tabId);
	}

	#selectState(state: string): void
	{
		if (!this.#applyStateToController(state))
		{
			return;
		}

		this.#activeTabId = MY_TAB_ID;
		this.#view?.setActiveTab(MY_TAB_ID);
		this.#renderList();
		void this.#loadIfNeeded(MY_TAB_ID);
	}

	#reloadActiveState(): void
	{
		if (this.#activeTabId === null)
		{
			return;
		}

		const ctrl = this.#controllers.get(this.#activeTabId);
		if (!ctrl || ctrl.getState() === CatalogState.All)
		{
			return;
		}

		void ctrl.refresh().then(() => this.#renderList());
	}

	async #loadIfNeeded(tabId: string): Promise<void>
	{
		const ctrl = this.#controllers.get(tabId);

		if (!ctrl || !ctrl.shouldLoadMore())
		{
			return;
		}

		const loadPromise = ctrl.loadNext();
		this.#renderList();

		try
		{
			await loadPromise;
		}
		catch (error)
		{
			console.error('[vibecodeconnector.catalog] failed to load tab', tabId, error);
		}

		if (this.#activeTabId !== null)
		{
			this.#renderList();
		}
	}

	#renderList(): void
	{
		if (!this.#view || !this.#activeTabId)
		{
			return;
		}

		this.#view.renderList({
			activeTabId: this.#activeTabId,
			controllers: this.#controllers,
		});
		this.#syncLayout();
	}

	#onMaybeLoadMore(): void
	{
		if (!this.#view || !this.#activeTabId)
		{
			return;
		}

		const ctrl = this.#controllers.get(this.#activeTabId);

		if (!ctrl || !ctrl.shouldLoadMore())
		{
			return;
		}

		if (this.#view.isScrollThresholdReached(SCROLL_THRESHOLD_PX))
		{
			void this.#loadIfNeeded(this.#activeTabId);
		}
	}

	#applySearch(): void
	{
		const query = this.#view?.getSearchQuery() ?? '';

		for (const ctrl of this.#controllers.values())
		{
			ctrl.setQuery(query);
		}

		if (this.#activeTabId)
		{
			this.#renderList();
			void this.#loadIfNeeded(this.#activeTabId);
		}
	}

	#scheduleSearch(): void
	{
		this.#clearSearchTimer();
		this.#searchTimer = setTimeout(() => {
			this.#searchTimer = null;
			this.#applySearch();
		}, SEARCH_DEBOUNCE_MS);
	}

	#clearSearchTimer(): void
	{
		if (this.#searchTimer)
		{
			clearTimeout(this.#searchTimer);
			this.#searchTimer = null;
		}
	}

	#syncLayout(): void
	{
		this.#view?.updateSubtitleClamps();
		this.#positioner.position();
	}
}
