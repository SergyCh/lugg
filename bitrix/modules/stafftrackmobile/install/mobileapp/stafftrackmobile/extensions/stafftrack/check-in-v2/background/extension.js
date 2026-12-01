/**
 * @module stafftrack/check-in-v2/background
 */
jn.define('stafftrack/check-in-v2/background', (require, exports, module) => {
	const { isModuleInstalled } = require('module');
	const { Feature } = require('feature');
	const { Tourist } = require('tourist');
	const { Geo, GeoStatus } = require('utils/geo');
	const { OnboardingUIManager } = require('stafftrack/check-in-v2/onboarding/ui-manager');
	const { LocationPermissionPopupUIManager } = require('stafftrack/check-in-v2/location-permission-popup/ui-manager');
	const {
		LocationPermissionGrantedPopupUIManager,
	} = require('stafftrack/check-in-v2/location-permission-granted-popup/ui-manager');
	const {
		LOCATION_PERMISSION_POPUP_OPEN_EVENT,
		LOCATION_PERMISSION_POPUP_CLOSED_EVENT,
		LOCATION_PERMISSION_GRANTED_EVENT,
		LOCATION_PERMISSION_POPUP_REVEAL_CHECK_IN,
		LOCATION_PERMISSION_GRANTED_REMEMBERED,
	} = require('stafftrack/check-in-v2/location-permission-popup/const');
	const {
		postponeLocationPermission,
		registerLocationPermissionGranted,
	} = require('stafftrack/check-in-v2/location-permission-popup/api');
	const { rememberAccessHintDue } = require('stafftrack/geo-access/hint-marks');
	const { Entry } = require('stafftrack/entry');

	const rememberLocationPermissionGrantedIfNeeded = async (isAutoCheckInEnabledInSettings) => {
		if (isAutoCheckInEnabledInSettings === true)
		{
			await Tourist.remember(LOCATION_PERMISSION_GRANTED_REMEMBERED);
			BX.postComponentEvent(LOCATION_PERMISSION_GRANTED_EVENT, []);
		}
	};

	const forgetLocationPermissionGrantedIfNeeded = async (isAutoCheckInEnabledInSettings) => {
		if (isAutoCheckInEnabledInSettings === true)
		{
			await Tourist.forget(LOCATION_PERMISSION_GRANTED_REMEMBERED);
		}
	};

	/**
	 * Ships with the background of the application but starts nothing on its own: which generation
	 * of the check-in runs is one decision, taken once, in the background of v3 - two trackers of
	 * one employee would share the storage record of the state machine and double the permission
	 * popups. This entry point is what that decision hands the session over with.
	 */
	const startCheckInBackground = () => {
		if (isModuleInstalled('timeman'))
		{
			const { AutoCheckIn } = require('stafftrack/check-in-v2/auto-check-in');

			if (AutoCheckIn)
			{
				new AutoCheckIn();
			}
		}

		if (Feature.isLocationStatusSupported())
		{
			let status = null;
			BX.addCustomEvent(LOCATION_PERMISSION_POPUP_OPEN_EVENT, async (state = {}) => {
				status = await Geo.getLocationStatus();

				// No path to the popup goes around the limit, this one included. Where the permission is not
				// granted yet, the limit is asked for before the popup: the state of the event comes from
				// switching the features on and knows nothing of it, so only the live answer decides. A manager
				// the limit keeps the popup from is taken to the check-in they have just switched on, the same
				// as one with the permission: the row of the auto check-ins in its settings grants that access.
				if (Geo.isLocationPermissionGranted(status)
					|| await LocationPermissionPopupUIManager.isBlockedByPostponementLimit())
				{
					setTimeout(() => {
						void Entry.revealCheckInEntry();
					}, 300);
				}
				else
				{
					setTimeout(() => {
						LocationPermissionPopupUIManager.openComponent({
							isAutoCheckInEnabledInSettings: state.isAutoCheckInEnabledInSettings === true,
							isCheckInRequiredOnWorkDayStart: state.isCheckInRequiredOnWorkDayStart === true,
						});
					}, 300);
				}
			});

			BX.addCustomEvent(LOCATION_PERMISSION_POPUP_CLOSED_EVENT, async ({
				isAutoCheckInEnabledInSettings,
				isCheckInRequiredOnWorkDayStart,
				wasAllowClicked,
			}) => {
				if (!wasAllowClicked)
				{
					// Turning down the drawer about the auto check-ins takes back the consent to the
					// collection of routes, which the drawer about the check-in at the start of the day never
					// asked for. The plaque of the timeline is shown by the mark of the postponement below,
					// while the routes are collected by this marker: left in place, it would have them
					// collected under a plaque saying the access was never given. The forget goes first,
					// being a write on the device that waits on no network, and a failed one ends the branch
					// before the mark is sent, so the postponement is never marked while the marker stands.
					await forgetLocationPermissionGrantedIfNeeded(isAutoCheckInEnabledInSettings);

					// Awaited, unlike the granted permission below: nothing is waiting behind this
					// branch - the screen is already closing and no next screen of ours follows it - so
					// the wait costs the employee nothing either way.
					await postponeLocationPermission();

					// The hint by the button of three dots is owed only where the drawer that was turned
					// down is the one about the auto check-ins: the variant about the check-in at the start
					// of the day says nothing about the collection of routes, and a hint about where that
					// access is granted would answer a question the employee was never asked. The swipe and
					// the button of the postponement arrive as one and the same closing, so both queue it.
					if (isAutoCheckInEnabledInSettings === true)
					{
						await rememberAccessHintDue();
					}

					return;
				}

				status = await Geo.getLocationStatus();

				if (Geo.isLocationPermissionGranted(status))
				{
					// Written on the granted permission in every scenario, so it stands apart from the
					// marker below, which is written only where the auto check-in is on. Not awaited:
					// a lost request would otherwise hold back the screen the employee is waiting for.
					void registerLocationPermissionGranted();

					await rememberLocationPermissionGrantedIfNeeded(isAutoCheckInEnabledInSettings);

					return;
				}

				const result = await new Geo({ shouldShowAlert: true }).requestPosition();
				if (result.status === GeoStatus.SUCCESS)
				{
					void registerLocationPermissionGranted();

					await rememberLocationPermissionGrantedIfNeeded(isAutoCheckInEnabledInSettings);

					setTimeout(() => {
						LocationPermissionGrantedPopupUIManager.openComponent({
							isAutoCheckInEnabledInSettings: isAutoCheckInEnabledInSettings === true,
							isCheckInRequiredOnWorkDayStart: isCheckInRequiredOnWorkDayStart === true,
						});
					}, 300);
				}
			});

			BX.addCustomEvent(LOCATION_PERMISSION_POPUP_REVEAL_CHECK_IN, () => {
				setTimeout(() => {
					void Entry.revealCheckInEntry();
				}, 300);
			});
		}

		void (async () => {
			await OnboardingUIManager.openInBackgroundIfNeeded();
			await LocationPermissionPopupUIManager.openInBackgroundIfNeeded();
		})();
	};

	module.exports = { startCheckInBackground };
});
