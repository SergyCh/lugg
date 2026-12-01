/**
 * @module stafftrack/check-in-v3/settings
 */
jn.define('stafftrack/check-in-v3/settings', (require, exports, module) => {
	const { PureComponent } = require('layout/pure-component');
	const { BottomSheet } = require('bottom-sheet');
	const { Color, Indent } = require('tokens');
	const { showToast } = require('toast');
	const { confirmDestructiveAction } = require('alert');
	const { Haptics } = require('haptics');
	const { Loc } = require('loc');
	const { PropTypes } = require('utils/validation');
	const { createTestIdGenerator } = require('utils/test');
	const { LoadingScreenComponent } = require('layout/ui/loading-screen');
	const { ScrollView } = require('layout/ui/scroll-view');
	const { Area } = require('ui-system/layout/area');
	const { Card } = require('ui-system/layout/card');
	const { Link4 } = require('ui-system/blocks/link');
	const { AhaMoment } = require('ui-system/popups/aha-moment');
	const { SettingSelector, SettingMode } = require('ui-system/blocks/setting-selector');
	const {
		loadSettings,
		changeTimemanIntegration,
		enableAutoCheckIn,
		disableAutoCheckIn,
		enableDayStartCheckIn,
		disableDayStartCheckIn,
		enableCheckIn,
		disableCheckIn,
	} = require('stafftrack/check-in-v3/settings/src/api');
	const { CheckInV3Analytics } = require('stafftrack/check-in-v3/analytics');
	const {
		LOCATION_PERMISSION_GRANTED_EVENT,
		LOCATION_PERMISSION_GRANTED_REMEMBERED,
	} = require('stafftrack/check-in-v3/location-permission-popup/const');
	const {
		readAccessState,
		grantAccess,
		GrantOutcome,
		AccessRow,
		reportAccessRowShown,
	} = require('stafftrack/geo-access');

	const BACKDROP_HEIGHT = 700;

	/**
	 * @extends {PureComponent<CheckInSettingsProps, CheckInSettingsState>}
	 */
	class CheckInSettings extends PureComponent
	{
		static open({ parentWidget = PageManager } = {})
		{
			void new BottomSheet({
				titleParams: {
					text: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_WIDGET_TITLE'),
					type: 'section',
				},
				component: (layoutWidget) => new CheckInSettings({ layoutWidget }),
			})
				.setParentWidget(parentWidget)
				.setMediumPositionHeight(BACKDROP_HEIGHT)
				.preventBottomSheetDismiss()
				.open()
			;
		}

		/**
		 * @param {CheckInSettingsProps} props
		 */
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				prefix: 'check-in-settings',
				context: this,
			});

			this.isCheckInInitiallyEnabled = null;
			this.isGrantInProgress = false;
			this.isUnmounted = false;

			this.state = {
				isLoading: true,
				isTimemanAvailable: false,
				isTimemanIntegrationEnabled: false,
				isCheckInEnabled: false,
				isAutoCheckInEnabledInSettings: false,
				canChangeAutoCheckIn: false,
				isDayStartCheckInEnabledInSettings: false,
				canChangeDayStartCheckIn: false,
				geoAccess: null,
			};

			this.onTimemanSyncSwitcherClick = this.#onTimemanSyncSwitcherClick.bind(this);
			this.onAutoCheckInSwitcherClick = this.#onAutoCheckInSwitcherClick.bind(this);
			this.onAutoCheckInHelpLinkClick = this.#onAutoCheckInHelpLinkClick.bind(this);
			this.onAutoCheckInHelpLinkRef = this.#onAutoCheckInHelpLinkRef.bind(this);
			this.onDayStartCheckInSwitcherClick = this.#onDayStartCheckInSwitcherClick.bind(this);
			this.onDayStartCheckInHelpLinkClick = this.#onDayStartCheckInHelpLinkClick.bind(this);
			this.onDayStartCheckInHelpLinkRef = this.#onDayStartCheckInHelpLinkRef.bind(this);
			this.onCheckInEnableClick = this.#onCheckInEnableClick.bind(this);
			this.onCheckInDisableClick = this.#onCheckInDisableClick.bind(this);
			this.onPreventDismiss = this.#onPreventDismiss.bind(this);
			this.onGeoAccessGrantClick = this.#onGeoAccessGrantClick.bind(this);
			this.onAppActive = this.#onAppActive.bind(this);
			this.onLocationPermissionGranted = this.#onLocationPermissionGranted.bind(this);
		}

		async componentDidMount()
		{
			// ERR-001: the employee grants the access away in the settings of the phone and the
			// drawer waits for them open behind it. Nothing here would learn of it on its own -
			// the state was read before they left - and the row would go on offering an access
			// they already have. Every return of the application to the front re-reads it.
			BX.addCustomEvent('onAppActive', this.onAppActive);
			// ... and the access can be granted by an attempt this instance never raised: one
			// request stands per module and it outlives the drawer, so a drawer closed over a
			// standing attempt and opened again learns of its success through this signal alone.
			BX.addCustomEvent(LOCATION_PERMISSION_GRANTED_EVENT, this.onLocationPermissionGranted);

			const data = await loadSettings();

			if (data)
			{
				const {
					isCheckInEnabled,
					isTimemanAvailable,
					isTimemanIntegrationEnabled,
					isAutoCheckInEnabledInSettings,
					canChangeAutoCheckIn,
					isDayStartCheckInEnabledInSettings,
					canChangeDayStartCheckIn,
				} = data;

				this.setState({
					isCheckInEnabled,
					isTimemanAvailable,
					isTimemanIntegrationEnabled,
					isAutoCheckInEnabledInSettings,
					canChangeAutoCheckIn,
					isDayStartCheckInEnabledInSettings,
					canChangeDayStartCheckIn,
					isLoading: false,
				});

				this.isCheckInInitiallyEnabled = isCheckInEnabled;
				this.#layoutWidget.on('preventDismiss', this.onPreventDismiss);

				// The settings go along as loaded and are not read back from this.state: the runtime
				// applies setState later than this tick, and read right away the state would still
				// hold the values of the constructor - the show of the row would never be reported.
				void this.#loadAccessState({ isFirstShow: true, isTimemanAvailable, isAutoCheckInEnabledInSettings });
			}
			else
			{
				this.#showErrorToast();
				setTimeout(() => this.#layoutWidget.close(), 3000);
			}
		}

		componentWillUnmount()
		{
			this.isUnmounted = true;
			BX.removeCustomEvent('onAppActive', this.onAppActive);
			BX.removeCustomEvent(LOCATION_PERMISSION_GRANTED_EVENT, this.onLocationPermissionGranted);
			this.#layoutWidget.off('preventDismiss', this.onPreventDismiss);
		}

		#onPreventDismiss()
		{
			const { isCheckInEnabled } = this.state;

			if (isCheckInEnabled !== this.isCheckInInitiallyEnabled)
			{
				BX.postComponentEvent(`check-in-settings:${isCheckInEnabled ? 'enabled' : 'disabled'}`);
			}

			this.#layoutWidget.close();
		}

		render()
		{
			if (this.state.isLoading)
			{
				return new LoadingScreenComponent();
			}

			return ScrollView(
				{
					showsVerticalScrollIndicator: true,
					style: {
						flex: 1,
					},
				},
				this.#renderPersonalSection(),
				this.#renderDepartmentsSection(),
				this.#renderAdminSection(),
			);
		}

		#renderPersonalSection()
		{
			const {
				isTimemanAvailable,
				isTimemanIntegrationEnabled,
				isCheckInEnabled,
				isAutoCheckInEnabledInSettings,
				geoAccess,
			} = this.state;

			if (!isTimemanAvailable)
			{
				return null;
			}

			const accessRow = isAutoCheckInEnabledInSettings && geoAccess
				? AccessRow({
					state: geoAccess,
					onGrant: this.onGeoAccessGrantClick,
					testIdPrefix: this.getTestId(),
				})
				: null;

			return Area(
				{
					title: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_PERSONAL_SECTION_TITLE'),
					isFirst: true,
				},
				accessRow,
				Card(
					{
						style: accessRow ? { marginTop: Indent.L.toNumber() } : {},
						border: true,
						testId: this.getTestId('timeman-sync-container'),
					},
					SettingSelector({
						testId: this.getTestId('timeman-sync'),
						title: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_TIMEMAN_SYNC_TITLE'),
						subtitle: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_TIMEMAN_SYNC_DESCRIPTION'),
						locked: !isCheckInEnabled,
						checked: isTimemanIntegrationEnabled,
						onClick: this.onTimemanSyncSwitcherClick,
					}),
				),
			);
		}

		#renderDepartmentsSection()
		{
			const {
				isTimemanAvailable,
				isCheckInEnabled,
				isAutoCheckInEnabledInSettings,
				canChangeAutoCheckIn,
				isDayStartCheckInEnabledInSettings,
				canChangeDayStartCheckIn,
			} = this.state;

			if (!isTimemanAvailable)
			{
				return null;
			}

			return Area(
				{
					title: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_DEPARTMENTS_SECTION_TITLE'),
					isFirst: true,
				},
				Card(
					{
						border: true,
						testId: this.getTestId('auto-check-in-container'),
					},
					SettingSelector({
						testId: this.getTestId('auto-check-in'),
						title: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_AUTO_CHECK_IN_TITLE'),
						subtitle: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_AUTO_CHECK_IN_DESCRIPTION'),
						locked: !isCheckInEnabled || !canChangeAutoCheckIn,
						checked: isAutoCheckInEnabledInSettings,
						onClick: this.onAutoCheckInSwitcherClick,
						additionalContent: Link4({
							testId: this.getTestId('auto-check-in-help-link'),
							style: {
								alignSelf: 'flex-start',
								paddingVertical: Indent.XS2.toNumber(),
							},
							text: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_AUTO_CHECK_IN_HELP_LINK'),
							forwardRef: this.onAutoCheckInHelpLinkRef,
							onClick: this.onAutoCheckInHelpLinkClick,
						}),
					}),
				),
				Card(
					{
						style: {
							marginTop: Indent.L.toNumber(),
						},
						border: true,
						testId: this.getTestId('day-start-check-in-container'),
					},
					SettingSelector({
						testId: this.getTestId('day-start-check-in'),
						title: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_DAY_START_CHECK_IN_TITLE'),
						subtitle: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_DAY_START_CHECK_IN_DESCRIPTION'),
						locked: !isCheckInEnabled || !canChangeDayStartCheckIn,
						checked: isDayStartCheckInEnabledInSettings,
						onClick: this.onDayStartCheckInSwitcherClick,
						additionalContent: Link4({
							testId: this.getTestId('day-start-check-in-help-link'),
							style: {
								alignSelf: 'flex-start',
								paddingVertical: Indent.XS2.toNumber(),
							},
							text: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_DAY_START_CHECK_IN_HELP_LINK'),
							forwardRef: this.onDayStartCheckInHelpLinkRef,
							onClick: this.onDayStartCheckInHelpLinkClick,
						}),
					}),
				),
			);
		}

		#renderAdminSection()
		{
			const { isCheckInEnabled } = this.state;

			return Area(
				{
					title: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_ADMIN_SECTION_TITLE'),
					isFirst: true,
				},
				Card(
					{
						border: true,
						testId: this.getTestId('check-in-container'),
					},
					SettingSelector({
						testId: this.getTestId('check-in'),
						title: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_CHECK_IN_TITLE'),
						mode: SettingMode.PARAMETER,
						modeParams: {
							text: Loc.getMessage(
								isCheckInEnabled
									? 'STAFFTRACKMOBILE_CHECK_IN_SETTINGS_CHECK_IN_DISABLE'
									: 'STAFFTRACKMOBILE_CHECK_IN_SETTINGS_CHECK_IN_ENABLE',
							),
							textColor: isCheckInEnabled ? Color.accentMainAlert : Color.base1,
							chevron: false,
						},
						locked: !env.isAdmin,
						onClick: isCheckInEnabled ? this.onCheckInDisableClick : this.onCheckInEnableClick,
					}),
				),
			);
		}

		async #loadAccessState({
			isFirstShow = false,
			isTimemanAvailable = false,
			isAutoCheckInEnabledInSettings = false,
		} = {})
		{
			const geoAccess = await readAccessState({ grantedMarker: LOCATION_PERMISSION_GRANTED_REMEMBERED });

			// The drawer can be closed while this read is still running - the return of the
			// application and the signal of a granted access both start one with no action of the
			// employee at all - and unsubscribing stops the next read, not the one already under
			// way. A state written after that is written into a screen nobody renders.
			if (this.isUnmounted)
			{
				return;
			}

			this.setState({ geoAccess });

			// Reported once per opening and only for the row the employee actually sees: the state is
			// read anew after every attempt to grant, and a report from there would count one opening
			// as many.
			if (isFirstShow && isTimemanAvailable && isAutoCheckInEnabledInSettings)
			{
				reportAccessRowShown(geoAccess);
			}
		}

		/**
		 * The application is in front of the employee again, and the trip it came back from may
		 * well be the trip to the settings of the phone the row sends them on (ERR-001).
		 */
		#onAppActive()
		{
			void this.#loadAccessState();
		}

		/**
		 * The access has just been granted, and not necessarily by this screen: the request behind
		 * it is one per module and outlives every instance of the drawer. Whoever it answered, the
		 * row here is drawn from a state that has changed since it was last read.
		 */
		#onLocationPermissionGranted()
		{
			void this.#loadAccessState();
		}

		async #onGeoAccessGrantClick()
		{
			// The native request of a position is raised once at a time: a second tap while the
			// system alert is up would ask for a permission already being asked for, and the two
			// answers would race to write the marker.
			if (this.isGrantInProgress)
			{
				return;
			}

			this.isGrantInProgress = true;

			try
			{
				const { outcome } = await grantAccess({
					grantedMarker: LOCATION_PERMISSION_GRANTED_REMEMBERED,
					grantedEventName: LOCATION_PERMISSION_GRANTED_EVENT,
				});

				await this.#loadAccessState();

				// A refusal explains itself: the alert with a link to the settings of the phone is
				// shown by the request itself, and a fresh refusal is deliberately left alone. An
				// answer still ahead explains nothing either - the employee is walking through the
				// settings of the phone and there is nothing to tell them yet.
				if (outcome === GrantOutcome.UNAVAILABLE)
				{
					// ERR-003: the position could not be determined at all, which is a different
					// thing from a refusal, and the message says which of the two happened.
					this.#showErrorToast('STAFFTRACK_GEO_ACCESS_UNAVAILABLE_ERROR');
				}
				else if (outcome === GrantOutcome.TIMEOUT)
				{
					this.#showErrorToast();
				}
			}
			catch (error)
			{
				// The status of the permission and the request of a position are native promises,
				// and a rejected one must not swallow the whole tap: without this the employee gets
				// no toast, no redrawn row and no answer of any kind.
				console.error('CheckInSettings.onGeoAccessGrantClick', error);

				this.#showErrorToast();
			}
			finally
			{
				this.isGrantInProgress = false;
			}
		}

		async #onTimemanSyncSwitcherClick(checked)
		{
			if (!this.state.isCheckInEnabled)
			{
				this.#showInfoToast('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_CHECK_IN_GLOBALLY_DISABLED');

				return;
			}

			CheckInV3Analytics.sendSyncWithWorkday(checked);

			this.#showInfoToast(
				checked
					? 'STAFFTRACKMOBILE_CHECK_IN_SETTINGS_TIMEMAN_SYNC_ENABLED'
					: 'STAFFTRACKMOBILE_CHECK_IN_SETTINGS_TIMEMAN_SYNC_DISABLED',
			);
			this.setState({ isTimemanIntegrationEnabled: checked });

			if (!await changeTimemanIntegration(checked))
			{
				this.#showErrorToast();
				this.setState({ isTimemanIntegrationEnabled: !checked });
			}
		}

		async #onAutoCheckInSwitcherClick(checked)
		{
			const { isCheckInEnabled, canChangeAutoCheckIn } = this.state;

			if (!isCheckInEnabled)
			{
				this.#showInfoToast('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_CHECK_IN_GLOBALLY_DISABLED');

				return;
			}

			if (!canChangeAutoCheckIn)
			{
				this.#showInfoToast('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_AUTO_CHECK_IN_HEAD_ONLY');

				return;
			}

			this.#showInfoToast(
				checked
					? 'STAFFTRACKMOBILE_CHECK_IN_SETTINGS_AUTO_CHECK_IN_ENABLED'
					: 'STAFFTRACKMOBILE_CHECK_IN_SETTINGS_AUTO_CHECK_IN_DISABLED',
			);
			this.setState({ isAutoCheckInEnabledInSettings: checked });

			const isSuccess = checked ? await enableAutoCheckIn() : await disableAutoCheckIn();
			if (isSuccess)
			{
				CheckInV3Analytics.sendAutoCheckInToggle(checked);
			}
			else
			{
				this.#showErrorToast();
				this.setState({ isAutoCheckInEnabledInSettings: !checked });
			}
		}

		#onAutoCheckInHelpLinkRef(ref)
		{
			this.autoCheckInHelpLinkRef = ref;
		}

		#onAutoCheckInHelpLinkClick()
		{
			AhaMoment.show({
				testId: this.getTestId('auto-check-in-help'),
				targetRef: this.autoCheckInHelpLinkRef,
				description: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_AUTO_CHECK_IN_HELP_DESCRIPTION'),
				closeButton: false,
				disableHideByOutsideClick: false,
			});
		}

		async #onDayStartCheckInSwitcherClick(checked)
		{
			const { isCheckInEnabled, canChangeDayStartCheckIn } = this.state;

			if (!isCheckInEnabled)
			{
				this.#showInfoToast('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_CHECK_IN_GLOBALLY_DISABLED');

				return;
			}

			if (!canChangeDayStartCheckIn)
			{
				this.#showInfoToast('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_DAY_START_CHECK_IN_HEAD_ONLY');

				return;
			}

			this.#showInfoToast(
				checked
					? 'STAFFTRACKMOBILE_CHECK_IN_SETTINGS_DAY_START_CHECK_IN_ENABLED'
					: 'STAFFTRACKMOBILE_CHECK_IN_SETTINGS_DAY_START_CHECK_IN_DISABLED',
			);
			this.setState({ isDayStartCheckInEnabledInSettings: checked });

			const isSuccess = checked ? await enableDayStartCheckIn() : await disableDayStartCheckIn();
			if (isSuccess)
			{
				CheckInV3Analytics.sendRequiredCheckInToggle(checked);
			}
			else
			{
				this.#showErrorToast();
				this.setState({ isDayStartCheckInEnabledInSettings: !checked });
			}
		}

		#onDayStartCheckInHelpLinkRef(ref)
		{
			this.dayStartCheckInHelpLinkRef = ref;
		}

		#onDayStartCheckInHelpLinkClick()
		{
			AhaMoment.show({
				testId: this.getTestId('day-start-check-in-help'),
				targetRef: this.dayStartCheckInHelpLinkRef,
				description: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_DAY_START_CHECK_IN_HELP_DESCRIPTION'),
				closeButton: false,
				disableHideByOutsideClick: false,
			});
		}

		async #onCheckInEnableClick()
		{
			if (!env.isAdmin)
			{
				this.#showAdminOnlyToast();

				return;
			}

			this.#showInfoToast('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_CHECK_IN_ENABLED');
			this.setState({ isCheckInEnabled: true });

			if (!await enableCheckIn())
			{
				this.#showErrorToast();
				this.setState({ isCheckInEnabled: false });
			}
		}

		#onCheckInDisableClick()
		{
			if (!env.isAdmin)
			{
				this.#showAdminOnlyToast();

				return;
			}

			confirmDestructiveAction({
				title: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_CHECK_IN_DISABLE_CONFIRM_TITLE'),
				description: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_CHECK_IN_DISABLE_CONFIRM_DESCRIPTION'),
				destructionText: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_CHECK_IN_DISABLE_CONFIRM_YES'),
				onDestruct: async () => {
					this.#showInfoToast('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_CHECK_IN_DISABLED');
					this.setState({ isCheckInEnabled: false });

					if (!await disableCheckIn())
					{
						this.#showErrorToast();
						this.setState({ isCheckInEnabled: true });
					}
				},
			});
		}

		#showAdminOnlyToast()
		{
			this.#showInfoToast('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_CHECK_IN_ADMIN_ONLY');
		}

		#showInfoToast(messageKey)
		{
			Haptics.notifySuccess();
			showToast({ message: Loc.getMessage(messageKey) }, this.#layoutWidget);
		}

		#showErrorToast(messageKey = 'STAFFTRACKMOBILE_CHECK_IN_SETTINGS_ERROR')
		{
			Haptics.notifyWarning();
			showToast(
				{
					message: Loc.getMessage(messageKey),
					backgroundColor: Color.accentMainAlert.toHex(),
				},
				this.#layoutWidget,
			);
		}

		get #layoutWidget()
		{
			return this.props.layoutWidget;
		}
	}

	CheckInSettings.propTypes = {
		layoutWidget: PropTypes.object.isRequired,
	};

	module.exports = { CheckInSettings };
});
