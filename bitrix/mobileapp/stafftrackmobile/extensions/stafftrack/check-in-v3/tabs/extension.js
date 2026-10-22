/**
 * @module stafftrack/check-in-v3/tabs
 */
jn.define('stafftrack/check-in-v3/tabs', (require, exports, module) => {
	const { MemoryStorage } = require('native/memorystore');
	const { requireLazy } = require('require-lazy');
	const { TabId } = require('stafftrack/check-in-v3/tabs/src/tab-id');
	const { Type } = require('type');
	const { isESClass } = require('utils/type');

	// keep v2 event name: timemanmobile emits it as a hardcoded string
	const SET_TAB_LABEL_EVENT = 'stafftrack.check-in-v2.tabs:set-tab-label';

	// contract with stafftrack/entry, which writes the intent right before revealing the entry
	const PENDING_TAB_STORAGE_ID = 'stafftrack.check-in';
	const PENDING_TAB_KEY = 'pendingTab';
	const PENDING_TAB_TTL = 60000;

	// The waits of an init - the lazy loads and the preload of the tab - have no bound of their own,
	// so a wait that never settles would keep its tab in the stub until the app is restarted.
	const TAB_INIT_TIMEOUT = 15000;

	// A content shown before the shell reports its view as on screen is dropped by the native side:
	// the tab keeps the stub of the constructor while this side counts the tab as inited. The path
	// that hits it is the programmatic one - the shell is still laying itself out when the intent
	// switches the tab - so the show waits for the report instead of racing it. The bound keeps a
	// shell that never reports from leaving the tab in its stub forever.
	const VIEW_SHOWN_TIMEOUT = 5000;

	const withTimeout = (promise, description) => {
		let timer = null;

		const bound = new Promise((resolve, reject) => {
			timer = setTimeout(
				() => reject(new Error(`${description} did not settle in ${TAB_INIT_TIMEOUT}ms`)),
				TAB_INIT_TIMEOUT,
			);
		});

		return Promise.race([promise, bound]).finally(() => clearTimeout(timer));
	};

	class Tabs
	{
		constructor({ tabs, unavailableTabIds = [] })
		{
			this.tabsWidget = tabs;
			this.nestedWidgets = tabs.nestedWidgets();
			this.unavailableTabIds = unavailableTabIds;

			// the widget the content of a tab was put into: a tab counts as inited only while its
			// own widget is still the one the shell hands out, so content lost with a replaced
			// widget is shown again instead of staying a stub
			this.tabContentWidgets = new Map();
			this.initingTabs = new Set();
			this.pendingTabStorage = new MemoryStorage(PENDING_TAB_STORAGE_ID);
			this.viewShown = this.#waitForViewShown();

			this.#makeTabImplementations();
			this.#showStubs();

			const codeOfFirstTabWithAlreadyShownStub = Object.keys(this.nestedWidgets)[0];

			BX.onViewLoaded(() => {
				this.nestedWidgets = this.tabsWidget.nestedWidgets();

				if (Application.getPlatform() !== 'ios')
				{
					this.#showStubs(codeOfFirstTabWithAlreadyShownStub);
				}
				this.#bindEvents();

				if (!this.#applyPendingTab())
				{
					void this.#initTabById(tabs.getCurrentItem().id);
				}
			});
		}

		/**
		 * Subscribed in the constructor, before the shell can report anything: the report of a view
		 * arrives once, and a listener bound later would wait for a report that already happened.
		 *
		 * @return {Promise<void>} settles on the report of the shell or on the bound above it
		 */
		#waitForViewShown()
		{
			return new Promise((resolve) => {
				const timer = setTimeout(resolve, VIEW_SHOWN_TIMEOUT);
				const settle = () => {
					clearTimeout(timer);
					resolve();
				};

				try
				{
					this.tabsWidget.on('onViewShown', settle);
				}
				catch (error)
				{
					// a shell without the event is left to the bound: it is not a reason to skip the show
					console.error(error);
				}
			});
		}

		#makeTabImplementations()
		{
			this.tabImplementations = Object.fromEntries(
				Object.values(TabId).map((tabId) => [
					tabId,
					`stafftrack:layout/check-in-v3/tabs/${tabId}`,
				]),
			);
		}

		#showStubs(codeOfFirstTabWithAlreadyShownStub = null)
		{
			Object.entries(this.tabImplementations).forEach(([tabCode, extensionPath]) => {
				if (tabCode === codeOfFirstTabWithAlreadyShownStub)
				{
					return;
				}

				const { Stub } = require(`${extensionPath.replace(':', '/')}/stub`);

				this.nestedWidgets[tabCode]?.showComponent(new Stub({}));
			});
		}

		#bindEvents()
		{
			this.tabsWidget.on('onTabSelected', (tab, changed) => this.#onTabSelected(tab, changed));
			BX.addCustomEvent(SET_TAB_LABEL_EVENT, (payload) => this.#setTabLabel(payload));
			// nothing is unbound here: the shell is built once per tab context and MemoryStorage
			// exposes no way to drop a listener
			this.pendingTabStorage.on('changed', ({ key }) => {
				if (key === PENDING_TAB_KEY)
				{
					this.#applyPendingTab();
				}
			});
		}

		/**
		 * @return {boolean} whether the shell switched to the requested tab
		 */
		#applyPendingTab()
		{
			const tabId = this.#consumePendingTabId();
			if (tabId === null || !this.#selectTab(tabId))
			{
				return false;
			}

			void this.#initTabById(tabId);

			return true;
		}

		/**
		 * Reads the intent and clears it right away: a request that could not be applied must not
		 * take the employee off the default tab on the next visit.
		 *
		 * @return {string|null}
		 */
		#consumePendingTabId()
		{
			const intent = this.pendingTabStorage.getSync(PENDING_TAB_KEY);
			if (!Type.isPlainObject(intent))
			{
				return null;
			}

			void this.pendingTabStorage.set(PENDING_TAB_KEY, null);

			const { tabId, requestedAt } = intent;
			if (!Object.values(TabId).includes(tabId) || this.#isTabUnavailable(tabId))
			{
				return null;
			}

			if (!Type.isNumber(requestedAt) || Date.now() - requestedAt > PENDING_TAB_TTL)
			{
				return null;
			}

			return tabId;
		}

		/**
		 * @return {boolean}
		 */
		#selectTab(tabId)
		{
			if (!this.nestedWidgets[tabId] || !Type.isFunction(this.tabsWidget.setActiveItem))
			{
				return false;
			}

			try
			{
				this.tabsWidget.setActiveItem(tabId);
			}
			catch (error)
			{
				console.error(error);

				return false;
			}

			return true;
		}

		#setTabLabel({ tabId, label = '' } = {})
		{
			if (!tabId || !this.nestedWidgets[tabId])
			{
				return;
			}

			this.tabsWidget.updateItem(tabId, { label: String(label) });
		}

		#onTabSelected({ id: tabId }, changed)
		{
			if (changed)
			{
				void this.#initTabById(tabId);
			}

			// keep v2 event name: timemanmobile listens to it as a hardcoded string
			BX.postComponentEvent('stafftrack.check-in-v2.tabs:onTabSelected', [{ tabId, changed }]);
		}

		#isTabUnavailable(tabId)
		{
			return this.unavailableTabIds.includes(tabId);
		}

		async #initTabById(id)
		{
			const widget = this.nestedWidgets[id];
			if (!widget)
			{
				return;
			}

			// a programmatic switch calls this both explicitly and through onTabSelected,
			// so the guard has to cover the calls still awaiting their content
			if (this.initingTabs.has(id) || this.tabContentWidgets.get(id) === widget)
			{
				return;
			}

			// The waits below outlast a switch away and back, so the mark is set before them: without
			// it the round trip starts a second init of the same tab and both of them show a component.
			this.initingTabs.add(id);

			try
			{
				const contentPath = `${this.tabImplementations[id]}/content`;
				const preloadPath = `${this.tabImplementations[id]}/preload`;

				const [contentExports, preloadData] = await withTimeout(
					Promise.all([
						requireLazy(contentPath, false),
						requireLazy(preloadPath, false).then((preloadExports) => preloadExports?.preload?.() ?? {}),
						// bounded on its own, so it cannot hold the init past the bound of the waits above
						this.viewShown,
					]),
					`init of tab '${id}'`,
				);

				const { Content } = contentExports ?? {};

				if (!Content || isESClass(Content) || !Type.isFunction(Content))
				{
					console.error(`Content is not a function in tab '${id}' (${contentPath})`);

					return;
				}

				widget.showComponent(
					Content({
						preloadData,
						tabsWidget: this.tabsWidget,
						parentWidget: widget,
						tabId: id,
						isTabUnavailable: this.#isTabUnavailable(id),
					}),
				);

				this.tabContentWidgets.set(id, widget);
			}
			catch (error)
			{
				console.error(`Tab '${id}' was not initialized`, error);
			}
			finally
			{
				// An init that ended without content leaves the tab open to another attempt.
				this.initingTabs.delete(id);
			}
		}
	}

	module.exports = { Tabs, SET_TAB_LABEL_EVENT };
});
