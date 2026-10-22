/**
 * @module stafftrack/check-in-v2/settings
 */
jn.define('stafftrack/check-in-v2/settings', (require, exports, module) => {
	const { PureComponent } = require('layout/pure-component');
	const { BottomSheet } = require('bottom-sheet');
	const { Color } = require('tokens');
	const { showToast } = require('toast');
	const { confirmDestructiveAction } = require('alert');
	const { Haptics } = require('haptics');
	const { Loc } = require('loc');
	const { PropTypes } = require('utils/validation');
	const { createTestIdGenerator } = require('utils/test');
	const { LoadingScreenComponent } = require('layout/ui/loading-screen');
	const { Area } = require('ui-system/layout/area');
	const { Card } = require('ui-system/layout/card');
	const { SettingSelector, SettingMode } = require('ui-system/blocks/setting-selector');
	const {
		loadSettings,
		changeTimemanIntegration,
		enableCheckIn,
		disableCheckIn,
	} = require('stafftrack/check-in-v2/settings/src/api');
	const { settingUpserted } = require('stafftrack/statemanager/redux/slices/settings');
	const { dispatch } = require('statemanager/redux/store');

	const BACKDROP_HEIGHT = 350;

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

		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				prefix: 'check-in-settings',
				context: this,
			});

			this.isCheckInInitiallyEnabled = null;

			this.state = {
				isLoading: true,
				isTimemanAvailable: false,
				isTimemanIntegrationEnabled: false,
				isCheckInEnabled: false,
			};

			this.onTimemanSyncSwitcherClick = this.#onTimemanSyncSwitcherClick.bind(this);
			this.onCheckInEnableClick = this.#onCheckInEnableClick.bind(this);
			this.onCheckInDisableClick = this.#onCheckInDisableClick.bind(this);
			this.onPreventDismiss = this.#onPreventDismiss.bind(this);
		}

		async componentDidMount()
		{
			const data = await loadSettings();

			if (data)
			{
				const { isEnabledBySettings, isTimemanAvailable, isTimemanIntegrationEnabled } = data;

				this.setState({
					isTimemanAvailable,
					isTimemanIntegrationEnabled,
					isLoading: false,
					isCheckInEnabled: isEnabledBySettings,
				});

				this.isCheckInInitiallyEnabled = isEnabledBySettings;
				this.#layoutWidget.on('preventDismiss', this.onPreventDismiss);
			}
			else
			{
				this.#showErrorToast();
				setTimeout(() => this.#layoutWidget.close(), 3000);
			}
		}

		componentWillUnmount()
		{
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

		#dispatchCheckInToolEnabled(value)
		{
			dispatch(settingUpserted({
				id: 'check_in_tool_enabled',
				value,
			}));
		}

		render()
		{
			if (this.state.isLoading)
			{
				return new LoadingScreenComponent();
			}

			return View(
				{},
				this.#renderPersonalSection(),
				this.#renderAdminSection(),
			);
		}

		#renderPersonalSection()
		{
			const { isTimemanAvailable, isTimemanIntegrationEnabled } = this.state;

			if (!isTimemanAvailable)
			{
				return null;
			}

			return Area(
				{
					title: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_PERSONAL_SECTION_TITLE'),
					isFirst: true,
				},
				Card(
					{
						border: true,
						testId: this.getTestId('timeman-sync-container'),
					},
					SettingSelector({
						testId: this.getTestId('timeman-sync'),
						title: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_TIMEMAN_SYNC_TITLE'),
						subtitle: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_TIMEMAN_SYNC_DESCRIPTION'),
						checked: isTimemanIntegrationEnabled,
						onClick: this.onTimemanSyncSwitcherClick,
					}),
				),
			);
		}

		#renderAdminSection()
		{
			const { isCheckInEnabled } = this.state;
			const locked = !env.isAdmin;

			return Area(
				{
					title: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_SETTINGS_ADMIN_SECTION_TITLE'),
					isFirst: true,
				},
				Card(
					{
						style: {
							opacity: locked ? 0.5 : 1,
						},
						border: true,
						testId: this.getTestId('check-in-container'),
					},
					SettingSelector({
						locked,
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
						onClick: isCheckInEnabled ? this.onCheckInDisableClick : this.onCheckInEnableClick,
					}),
				),
			);
		}

		async #onTimemanSyncSwitcherClick(checked)
		{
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
					this.#dispatchCheckInToolEnabled(false);

					if (!await disableCheckIn())
					{
						this.#showErrorToast();
						this.setState({ isCheckInEnabled: true });
						this.#dispatchCheckInToolEnabled(true);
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
