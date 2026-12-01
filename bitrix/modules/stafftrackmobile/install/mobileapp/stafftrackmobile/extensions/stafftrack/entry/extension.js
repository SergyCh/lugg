/**
 * @module stafftrack/entry
 */
jn.define('stafftrack/entry', (require, exports, module) => {
	const { UserLinkStatisticsManager } = require('stafftrack/data-managers/user-link-statistics-manager');
	const { MemoryStorage } = require('native/memorystore');
	const { Notify } = require('notify');
	const { Loc } = require('loc');
	const { showToast, showOfflineToast } = require('toast');
	const { requireLazy, requireLazyBatch } = require('require-lazy');
	const { CheckinSentElementEnum } = require('stafftrack/check-in-v3/analytics');
	const {
		isSuccessToastStillAwaited,
		SuccessToastAction,
		SUCCESS_TOAST_EVENT,
		SUCCESS_TOAST_SHOWN_EVENT,
	} = require('stafftrack/check-in-v3/success-toast');
	const { readCheckInFeatureState, FeatureStateSource } = require('stafftrack/check-in-rollout');

	const CHECK_IN_OPENING_LOCK_TIME = 1500;

	const CHECK_IN_INTENT_STORAGE_ID = 'stafftrack.check-in';

	// contract with stafftrack/check-in-v3/tabs, which consumes the intent once and clears it
	const PENDING_TAB_KEY = 'pendingTab';

	// SRC-01: the sources the funnel is built on. The avatar menu hands the whole native event of the tap
	// to the entry, so a field of that event would otherwise reach the funnel as a source of its own.
	const KNOWN_SOURCES = new Set(['chat_attach', 'chat_attach_qr']);

	const PENDING_OWN_ROUTE_KEY = 'pendingOwnRoute';

	// contract with stafftrack/layout/check-in-v3/tabs/offices/content, which consumes the intent once and clears it
	const PENDING_OFFICE_KEY = 'pendingOffice';

	const SHIFTS_TAB_ID = 'shifts';

	const OFFICES_TAB_ID = 'offices';

	const MAX_PENDING_SUCCESS_TOAST_TOKENS = 10;

	class Entry
	{
		static #checkInOpeningPromises = new Map();

		static #pendingSuccessToastTokens = new Set();

		static #isSubscribedToSuccessToast = false;

		static entryVersion()
		{
			return 1;
		}

		/**
		 * The entry point the check-in is opened from arrives in analyticsElement as the plain analytics
		 * value; it crosses a module border, so the form is the one that reads it back into the
		 * vocabulary.
		 *
		 * @param {object} params
		 * @param {string} [params.dialogId]
		 * @param {string} [params.dialogName]
		 * @param {string} [params.source] the path the check-in was opened by, one of the values of
		 *   SRC-01. Anything else counts as no source at all; the entries that predate the sources
		 *   pass none of their own
		 * @param {boolean} [params.chatExpected] the caller promised a chat. Taken as it comes: the label
		 *   handler expects a chat the server may fail to deliver, so it is derived neither from the source
		 *   nor from the chat itself
		 * @param {boolean} [params.openSettings]
		 * @param {string} [params.analyticsElement]
		 * @return {Promise}
		 */
		static openCheckIn(params)
		{
			const openingKey = Entry.#getCheckInOpeningKey(params);
			const sameOpeningPromise = Entry.#checkInOpeningPromises.get(openingKey);

			if (sameOpeningPromise)
			{
				return sameOpeningPromise;
			}

			const openingPromise = Entry.#openCheckIn(params)
				.finally(() => {
					Entry.#releaseCheckInOpeningLater(openingKey);
				});

			Entry.#checkInOpeningPromises.set(openingKey, openingPromise);

			return openingPromise;
		}

		static #releaseCheckInOpeningLater(openingKey)
		{
			setTimeout(() => {
				Entry.#checkInOpeningPromises.delete(openingKey);
			}, CHECK_IN_OPENING_LOCK_TIME);
		}

		// The key is the widget the call would open, so a repeated tap shares the opening already in flight,
		// while a call that would open another widget - another chat, the settings, another source of the
		// funnel or a chat announced where the previous call announced none - stays independent. The source
		// enters the key already normalized, because that is the value the widget receives: two calls that
		// differ only in a source the funnel does not know would otherwise open the same widget twice. The
		// entry point of the send is left out on purpose: it reaches the widget, but does not change what
		// opens, and a double tap in the menu must not open the drawer twice (255708).
		static #getCheckInOpeningKey(params = {})
		{
			const {
				dialogId = null,
				dialogName = null,
				source = null,
				chatExpected = false,
				openSettings = false,
			} = params;

			return JSON.stringify([
				dialogId ?? null,
				dialogName ?? null,
				Entry.#normalizeSource(source),
				chatExpected === true,
				openSettings === true,
			]);
		}

		// Every outside caller that carries a dialogId opens the check-in from a chat - the button of a
		// check-in message and the paperclip menu - so an opening that has one and names no source of its
		// own is an opening from the chat. An explicit source wins over that, which lets immobile name
		// itself later without a coordinated release.
		static #resolveAnalyticsElement(dialogId, analyticsElement)
		{
			if (analyticsElement)
			{
				return analyticsElement;
			}

			return dialogId ? CheckinSentElementEnum.CHAT.getValue() : null;
		}

		static async #openCheckIn({
			dialogId,
			dialogName,
			source = null,
			chatExpected = false,
			openSettings = false,
			analyticsElement = null,
		} = {})
		{
			const { state: featureState } = await readCheckInFeatureState();

			// Neither the server nor the memory knows the generation: the legacy check-in has no resend
			// queue, so a user of the new one dropped into it would lose the check-in he was told was sent.
			if (featureState === null)
			{
				showOfflineToast();

				return;
			}

			const config = featureState?.isEnabled === true
				? Entry.#getNewCheckInConfig(featureState.isCheckInRolloutEnabled === true)
				: Entry.#getLegacyCheckInConfig();

			PageManager.openComponent('JSStackComponent', {
				name: 'JSStackComponent',
				componentCode: config.componentCode,
				scriptPath: Entry.#resolveScriptPath(config.componentCode),
				canOpenInDefault: true,
				rootWidget: {
					name: 'layout',
					settings: {
						objectName: 'layout',
						modal: true,
						...config.layoutSettings,
					},
				},
				params: {
					DIALOG_ID: dialogId,
					DIALOG_NAME: dialogName,
					SOURCE: Entry.#normalizeSource(source),
					CHAT_EXPECTED: chatExpected,
					OPEN_SETTINGS: openSettings,
					ANALYTICS_ELEMENT: Entry.#resolveAnalyticsElement(dialogId, analyticsElement),
					SUCCESS_TOAST_TOKEN: Entry.#openSuccessToastChannel(),
				},
			});
		}

		/**
		 * @param {string} [source]
		 * @return {string|null}
		 */
		static #normalizeSource(source)
		{
			return KNOWN_SOURCES.has(source) ? source : null;
		}

		static #resolveScriptPath(componentCode)
		{
			const componentName = `stafftrack:${componentCode}`;

			// eslint-disable-next-line no-undef
			return availableComponents[componentName]?.publicUrl ?? `/mobileapp/jn/${componentName}/?version=1.0`;
		}

		/**
		 * @param {boolean} isCheckInRolloutEnabled
		 */
		static #getNewCheckInConfig(isCheckInRolloutEnabled)
		{
			return {
				componentCode: isCheckInRolloutEnabled ? 'stafftrack.check-in-v3' : 'stafftrack.check-in-v2',
				layoutSettings: {
					titleParams: {
						text: Loc.getMessage('M_STAFFTRACK_CHECK_IN_COMPONENT_TITLE'),
						type: 'dialog',
					},
					backdrop: {
						mediumPositionHeight: 390,
						swipeAllowed: true,
						swipeContentAllowed: false,
						adoptHeightByKeyboard: true,
						horizontalSwipeAllowed: false,
					},
				},
			};
		}

		static #getLegacyCheckInConfig()
		{
			return {
				componentCode: 'stafftrack.check-in',
				layoutSettings: {
					enableNavigationBarBorder: false,
					backdrop: {
						mediumPositionHeight: 525,
						hideNavigationBar: true,
						swipeAllowed: true,
						swipeContentAllowed: false,
						adoptHeightByKeyboard: true,
						horizontalSwipeAllowed: false,
					},
				},
			};
		}

		static async openUserStatistics({ userId, hash, monthCode, canOpenInDefault = false, presentation = null })
		{
			const user = await UserLinkStatisticsManager.get(userId, hash);

			if (!user)
			{
				Notify.showMessage('No permission');

				return;
			}

			const extensions = await requireLazyBatch(['in-app-url/widget-presenter', 'in-app-url/presentation']);
			const { WidgetPresenter } = extensions.get('in-app-url/widget-presenter') ?? {};
			const { Presentation } = extensions.get('in-app-url/presentation') ?? {};

			if (!WidgetPresenter || !Presentation)
			{
				Entry.#openUserStatisticsLegacy({ user, monthCode });

				return;
			}

			void new WidgetPresenter()
				.setPresentation(Presentation.resolve(presentation, Presentation.MODAL))
				.setComponentName('stafftrack:stafftrack.user-statistics', {
					componentParams: {
						USER: user,
						MONTH_CODE: monthCode,
					},
				})
				.setCanOpenInDefault(canOpenInDefault)
				.setWidgetSettings({
					backdrop: {
						mediumPositionPercent: 70,
						hideNavigationBar: true,
						swipeContentAllowed: false,
					},
				})
				.open();
		}

		static #openUserStatisticsLegacy({ user, monthCode })
		{
			PageManager.openComponent('JSStackComponent', {
				name: 'JSStackComponent',
				componentCode: 'stafftrack.user-statistics',
				scriptPath: Entry.#resolveScriptPath('stafftrack.user-statistics'),
				rootWidget: {
					name: 'layout',
					settings: {
						objectName: 'layout',
						modal: true,
						backdrop: {
							mediumPositionPercent: 70,
							hideNavigationBar: true,
							swipeContentAllowed: false,
						},
					},
				},
				params: {
					USER: user,
					MONTH_CODE: monthCode,
				},
			});
		}

		static openTimemanPage()
		{
			PageManager.openPage({
				url: `${env.siteDir}mobile/timeman/`,
				useSearchBar: false,
				cache: false,
				titleParams: {
					type: 'section',
				},
				backdrop: {
					onlyMediumPosition: false,
					mediumPositionPercent: 80,
				},
			});
		}

		static async revealCheckInEntry()
		{
			const navigator = PageManager.getNavigator();
			const tabs = await navigator.getTabs();
			const checkInTab = tabs.find((item) => item?.tab?.id === 'check-in');

			if (checkInTab)
			{
				navigator.makeTabActive('check-in');

				return;
			}

			BX.postComponentEvent('MoreMenu::ScrollToMenuItem', [{
				menuItemId: 'check-in',
				highlightItem: true,
				openOnHighlight: true,
			}]);
		}

		/**
		 * Reveals the check-in entry on the requested tab. An unknown, unavailable or stale request
		 * degrades to the entry opened on its default tab.
		 *
		 * @param {string} tabId one of the check-in tab ids
		 */
		static openCheckInTab(tabId)
		{
			// the intent has to land before the entry is revealed: the tabs shell reads it on its own init
			void Entry.#setPendingTab(tabId)
				.then(() => Entry.revealCheckInEntry())
				.catch((error) => console.error(error));
		}

		/**
		 * @param {string} tabId
		 * @return {Promise<void>}
		 */
		static async #setPendingTab(tabId)
		{
			try
			{
				await new MemoryStorage(CHECK_IN_INTENT_STORAGE_ID).set(PENDING_TAB_KEY, {
					tabId,
					requestedAt: Date.now(),
				});
			}
			catch (error)
			{
				console.error(error);
			}
		}

		static openCheckInOnMap()
		{
			void Entry.#setPendingOwnRoute().then(() => Entry.openCheckInTab(SHIFTS_TAB_ID));
		}

		/**
		 * @return {Promise<void>}
		 */
		static async #setPendingOwnRoute()
		{
			try
			{
				await new MemoryStorage(CHECK_IN_INTENT_STORAGE_ID).set(PENDING_OWN_ROUTE_KEY, {
					requestedAt: Date.now(),
				});
			}
			catch (error)
			{
				console.error(error);
			}
		}

		/**
		 * Whether the user has the offices tab: the server tells it by the rule it builds the tabs under -
		 * the flag of the tab, the check-in v3 and the region. An unknown state of the feature, or one from
		 * a server that does not tell, counts as no tab. So does a state remembered from an earlier answer:
		 * the tab may have been switched off since, and a link would then lead to a tab the user has not.
		 *
		 * @return {Promise<boolean>}
		 */
		static async canOpenOfficesTab()
		{
			const { source, state } = await readCheckInFeatureState();

			return source === FeatureStateSource.SERVER
				&& state?.isEnabled === true
				&& state.isCheckInRolloutEnabled === true
				&& state.isOfficesTabEnabled === true;
		}

		/**
		 * Reveals the offices tab with the card of the office. A broken id degrades to the tab alone.
		 *
		 * @param {object} [params]
		 * @param {number} [params.officeId]
		 */
		static openOffice({ officeId } = {})
		{
			if (!Number.isInteger(officeId) || officeId <= 0)
			{
				Entry.openCheckInTab(OFFICES_TAB_ID);

				return;
			}

			void Entry.#setPendingOffice(officeId).then(() => Entry.openCheckInTab(OFFICES_TAB_ID));
		}

		/**
		 * @param {number} officeId
		 * @return {Promise<void>}
		 */
		static async #setPendingOffice(officeId)
		{
			try
			{
				await new MemoryStorage(CHECK_IN_INTENT_STORAGE_ID).set(PENDING_OFFICE_KEY, {
					officeId,
					requestedAt: Date.now(),
				});
			}
			catch (error)
			{
				console.error(error);
			}
		}

		static #openSuccessToastChannel()
		{
			if (!Entry.#isSubscribedToSuccessToast)
			{
				BX.addCustomEvent(SUCCESS_TOAST_EVENT, Entry.#onSuccessToastRequested);
				Entry.#isSubscribedToSuccessToast = true;
			}

			const token = `${Date.now()}-${Math.random().toString(36).slice(2)}`;

			Entry.#forgetOldestSuccessToastTokens();
			Entry.#pendingSuccessToastTokens.add(token);

			return token;
		}

		static #forgetOldestSuccessToastTokens()
		{
			while (Entry.#pendingSuccessToastTokens.size >= MAX_PENDING_SUCCESS_TOAST_TOKENS)
			{
				const [oldestToken] = Entry.#pendingSuccessToastTokens;

				Entry.#pendingSuccessToastTokens.delete(oldestToken);
			}
		}

		static #onSuccessToastRequested = (toast) => {
			if (!toast || !Entry.#pendingSuccessToastTokens.delete(toast.token))
			{
				return;
			}

			if (!isSuccessToastStillAwaited(toast.requestedAt))
			{
				return;
			}

			BX.postComponentEvent(SUCCESS_TOAST_SHOWN_EVENT, [{ token: toast.token }]);
			Entry.showCheckInSuccessToast(toast);
		};

		/**
		 * @param {{ message: string, button: ?string, action: ?string, params: ?object }} toast
		 */
		static showCheckInSuccessToast(toast)
		{
			if (!toast?.message)
			{
				return;
			}

			if (!toast.button)
			{
				showToast({ message: toast.message });

				return;
			}

			let isActionRun = false;

			showToast({
				message: toast.message,
				buttonText: toast.button,
				onButtonTap: () => {
					if (isActionRun)
					{
						return;
					}

					isActionRun = true;
					Entry.#runSuccessToastAction(toast.action, toast.params);
				},
			});
		}

		static #runSuccessToastAction(action, params)
		{
			if (action === SuccessToastAction.OPEN_CHAT)
			{
				void Entry.#openCheckInMessage(params?.dialogId, params?.messageId);

				return;
			}

			Entry.openCheckInOnMap();
		}

		/**
		 * @param {string|number} dialogId
		 * @param {number} messageId
		 * @return {Promise<void>}
		 */
		static async #openCheckInMessage(dialogId, messageId)
		{
			const url = `/online/?IM_DIALOG=${encodeURIComponent(dialogId)}&IM_MESSAGE=${encodeURIComponent(messageId)}`;

			try
			{
				const loaded = await requireLazy('in-app-url');

				if (loaded?.inAppUrl)
				{
					loaded.inAppUrl.open(url);

					return;
				}
			}
			catch (error)
			{
				console.error(error);
			}

			PageManager.openPage({ bx24ModernStyle: true, url });
		}
	}

	if (typeof jnComponent?.preload === 'function')
	{
		const componentCode = 'stafftrack:stafftrack.check-in';

		// eslint-disable-next-line no-undef
		const { publicUrl } = availableComponents[componentCode] || {};

		if (publicUrl)
		{
			setTimeout(() => jnComponent.preload(publicUrl), 1000);
		}
	}

	module.exports = { Entry };
});
