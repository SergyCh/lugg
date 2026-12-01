/**
 * @module stafftrack/check-in-v3/location-permission-popup/ui-manager
 */
jn.define('stafftrack/check-in-v3/location-permission-popup/ui-manager', (require, exports, module) => {
	const { Feature } = require('feature');
	const { Tourist } = require('tourist');
	const { Geo } = require('utils/geo');
	const { BackgroundUIManager } = require('background/ui-manager');
	const { LaunchPopup, markShownInThisLaunch } = require('stafftrack/check-in-v3/launch-popups');
	const {
		ONBOARDING_TOURIST_EVENT,
		EMPLOYEE_ONBOARDING_TOURIST_EVENT,
		OnboardingRunResult,
	} = require('stafftrack/check-in-v3/onboarding/const');
	const {
		LOCATION_PERMISSION_POPUP_COMPONENT_NAME,
		LOCATION_PERMISSION_POPUP_SHOWN,
		LOCATION_PERMISSION_POPUP_TIMEMAN_SHOWN,
		LOCATION_PERMISSION_GRANTED_REMEMBERED,
		LOCATION_PERMISSION_GRANTED_TEST,
	} = require('stafftrack/check-in-v3/location-permission-popup/const');
	const {
		getLocationPermissionPopupState,
		getLiveLocationPermissionPopupState,
	} = require('stafftrack/check-in-v3/location-permission-popup/api');
	const {
		openLocationPermissionPopupComponent,
	} = require('stafftrack/check-in-v3/location-permission-popup/component-opener');
	const { NO_RESULT, createCancellationToken, withDeadline } = require('stafftrack/check-in-v3/deadline');

	const COMPONENT_PRIORITY = 500;
	const ONE_DAY_MS = 24 * 60 * 60 * 1000;

	// The bound every request-shaped wait of the subsystem carries: the answer is back within
	// milliseconds or not back at all. A lapse keeps the popup out, and it costs little: nothing marks
	// the popup as shown then, so the next start of the application asks again.
	const LIVE_STATE_TIMEOUT_MS = 5000;

	/**
	 * @typedef {{
	 *   isAutoCheckInEnabledInSettings?: boolean,
	 *   isCheckInRequiredOnWorkDayStart?: boolean,
	 * }} LocationPermissionPopupOpenParams
	 */

	// Whether a tour keeps the popup out of this start of the application. The tour this very start has handed to
	// the queue does, whatever tours are remembered: a tour of the other kind, seen before the role changed, is
	// not the one waiting in the queue now. A tour that is not shown is not waited for. A start that could not
	// decide about the tour waits for a tour seen before, as the popup always did, so the popup never gets ahead
	// of a tour the employee may still be owed.
	const isPopupKeptOutByATour = (onboardingRunResult) => {
		if (onboardingRunResult === OnboardingRunResult.QUEUED)
		{
			return true;
		}

		return onboardingRunResult !== OnboardingRunResult.NOT_NEEDED
			&& Tourist.firstTime(ONBOARDING_TOURIST_EVENT)
			&& Tourist.firstTime(EMPLOYEE_ONBOARDING_TOURIST_EVENT);
	};

	class LocationPermissionPopupUIManager
	{
		/**
		 * Every way to the drawer ends here, so it is here the drawer is counted as shown in this start of the
		 * application: the popup about the presence list gives way to it until the next start.
		 *
		 * @public
		 * @param {LocationPermissionPopupOpenParams} [params]
		 */
		static openComponent(params = {})
		{
			openLocationPermissionPopupComponent(params);
			void markShownInThisLaunch(LaunchPopup.GEO_PERMISSION_DRAWER);
		}

		/**
		 * @public
		 * @param {LocationPermissionPopupOpenParams} [params]
		 */
		static openComponentInBackground(params = {})
		{
			BackgroundUIManager.openComponent(
				LOCATION_PERMISSION_POPUP_COMPONENT_NAME,
				() => LocationPermissionPopupUIManager.openComponent(params),
				COMPONENT_PRIORITY,
			);
		}

		/**
		 * @public
		 * @return {boolean}
		 */
		static canOpenComponentInBackground()
		{
			return BackgroundUIManager.canOpenComponentInBackground();
		}

		/**
		 * The limit of postponements is counted on the server, and a cached state may predate the last of
		 * them - made on this device or on another device of the same employee. So a cached state can only
		 * keep the popup out, and only a live answer can let it through: an answer that did not come in time
		 * or came without the state keeps the popup out as well. The live answer replaces the cached record
		 * on its own, so nothing is written here.
		 *
		 * @public
		 * @param {{ isPostponementLimitReached?: boolean }|null} [cachedState=null]
		 * @return {Promise<boolean>}
		 */
		static async isBlockedByPostponementLimit(cachedState = null)
		{
			if (cachedState?.isPostponementLimitReached === true)
			{
				return true;
			}

			const live = await withDeadline(
				getLiveLocationPermissionPopupState(),
				LIVE_STATE_TIMEOUT_MS,
				createCancellationToken(),
			);
			if (live === NO_RESULT || live.isLoaded !== true)
			{
				return true;
			}

			return live.isPostponementLimitReached === true;
		}

		/**
		 * The popup waits for the tour only where this start of the application has queued it. How the decision
		 * about the tour ended is handed in by the launch chain, and a start that hands in no result, or one
		 * the manager does not know, is read as a start where the decision is unknown.
		 *
		 * @public
		 * @param {OnboardingRunResultValue} [onboardingRunResult=OnboardingRunResult.UNKNOWN]
		 * @return {Promise<void>}
		 */
		static async openInBackgroundIfNeeded(onboardingRunResult = OnboardingRunResult.UNKNOWN)
		{
			if (!Feature.isLocationStatusSupported())
			{
				return;
			}

			await Tourist.ready();

			// Events that did not load read as events never remembered - no consent given, no popup shown within
			// a day, no variant about the start of the day shown - so no condition below can be trusted. A popup they
			// let through could reach an employee who has consented already, and turning it down takes that consent
			// back. Such a start decides nothing, and the next start of the application decides again. A Tourist that
			// predates areEventsLoaded() cannot tell, and its events are read as loaded, as they were before.
			if (typeof Tourist.areEventsLoaded === 'function' && !Tourist.areEventsLoaded())
			{
				return;
			}

			if (isPopupKeptOutByATour(onboardingRunResult))
			{
				return;
			}

			if (!Tourist.firstTime(LOCATION_PERMISSION_GRANTED_TEST))
			{
				return;
			}

			const lastShown = Tourist.lastTime(LOCATION_PERMISSION_POPUP_SHOWN);
			if (lastShown && Date.now() - lastShown.getTime() < ONE_DAY_MS)
			{
				return;
			}

			const state = await getLocationPermissionPopupState();
			const {
				isAutoCheckInEnabledInSettings,
				isCheckInRequiredOnWorkDayStart,
			} = state;
			if (!isAutoCheckInEnabledInSettings && !isCheckInRequiredOnWorkDayStart)
			{
				return;
			}

			if (isAutoCheckInEnabledInSettings)
			{
				const status = await Geo.getLocationStatus();
				const isPermissionGranted = Geo.isLocationPermissionGranted(status);

				if (isPermissionGranted && !Tourist.firstTime(LOCATION_PERMISSION_GRANTED_REMEMBERED))
				{
					return;
				}
			}
			else if (!Tourist.firstTime(LOCATION_PERMISSION_POPUP_TIMEMAN_SHOWN))
			{
				return;
			}

			// The last of the conditions and the only one that costs a request: it is asked only once every
			// local condition - the interval of a day and the single show of the variant about the start of
			// the day among them - has already let the popup through.
			if (await LocationPermissionPopupUIManager.isBlockedByPostponementLimit(state))
			{
				return;
			}

			LocationPermissionPopupUIManager.openComponentInBackground({
				isAutoCheckInEnabledInSettings,
				isCheckInRequiredOnWorkDayStart,
			});
		}
	}

	module.exports = {
		LocationPermissionPopupUIManager,
	};
});
