/**
 * @module stafftrack/check-in-v3/tabs
 */
jn.define('stafftrack/check-in-v3/tabs', (require, exports, module) => {
	const { MemoryStorage } = require('native/memorystore');
	const { requireLazy } = require('require-lazy');
	const { IntroClipRun } = require('stafftrack/check-in-v3/intro-clip');
	const {
		getDeviceWorkReportCounter,
		getDeviceWorkReportCounterApplicability,
		readWorkReportCounter,
	} = require('stafftrack/check-in-v3/work-report-counter');
	const { TabId } = require('stafftrack/check-in-v3/tabs/src/tab-id');
	const { Type } = require('type');
	const { isESClass } = require('utils/type');

	const {
		CheckInV3Analytics,
		OpenTabElementEnum,
	} = require('stafftrack/check-in-v3/analytics');

	const TAB_ELEMENT_MAP = {
		[TabId.WORK_DAYS]: 'WORKDAYS_TAB',
		[TabId.WORK_REPORTS]: 'REPORTS_TAB',
	};

	// keep v2 event name: timemanmobile emits it as a hardcoded string
	const SET_TAB_LABEL_EVENT = 'stafftrack.check-in-v2.tabs:set-tab-label';

	// Posted to every context by communication of the module mobile once it has taken the user counters in. It keeps
	// them on the device only a moment later, so the counter is read off the event.
	const USER_COUNTERS_UPDATED_EVENT = 'onUpdateUserCounters';
	// communication answers it with USER_COUNTERS_UPDATED_EVENT out of its memory, to the component the request names
	const REQUEST_USER_COUNTERS_EVENT = 'requestUserCounters';
	const COUNTERS_COMPONENT = 'communication';
	// contract with CheckInTab of the server, which opens the shell under this code from the tab and from More
	const TABS_COMPONENT_CODE = 'stafftrack.check-in-v3.tabs';

	// contract with stafftrack/entry, which writes the intent right before revealing the entry
	const PENDING_TAB_STORAGE_ID = 'stafftrack.check-in';
	const PENDING_TAB_KEY = 'pendingTab';
	const PENDING_TAB_TTL = 60000;

	// The waits of an init - the lazy loads and the preload of the tab - have no bound of their own,
	// so a wait that never settles would keep its tab in the stub until the app is restarted.
	const TAB_INIT_TIMEOUT = 15000;

	// A failed load is tried again under the same intro: a bundle that did not arrive or a wait cut off by its
	// bound may get through. A factory that threw will not - jn.require keeps handing out its empty exports.
	const TAB_INIT_ATTEMPTS = 3;
	// A moment for a dropped connection to come back, short next to the bound of an attempt.
	const TAB_INIT_RETRY_DELAY = 1000;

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

	const pause = (delay) => new Promise((resolve) => {
		setTimeout(resolve, delay);
	});

	const workReportsLabelOf = (counter) => (counter > 0 ? '1' : '');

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
			// the stub each tab shows now: the one an opening of its tab begins in (see #beginIntroInStub)
			this.tabStubs = new Map();
			this.initingTabs = new Set();
			this.pendingTabStorage = new MemoryStorage(PENDING_TAB_STORAGE_ID);
			this.viewShown = this.#waitForViewShown();
			// the label the counter on the device put on the work reports tab last, null while it has put none
			this.workReportsLabelOfCounter = null;
			this.userCountersListener = null;
			this.#unfollowWorkReportCounterOnClose();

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
				this.#followWorkReportCounter();
				this.#putWorkReportsLabelFromDevice();
				this.#askForUserCounters();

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
				const stub = new Stub({});

				this.nestedWidgets[tabCode]?.showComponent(stub);
				this.tabStubs.set(tabCode, stub);
			});
		}

		/**
		 * Tells the stub of a tab that its tab is being opened. Told as the init of the tab starts, before
		 * its waits: a stub that plays something while the tab loads starts it now.
		 *
		 * @param {?LayoutComponent} stub
		 * @param {IntroClipRun} introClipRun the run of this opening, which the stub plays and the content
		 *   reports its day to
		 */
		#beginIntroInStub(stub, introClipRun)
		{
			if (!Type.isFunction(stub?.beginIntro))
			{
				return;
			}

			try
			{
				stub.beginIntro(introClipRun);
			}
			catch (error)
			{
				// a stub that failed is no reason to keep its tab from the content
				console.error(error);
			}
		}

		/**
		 * Offers the content of a tab to the stub its opening began in. A stub that plays the loop keeps the
		 * content under it, and the tab is not handed to showComponent - which would take the loop away and
		 * start a new one from its first frame.
		 *
		 * @param {string} tabId
		 * @param {?LayoutComponent} stub the stub the init of the tab began in
		 * @param {LayoutComponent} content
		 * @return {boolean} whether the stub took the content
		 */
		#embedInStub(tabId, stub, content)
		{
			// A stub shown over it since then is the one on screen: content kept in the old one would be kept
			// out of sight.
			if (this.tabStubs.get(tabId) !== stub || !Type.isFunction(stub?.embedContent))
			{
				return false;
			}

			try
			{
				return stub.embedContent(content) === true;
			}
			catch (error)
			{
				console.error(error);

				return false;
			}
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

		/**
		 * The label the server put on the tab when the screen was built may be older than the counter communication
		 * keeps on the device, so the label follows that counter while the screen is open: it is put from the device
		 * once the view is loaded, and again whenever communication reports that the counter came on or went out.
		 * Without a counter the label stays as it is, and so it does where the last sync said the counter does not
		 * apply to the user - an old timeman, the switch of the server: the device keeps a zero for them, while the
		 * server puts the label by its rule.
		 */
		#putWorkReportsLabelFromDevice()
		{
			try
			{
				this.#putWorkReportsLabelOfCounter(getDeviceWorkReportCounter());
			}
			catch (error)
			{
				// the label is a hint, and no reason to keep the tabs from their content
				console.error(error);
			}
		}

		/**
		 * The counters communication reported before the view was loaded went by unheard, and the device may not
		 * keep them yet: communication is asked to report the ones of its memory to this screen once more.
		 */
		#askForUserCounters()
		{
			try
			{
				BX.postComponentEvent(
					REQUEST_USER_COUNTERS_EVENT,
					[{ component: TABS_COMPONENT_CODE }],
					COUNTERS_COMPONENT,
				);
			}
			catch (error)
			{
				// the label is a hint, and no reason to keep the tabs from their content
				console.error(error);
			}
		}

		/**
		 * Bound once however often the view is loaded, and unbound once the screen is closed.
		 */
		#followWorkReportCounter()
		{
			if (this.userCountersListener !== null)
			{
				return;
			}

			this.userCountersListener = (userCounters) => this.#putWorkReportsLabelFromUserCounters(userCounters);
			BX.addCustomEvent(USER_COUNTERS_UPDATED_EVENT, this.userCountersListener);
		}

		#unfollowWorkReportCounterOnClose()
		{
			try
			{
				this.tabsWidget.on('onViewRemoved', () => {
					if (this.userCountersListener !== null)
					{
						BX.removeCustomEvent(USER_COUNTERS_UPDATED_EVENT, this.userCountersListener);
						this.userCountersListener = null;
					}
				});
			}
			catch (error)
			{
				// without the event the listener goes with the context of the screen, as the other ones of the shell do
				console.error(error);
			}
		}

		/**
		 * Only a change of the counter puts the label. Once the report is sent, the list of the reports puts the
		 * label out through SET_TAB_LABEL_EVENT, and that event starts a sync: the counters reported until the sync
		 * answers still carry the counter from before, and putting it again would light the label up for that while.
		 *
		 * @param {?Record<string, Record<string, number>>} userCounters
		 */
		#putWorkReportsLabelFromUserCounters(userCounters)
		{
			try
			{
				const counter = readWorkReportCounter(userCounters);
				if (counter !== null && workReportsLabelOf(counter) !== this.workReportsLabelOfCounter)
				{
					this.#putWorkReportsLabelOfCounter(counter);
				}
			}
			catch (error)
			{
				// the label is a hint, and no reason to keep the report from the other listeners
				console.error(error);
			}
		}

		/**
		 * @param {number|null} counter
		 */
		#putWorkReportsLabelOfCounter(counter)
		{
			if (counter === null || getDeviceWorkReportCounterApplicability() === false)
			{
				return;
			}

			const label = workReportsLabelOf(counter);
			this.#setTabLabel({ tabId: TabId.WORK_REPORTS, label });
			this.workReportsLabelOfCounter = label;
		}

		#onTabSelected({ id: tabId }, changed)
		{
			if (changed)
			{
				void this.#initTabById(tabId);

				const elementKey = TAB_ELEMENT_MAP[tabId];
				if (elementKey)
				{
					CheckInV3Analytics.sendOpenTab(OpenTabElementEnum[elementKey]);
				}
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

			// The waits below - every attempt of the load and the pauses between them - outlast a switch away
			// and back, so the mark is set before them: without it the round trip starts a second init of the
			// same tab and both of them show a component.
			this.initingTabs.add(id);

			// The run of the intro clip of THIS opening of the tab. It is made here, where an opening
			// begins, and handed to both parties that need one answer about it: the stub, which plays
			// the clip while the tab loads and keeps the content under it, and the content, which reports
			// through it when its day is ready. Not held by the module of the clip - see IntroClipRun on
			// why a run that outlived the opening made the section open on the shimmer of the loading map
			// every time but the first. Made for every tab and begun by none but a stub that has a clip:
			// a run nobody begins arms no timer and starts no measure. A retry of the load is not a new
			// opening: every attempt goes under this one run.
			//
			// Outside the try so that the finally can reach it - see there.
			const introClipRun = new IntroClipRun({ perfLabel: id === TabId.SHIFTS ? null : id });
			// Whether the content of the tab is on screen, and so is the one to end the measure of the
			// cover. Read in the finally, which is the only place that sees every way out of this init.
			let isContentShown = false;

			try
			{
				// The stub that starts the loop is the one to keep the content. Taken from the map and not
				// from the constructor: on Android the stubs of all tabs but the first are shown a second time
				// once the view has loaded.
				const stub = this.tabStubs.get(id);
				this.#beginIntroInStub(stub, introClipRun);

				const loaded = await this.#loadTab(id);
				if (!loaded)
				{
					return;
				}

				// Not retried: a content does its work in its constructor, and a second one would do it again.
				const { Content, preloadData } = loaded;
				const content = Content({
					preloadData,
					tabsWidget: this.tabsWidget,
					parentWidget: widget,
					tabId: id,
					isTabUnavailable: this.#isTabUnavailable(id),
					introClipRun,
				});

				if (!this.#embedInStub(id, stub, content))
				{
					widget.showComponent(content);
				}

				isContentShown = true;
				this.tabContentWidgets.set(id, widget);
			}
			catch (error)
			{
				console.error(`Tab '${id}' was not initialized`, error);
			}
			finally
			{
				// An init that ended without content leaves the tab open to another opening.
				this.initingTabs.delete(id);
				// The stub or the content ends the measure of the cover once the content is on screen. Without a
				// content nobody would - after the last attempt of the load failed, or after the content threw on
				// being built or shown - so it is ended here, once. Asked of the run, so it stays a no-op for an
				// opening that never had a measure.
				if (!isContentShown)
				{
					introClipRun.endMeasure('tab-init');
				}
			}
		}

		/**
		 * The load step of an init - the code of the content, the preload of the tab and the report of the view -
		 * made up to TAB_INIT_ATTEMPTS times, with a pause before every retry.
		 *
		 * @param {string} id
		 * @param {number} [attempt]
		 * @return {Promise<?{Content: Function, preloadData: *}>} null once the last attempt has failed
		 */
		async #loadTab(id, attempt = 1)
		{
			try
			{
				return await this.#loadTabOnce(id);
			}
			catch (error)
			{
				console.error(`Tab '${id}' was not initialized, attempt ${attempt} of ${TAB_INIT_ATTEMPTS}`, error);
			}

			if (attempt >= TAB_INIT_ATTEMPTS)
			{
				return null;
			}

			await pause(TAB_INIT_RETRY_DELAY);

			return this.#loadTab(id, attempt + 1);
		}

		/**
		 * @param {string} id
		 * @return {Promise<{Content: Function, preloadData: *}>} rejects with the reason the attempt failed
		 */
		async #loadTabOnce(id)
		{
			const contentPath = `${this.tabImplementations[id]}/content`;
			const preloadPath = `${this.tabImplementations[id]}/preload`;

			const [contentExports, preloadData] = await withTimeout(
				Promise.all([
					requireLazy(contentPath, false),
					requireLazy(preloadPath, false).then((preloadExports) => preloadExports?.preload?.() ?? {}),
					// bounded on its own, so it cannot hold the attempt past the bound of the waits above
					this.viewShown,
				]),
				`init of tab '${id}'`,
			);

			const { Content } = contentExports ?? {};
			if (!Content || isESClass(Content) || !Type.isFunction(Content))
			{
				throw new Error(`Content is not a function in tab '${id}' (${contentPath})`);
			}

			return { Content, preloadData };
		}
	}

	module.exports = { Tabs, SET_TAB_LABEL_EVENT };
});
