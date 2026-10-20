/**
 * @module stafftrack/entry
 */
jn.define('stafftrack/entry', (require, exports, module) => {
	const { UserLinkStatisticsManager } = require('stafftrack/data-managers/user-link-statistics-manager');
	const { MemoryStorage } = require('native/memorystore');
	const { Notify } = require('notify');
	const { Loc } = require('loc');
	const { RunActionExecutor } = require('rest/run-action-executor');
	const { requireLazyBatch } = require('require-lazy');

	const FEATURE_STATE_STORAGE_KEY = `stafftrack:check-in-feature-state:${env.userId}-${currentDomain}`;

	// contract with stafftrack/check-in-v3/tabs, which consumes the intent once and clears it
	const PENDING_TAB_STORAGE_ID = 'stafftrack.check-in';
	const PENDING_TAB_KEY = 'pendingTab';

	class Entry
	{
		static entryVersion()
		{
			return 1;
		}

		/**
		 * @return {Promise<{ isEnabled: boolean, isCheckInRolloutEnabled: boolean }|false|null>}
		 */
		static #getNewCheckInFeatureState()
		{
			return new Promise((resolve) => {
				void new RunActionExecutor('stafftrackmobile.v2.Feature.isNewCheckInFeatureEnabled')
					.setHandler((response) => {
						if (response?.status !== 'success')
						{
							resolve(Entry.#getLastKnownFeatureState());

							return;
						}

						Entry.#rememberFeatureState(response.data);
						resolve(response.data);
					})
					.call()
					// a network failure rejects the call without ever reaching the handler
					.catch(() => resolve(Entry.#getLastKnownFeatureState()))
				;
			});
		}

		// Without a verdict the generation is the one the portal confirmed last: the legacy check-in has no
		// resend queue, so a user of the new one dropped into it loses the check-in he was told was sent.
		static #getLastKnownFeatureState()
		{
			return Application.storage.getObject(FEATURE_STATE_STORAGE_KEY, null)?.state ?? null;
		}

		static #rememberFeatureState(state)
		{
			Application.storage.setObject(FEATURE_STATE_STORAGE_KEY, { state });
		}

		static async openCheckIn({ dialogId, dialogName, openSettings = false })
		{
			const featureState = await Entry.#getNewCheckInFeatureState();

			const config = featureState?.isEnabled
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
					OPEN_SETTINGS: openSettings,
				},
			});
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
				await new MemoryStorage(PENDING_TAB_STORAGE_ID).set(PENDING_TAB_KEY, {
					tabId,
					requestedAt: Date.now(),
				});
			}
			catch (error)
			{
				console.error(error);
			}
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
