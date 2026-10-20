/**
 * @module more-menu
 */
jn.define('more-menu', (require, exports, module) => {
	const { animate } = require('animation');
	const { Feature } = require('feature');
	const { Loc } = require('loc');
	const { Type } = require('type');
	const { Color, Indent } = require('tokens');
	const { Haptics } = require('haptics');
	const AppTheme = require('apptheme');

	const { MoreMenuHeader } = require('more-menu/block/header');
	const { ToolsList } = require('more-menu/block/tools-list');
	const { SettingsList, SETTINGS_SECTIONS } = require('more-menu/block/settings-list');
	const { MoreMenuCompany, selectFloatingBanner, FloatingBannerId } = require('more-menu/block/company');

	const { showAhaMoment } = require('more-menu/aha-moment');
	const { SearchList } = require('more-menu/search-list');
	const { MenuNavigator } = require('more-menu/navigator');
	const { MoreMenuPanel } = require('more-menu/ui/panel');
	const {
		getMenuCounters,
		updateMenuBadgeCounter,
	} = require('more-menu/utils');

	const { LoadingScreenComponent } = require('layout/ui/loading-screen');
	const {
		resolveAppearanceTextColorMode,
		applyAppearanceTextColorMode,
		subscribeToAppearanceTextColorModeChange,
	} = require('user/theme');

	const { RunActionExecutor } = require('rest/run-action-executor');
	const { requireLazy } = require('require-lazy');

	const { usersUpserted } = require('statemanager/redux/slices/users');
	const store = require('statemanager/redux/store');
	const { dispatch } = store;

	const dispatchManualCheckIns = (checkIns) => {
		if (!Type.isArrayFilled(checkIns))
		{
			return;
		}

		try
		{
			const { upsertCheckIns } = require('stafftrack/statemanager/redux/slices/check-in');
			dispatch(upsertCheckIns(checkIns));
		}
		catch (error)
		{
			console.warn('stafftrack check-in slice unavailable', error);
		}
	};

	const { PropTypes } = require('utils/validation');

	const { createTestIdGenerator } = require('utils/test');
	const { isEmpty, isEqual } = require('utils/object');
	const { debounce } = require('utils/function');
	const { RefRegistry } = require('more-menu/ref-registry');

	const MENU_LIST_ACTION_NAME = 'mobile.Menu.getMenu';
	const SECONDS_IN_DAY = 86400;
	const MORE_MENU_TEST_ID = 'more-menu';
	const MORE_MENU_REFRESH_VIEW_REF_KEY = 'more_menu_refresh_view';
	const FLOATING_STUB_ANIMATION_DURATION = 50;

	/**
	 * Maps the identifier the selection rule returns onto the banner the screen mounts, and onto the
	 * extension that draws it: the screen shows at most one banner and most often none, so neither of
	 * them is in its static dependencies.
	 * Locators are spelled out rather than derived from the identifier: they are an e2e contract.
	 */
	const FLOATING_BANNERS = {
		[FloatingBannerId.USERS]: {
			extension: 'more-menu/block/company/users-floating-banner',
			testId: 'floating-promo-users',
			create: ({ UsersFloatingBanner }, { testId, layout, onLayout }) => UsersFloatingBanner({
				testId,
				layout,
				onLayout,
			}),
		},
		[FloatingBannerId.SUBSCRIPTION]: {
			extension: 'more-menu/block/company/tariff-plate/subscription/floating-banner',
			testId: 'floating-promo-subscription',
			create: ({ SubscriptionFloatingBanner }, { testId, layout, onLayout, subscription }) => (
				SubscriptionFloatingBanner({
					testId,
					layout,
					onLayout,
					subscription,
				})
			),
		},
	};

	/**
	 * @class MoreMenu
	 */
	class MoreMenu extends LayoutComponent
	{
		/**
		 * @param {object} props
		 * @param {object} props.layout
		 * @param {MenuNavigator} props.menuNavigator
		 */
		constructor(props)
		{
			super(props);

			this.menuNavigator = props.menuNavigator;
			this.isComponentMounted = false;
			this.unsubscribeFromAppearanceTextColorModeChange = null;
			this.ahaMomentCompletionCallback = null;

			// kept out of state: the stub follows the floating layer by ref, without re-rendering the menu
			this.floatingStubRef = null;
			this.floatingStubHeight = 0;
			// the guard of the import is an instance field: setState is applied asynchronously, so two
			// renders in a row would both start it
			this.requestedFloatingBanners = new Set();
			// and a banner whose import failed waits here until the menu asks for its data again
			this.failedFloatingBanners = new Set();

			this.state = {
				menuList: [],
				loading: true,
				counters: {},
				appearanceTextColorMode: null,
				// the extension of a floating banner lands here once it is loaded, keyed by banner identifier
				floatingBannerModules: {},
			};

			this.getTestId = createTestIdGenerator({
				prefix: MORE_MENU_TEST_ID,
			});

			this.handleUserCountersUpdate = this.handleUserCountersUpdate.bind(this);
			this.handleWhatsNewCounterUpdate = this.handleWhatsNewCounterUpdate.bind(this);
			this.handleFloatingBannerLayout = this.handleFloatingBannerLayout.bind(this);
			this.processUsersDebaunced = debounce(this.processUsers.bind(this), 500);
		}

		/**
		 * @public
		 * @return {array}
		 */
		static getDefaultMenuList()
		{
			return [];
		}

		/**
		 * @param {array} defaultList
		 * @param {array} serverList
		 * @return {array}
		 */
		static prepareMenuList(defaultList, serverList)
		{
			if (!Type.isArrayFilled(serverList))
			{
				return defaultList;
			}

			const mergedSections = defaultList.map((defaultSection) => {
				const serverSection = serverList.find((section) => section.id === defaultSection.id);

				return this.mergeSection(defaultSection, serverSection);
			});

			const additionalServerSections = serverList
				.filter((serverSection) => !defaultList.some(
					(defaultSection) => defaultSection.id === serverSection.id,
				));

			const allSections = [...mergedSections, ...additionalServerSections];

			return allSections.sort((a, b) => (a?.sort || 0) - (b?.sort || 0));
		}

		/**
		 * @param {object} defaultSection
		 * @param {object|null} serverSection
		 * @return {object}
		 */
		static mergeSection(defaultSection, serverSection)
		{
			const defaultItems = Array.isArray(defaultSection.items) ? defaultSection.items : [];
			const serverItems = Array.isArray(serverSection?.items) ? serverSection?.items : [];

			const combinedItems = [...defaultItems, ...serverItems];
			const uniqueItems = this.removeDuplicateItems(combinedItems);

			return {
				...defaultSection,
				...serverSection,
				hidden: uniqueItems.length === 0,
				items: uniqueItems.sort((a, b) => (a?.sort || 0) - (b?.sort || 0)),
			};
		}

		/**
		 * @param {array} items
		 * @return {array}
		 */
		static removeDuplicateItems(items)
		{
			const seenIds = new Set();

			return items.reduce((acc, item) => {
				if (item.id && !seenIds.has(item.id))
				{
					seenIds.add(item.id);
					acc.push(item);
				}

				return acc;
			}, []);
		}

		get currentTheme()
		{
			return applyAppearanceTextColorMode(this.state.currentTheme, this.state.appearanceTextColorMode);
		}

		loadAppearanceTextColorMode()
		{
			void resolveAppearanceTextColorMode().then((appearanceTextColorMode) => {
				this.applyAppearanceTextColorMode(appearanceTextColorMode);
			});
		}

		applyAppearanceTextColorMode(appearanceTextColorMode)
		{
			if (this.isComponentMounted)
			{
				this.setState({ appearanceTextColorMode });
			}
		}

		componentDidMount()
		{
			this.isComponentMounted = true;

			this.loadMenuList(false, true)
				.then(() => {
					SearchList.setListeners({
						getMenuList: () => [...this.state.menuList, ...SETTINGS_SECTIONS],
						layout: this.layout,
						testId: this.getTestId('search-list'),
						rightButtons: [this.buildMoreButton()],
					});

					if (this.isComponentMounted && this.state.ahaMoment)
					{
						this.tryToOpenAhaMoment();
					}
				})
				.catch((error) => console.error(error));

			BX.addCustomEvent('onUpdateUserCounters', this.handleUserCountersUpdate);
			BX.addCustomEvent('onSetUserCounters', this.handleUserCountersUpdate);
			BX.addCustomEvent('BackgroundUIManager::openComponentInAnotherContext', this.showAhaMoment);
			BX.addCustomEvent('MoreMenu::Reload', this.reloadMenu);

			this.loadAppearanceTextColorMode();

			this.unsubscribeFromAppearanceTextColorModeChange = subscribeToAppearanceTextColorModeChange(
				() => this.state.appearanceTextColorMode,
				(appearanceTextColorMode) => this.applyAppearanceTextColorMode(appearanceTextColorMode),
			);
		}

		componentWillUnmount()
		{
			this.isComponentMounted = false;
			this.ahaMomentCompletionCallback?.();
			this.ahaMomentCompletionCallback = null;

			BX.removeCustomEvent('onUpdateUserCounters', this.handleUserCountersUpdate);
			BX.removeCustomEvent('onSetUserCounters', this.handleUserCountersUpdate);
			BX.removeCustomEvent('BackgroundUIManager::openComponentInAnotherContext', this.showAhaMoment);
			BX.removeCustomEvent('MoreMenu::Reload', this.reloadMenu);

			this.unsubscribeFromAppearanceTextColorModeChange?.();
			this.unsubscribeFromAppearanceTextColorModeChange = null;
		}

		showAhaMoment = (componentName) => {
			if (componentName !== MORE_MENU_TEST_ID)
			{
				return;
			}

			let isCompleted = false;
			const onComplete = () => {
				if (isCompleted)
				{
					return;
				}

				isCompleted = true;
				if (this.ahaMomentCompletionCallback === onComplete)
				{
					this.ahaMomentCompletionCallback = null;
				}

				BX.postComponentEvent('BackgroundUIManager::onCloseActiveComponent', []);
			};
			const canShow = () => !isCompleted;
			this.ahaMomentCompletionCallback = onComplete;

			if (!PageManager.getNavigator().isVisible())
			{
				onComplete();

				return;
			}

			showAhaMoment(this.state.ahaMoment, this.menuNavigator, onComplete, canShow);
		};

		tryToOpenAhaMoment = () => {
			BX.postComponentEvent(
				'BackgroundUIManagerEvents::tryToOpenComponentFromAnotherContext',
				[
					{
						componentName: MORE_MENU_TEST_ID,
						priority: 500,
						debounceMs: 0,
					},
				],
			);
		};

		handleUserCountersUpdate(newCounters)
		{
			const { counters = {} } = this.state;

			if (newCounters[env.siteId])
			{
				const mergedCounters = { ...counters, ...newCounters[env.siteId] };

				if (!isEqual(counters, mergedCounters))
				{
					this.setState({ counters: mergedCounters }, () => {
						this.updateMoreBadge();
					});
				}
			}
		}

		handleWhatsNewCounterUpdate(whatsNewCounter)
		{
			this.updateMoreBadge(whatsNewCounter);
		}

		updateMoreBadge(whatsNewCounter = null)
		{
			const { menuList, counters } = this.state;

			updateMenuBadgeCounter(menuList, counters, whatsNewCounter);
		}

		buildMoreButton()
		{
			return {
				id: 'menu_more',
				type: 'more',
				callback: () => {
					const items = [
						{
							id: 'switch_account',
							iconName: 'log_out',
							title: Loc.getMessage('MENU_BITRIX24_SECTION_CHANGE_PORTAL'),
							sectionCode: '0',
						},
					];

					this.popup = dialogs.createPopupMenu();
					this.popup.setData(items, [{ id: '0' }]);
					this.popup.on('itemSelected', (item) => {
						if (item?.id === 'switch_account')
						{
							Application.exit();
						}
					});
					this.popup.show();
				},
			};
		}

		get layout()
		{
			return this.props.layout;
		}

		render()
		{
			const {
				loading,
				menuList,
				currentShift,
				user,
				restrictions,
				isNewCheckInEnabled,
			} = this.state;
			const { currentTheme } = this;

			if (loading && menuList.length === 0)
			{
				return View(
					{
						style: {
							flex: 1,
							justifyContent: 'center',
							alignItems: 'center',
						},
						testId: `AppTheme:${AppTheme.id}`,
					},
					new LoadingScreenComponent({
						backgroundColor: Color.bgContentPrimary.toHex(Feature.canUseWidgetBackground() ? 0 : 1),
					}),
				);
			}

			const floatingBanner = this.renderFloatingBanner();

			return View(
				{
					style: {
						backgroundColor: Color.bgContentSecondary.toHex(Feature.canUseWidgetBackground() ? 0 : 1),
					},
					testId: `AppTheme:${AppTheme.id}`,
				},
				this.renderSubstrateTop(),
				this.renderSubstrateBottom(),
				RefreshView(
					{
						refreshing: loading,
						onRefresh: this.onRefresh,
						style: {
							flex: 1,
						},
						ref: (ref) => {
							if (ref)
							{
								RefRegistry.register(MORE_MENU_REFRESH_VIEW_REF_KEY, ref);
							}
						},
					},
					View(
						{
							style: {
								backgroundColor: Color.bgContentPrimaryInvert.toHex(Feature.canUseWidgetBackground() ? 0 : 1),
								paddingBottom: Indent.XL3.toNumber(),
							},
						},
						new MoreMenuHeader({
							testId: this.getTestId('header'),
							canOpenProfile: restrictions?.canOpenProfile ?? true,
							canEditProfile: restrictions?.canEditProfile,
							canUseTimeMan: restrictions?.canUseTimeMan,
							canUseCheckIn: restrictions?.canUseCheckIn,
							isNewCheckInEnabled,
							currentShift,
							userId: user?.id,
							currentTheme,
						}),
						this.renderCompanyPanel(),
						this.renderToolsPanel(),
						this.renderSettingsPanel(),
						floatingBanner ? this.renderFloatingStub() : null,
					),
				),
				floatingBanner,
			);
		}

		/**
		 * The floating layer is the last child of the root view: the order in the tree already gives the overlap.
		 * @returns {?object}
		 */
		renderFloatingBanner()
		{
			const { floatingPromo, restrictions, tariffPlate, floatingBannerModules } = this.state;

			const bannerId = selectFloatingBanner(floatingPromo, restrictions?.canInvite, tariffPlate);
			const banner = FLOATING_BANNERS[bannerId];

			if (!banner)
			{
				return null;
			}

			const bannerModule = floatingBannerModules[bannerId];

			if (!bannerModule)
			{
				this.loadFloatingBanner(bannerId);

				return null;
			}

			return banner.create(bannerModule, {
				testId: this.getTestId(banner.testId),
				layout: this.layout,
				onLayout: this.handleFloatingBannerLayout,
				subscription: tariffPlate?.subscription,
			});
		}

		/**
		 * Brings in the extension of the banner the rule has picked, and only of it. The banner mounts once
		 * the import is over, the way the stub follows it once its height is known.
		 *
		 * @deps more-menu/block/company/users-floating-banner
		 * @deps more-menu/block/company/tariff-plate/subscription/floating-banner
		 * @param {string} bannerId
		 */
		loadFloatingBanner(bannerId)
		{
			if (this.requestedFloatingBanners.has(bannerId) || this.failedFloatingBanners.has(bannerId))
			{
				return;
			}

			this.requestedFloatingBanners.add(bannerId);

			// No loading indicator: the promo is not what the screen is opened for.
			void requireLazy(FLOATING_BANNERS[bannerId].extension, false)
				.then((bannerModule) => {
					if (!bannerModule)
					{
						// A failed import is held rather than retried on the spot: the re-renders of the menu
						// are driven by its counters and would spend an import on every one of them. The next
						// load of the menu data asks for it again, see retryFailedFloatingBanners.
						this.requestedFloatingBanners.delete(bannerId);
						this.failedFloatingBanners.add(bannerId);

						return;
					}

					if (!this.isComponentMounted)
					{
						// The import outlived the screen, and the instance survives its unmount, so it can
						// be mounted again: the request is taken back, otherwise the guard above would keep
						// the promo away from the very same instance for good.
						this.requestedFloatingBanners.delete(bannerId);

						return;
					}

					// The functional form is the guard: the cached and the fresh answer of the menu can pick
					// different banners, and an import landing while the state of the other one is still on
					// its way would drop it from the dictionary - together with the only request for it.
					this.setState((state) => ({
						floatingBannerModules: { ...state.floatingBannerModules, [bannerId]: bannerModule },
					}));
				})
			;
		}

		/**
		 * A promo left out by a lost connection comes back with the next load of the menu data - the screen
		 * is asking for its own data anyway - instead of waiting for the screen to be built anew: the
		 * instance outlives its unmount, so the loss would otherwise last as long as the app does.
		 */
		retryFailedFloatingBanners()
		{
			this.failedFloatingBanners.clear();
		}

		/**
		 * Keeps the tail of the menu clear of the floating layer.
		 * @returns {object}
		 */
		renderFloatingStub()
		{
			return View({
				ref: (ref) => {
					this.floatingStubRef = ref;
				},
				style: {
					width: '100%',
					height: this.floatingStubHeight,
				},
			});
		}

		/**
		 * @param {{ height: number, settled?: boolean }} params
		 */
		handleFloatingBannerLayout({ height, settled = false })
		{
			// The reserve follows the layer in both directions: a card re-measured after a rotation and a
			// banner replaced by a shorter one both state the room they really take. It stops following the
			// layer down only once the promo has settled - shrinking the reserve back on the collapse would
			// pull the tail of the menu up under a promo that has just settled above it.
			const reserveHolds = settled
				? height <= this.floatingStubHeight
				: height === this.floatingStubHeight;

			if (reserveHolds)
			{
				return;
			}

			this.floatingStubHeight = height;

			void animate(this.floatingStubRef, {
				duration: FLOATING_STUB_ANIMATION_DURATION,
				height,
			});
		}

		renderCompanyPanel()
		{
			const {
				company,
				implementationSpecialists,
				supportBotId,
				supportBanners,
				integrator,
				tariffPlate,

				restrictions,
				personalAccount,
				helpdeskUrl,
				counters,
			} = this.state;

			return new MoreMenuCompany({
				testId: this.getTestId('company'),
				company,
				implementationSpecialists,
				supportBotId,
				supportBanners,
				integrator,
				tariffPlate,
				layout: this.layout,
				canUseSupport: restrictions?.canUseSupport,
				canInvite: restrictions?.canInvite,
				canUseTelephony: restrictions?.canUseTelephony,
				shouldShowWhatsNew: restrictions?.shouldShowWhatsNew,
				shouldShowBitrixAnswers: restrictions?.shouldShowBitrixAnswers,
				canUsePersonalAccount: restrictions?.canUsePersonalAccount,
				personalAccountCompanies: personalAccount?.companies,
				canUsePurchases: restrictions?.canUsePurchases,
				helpdeskUrl,
				counters,
				onWhatsNewCounterChange: this.handleWhatsNewCounterUpdate,
				onSpecialistsRefresh: this.reloadMenu,
				onIntegratorChange: () => this.loadMenuList(true, false),
			});
		}

		renderToolsPanel()
		{
			const { menuList, counters } = this.state;

			if (!this.shouldShowToolsPanel(menuList))
			{
				return null;
			}

			return MoreMenuPanel(
				{
					testId: this.getTestId('tools-panel'),
					title: Loc.getMessage('MENU_TOOLS_PANEL_TITLE'),
					children: [
						new ToolsList({
							testId: this.getTestId('tools-list'),
							menuList,
							counters,
						}),
					],
				},
			);
		}

		shouldShowToolsPanel(menuList)
		{
			return menuList.some((section) => section?.items.length > 0);
		}

		renderSettingsPanel()
		{
			const { counters, restrictions = {} } = this.state;
			const {
				canUseSecuritySettings,
				canUseTabPresetSettings,
				canUseNotificationSettings,
				canGoToWeb,
			} = restrictions;

			return MoreMenuPanel(
				{
					testId: this.getTestId('settings-panel'),
					title: Loc.getMessage('MENU_SETTINGS_PANEL_TITLE'),
					children: [
						new SettingsList({
							testId: this.getTestId('settings-list'),
							canUseSecuritySettings,
							canUseTabPresetSettings,
							canUseNotificationSettings,
							canGoToWeb,
							counters,
						}),
					],
				},
			);
		}

		renderSubstrateTop()
		{
			return View(
				{
					style: {
						position: 'absolute',
						width: '100%',
						height: '50%',
						top: 0,
						backgroundColor: Color.bgContentPrimary.toHex(Feature.canUseWidgetBackground() ? 0 : 1),
					},
				},
			);
		}

		renderSubstrateBottom()
		{
			return View(
				{
					style: {
						position: 'absolute',
						width: '100%',
						height: '50%',
						bottom: 0,
						backgroundColor: Color.bgContentPrimaryInvert.toHex(Feature.canUseWidgetBackground() ? 0 : 1),
					},
				},
			);
		}

		onRefresh = () => {
			Haptics.impactLight();

			return this.loadMenuList(true, false)
				.catch((error) => console.error(error));
		};

		reloadMenu = () => this.loadMenuList(true, false);

		loadMenuList = (forceRefresh = false, useCache = true) => {
			this.retryFailedFloatingBanners();

			return new Promise((resolve, reject) => {
				this.setState(
					{ loading: true },
					() => {
						const request = new RunActionExecutor(
							MENU_LIST_ACTION_NAME,
							{
								forceRefresh: forceRefresh ? 1 : 0,
								userId: env.userId,
								siteId: env.siteId,
							},
						)
							.setCacheId(`mobile-more-menu${env.userId}`)
							.setCacheTtl(SECONDS_IN_DAY)
							.setCacheHandler((cachedData) => {
								const { preparedMenuList, state } = MoreMenu.mapResponseData(cachedData.data || {});
								this.menuNavigator.update(preparedMenuList, state.restrictions);
								const {
									currentShift,
									workTime,
									...cachedState
								} = state;

								this.processUsersDebaunced(cachedData?.data);
								dispatchManualCheckIns(cachedData?.data?.manualCheckIns);
								this.setState({ ...cachedState, counters: {} });
							})
							.setHandler((response) => {
								if (response?.status !== 'success')
								{
									const preparedMenuList = this.state.menuList.length > 0
										? this.state.menuList
										: MoreMenu.getDefaultMenuList();

									this.setState({
										menuList: preparedMenuList,
										loading: false,
									});

									reject(new Error('Invalid response status'));

									return;
								}

								const { preparedMenuList, state } = MoreMenu.mapResponseData(response.data || {});
								this.menuNavigator.update(preparedMenuList, state.restrictions);

								const canInvite = state.restrictions?.canInvite;

								const counters = getMenuCounters(canInvite);

								this.processUsersDebaunced(response?.data);
								dispatchManualCheckIns(response?.data?.manualCheckIns);

								this.setState({ ...state, counters }, () => {
									this.updateMoreBadge();
									resolve();
								});
							});

						request.call(useCache).catch(console.error);
					},
				);
			});
		};

		processUsers(data)
		{
			const users = [];

			const user = data?.user;
			if (!isEmpty(user))
			{
				users.push(user);
			}

			const companyUsers = data?.company?.users || [];
			if (!isEmpty(companyUsers))
			{
				users.push(...companyUsers);
			}

			const specialists = data?.implementationSpecialists?.users || [];
			if (!isEmpty(specialists))
			{
				users.push(...specialists);
			}

			if (users.length > 0)
			{
				dispatch(usersUpserted(users));
			}
		}

		static mapResponseData(data)
		{
			const defaultList = MoreMenu.getDefaultMenuList();
			const menuListRaw = data.menuList || [];
			const preparedMenuList = MoreMenu.prepareMenuList(defaultList, menuListRaw);

			const state = {
				loading: false,

				user: data.user || null,
				menuList: preparedMenuList,
				currentShift: data.currentShift || null,
				isNewCheckInEnabled: data.isNewCheckInEnabled || false,
				company: data.company || null,
				implementationSpecialists: data.implementationSpecialists || null,
				integrator: data.integrator || null,
				helpdeskUrl: data.helpdeskUrl || null,
				supportBotId: data.supportBotId || 0,
				supportBanners: data.supportBanners || null,
				tariffPlate: data.tariffPlate || null,
				floatingPromo: data.floatingPromo || null,
				restrictions: data.restrictions || {},
				personalAccount: data.personalAccount || null,
				ahaMoment: data.ahaMoment || null,
				currentTheme: data.currentTheme || null,
			};

			return {
				preparedMenuList,
				state,
			};
		}
	}

	MoreMenu.propTypes = {
		layout: PropTypes.object.isRequired,
		menuNavigator: PropTypes.instanceOf(MenuNavigator),
		counters: PropTypes.object,
	};

	module.exports = { MoreMenu };
});
