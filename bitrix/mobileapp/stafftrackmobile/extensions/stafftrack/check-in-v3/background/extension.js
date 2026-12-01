(() => {
	const require = jn.require;

	const { isModuleInstalled } = require('module');
	const { Feature } = require('feature');
	const { Tourist } = require('tourist');
	const { Geo, GeoStatus } = require('utils/geo');
	const { MemoryStorage } = require('native/memorystore');
	const { requireLazy } = require('require-lazy');
	const { OnboardingUIManager } = require('stafftrack/check-in-v3/onboarding/ui-manager');
	const {
		ONBOARDING_RUN_RESULT_EVENT,
		ONBOARDING_RUN_RESULT_KEY,
		ONBOARDING_RUN_RESULT_STORAGE_ID,
	} = require('stafftrack/check-in-v3/onboarding/const');
	const { LocationPermissionPopupUIManager } = require('stafftrack/check-in-v3/location-permission-popup/ui-manager');
	const {
		LocationPermissionGrantedPopupUIManager,
	} = require('stafftrack/check-in-v3/location-permission-granted-popup/ui-manager');
	const {
		LOCATION_PERMISSION_POPUP_OPEN_EVENT,
		LOCATION_PERMISSION_POPUP_CLOSED_EVENT,
		LOCATION_PERMISSION_GRANTED_EVENT,
		LOCATION_PERMISSION_POPUP_REVEAL_CHECK_IN,
		LOCATION_PERMISSION_GRANTED_REMEMBERED,
	} = require('stafftrack/check-in-v3/location-permission-popup/const');
	const {
		getLiveLocationPermissionPopupState,
		postponeLocationPermission,
		registerLocationPermissionGranted,
	} = require('stafftrack/check-in-v3/location-permission-popup/api');
	const {
		NO_RESULT,
		BACKGROUND_RETRY_DELAYS_MS,
		BACKGROUND_RETRY_JITTER_RATIO,
		BACKGROUND_MIN_WAKE_INTERVAL_MS,
		retryUntilConfirmed,
		joinUnfinished,
	} = require('stafftrack/check-in-rollout');
	const { rememberAccessHintDue } = require('stafftrack/geo-access/hint-marks');
	const { LaunchPopup, markShownInThisLaunch } = require('stafftrack/check-in-v3/launch-popups');
	const { Entry } = require('stafftrack/entry');
	const { startWorkReportCounterSync } = require('stafftrack/check-in-v3/work-report-counter');

	// Bounds a single attempt only: a lapsed attempt is not a verdict, its late answer is still accepted.
	const STATE_WAIT_TIMEOUT_MS = 5000;

	// Only a live answer of the server decides the generation: a loaded state or a refusal of access. The
	// cache of the executor is not read here, since a cached state may predate a rollout switched off, a
	// regional ban or a refusal of access. Silence or a transient error is retried with no overall budget,
	// since a budget would lapse before the network appears and hand the session to the wrong generation.
	// An attempt made while the previous request is still unanswered waits for that request again instead
	// of sending another one.
	const readState = () => retryUntilConfirmed(joinUnfinished(getLiveLocationPermissionPopupState), {
		isConfirmed: (state) => state?.isLoaded === true || state?.isAccessDenied === true,
		attemptTimeoutMs: STATE_WAIT_TIMEOUT_MS,
		delaysMs: BACKGROUND_RETRY_DELAYS_MS,
		jitterRatio: BACKGROUND_RETRY_JITTER_RATIO,
		wakeEvents: ['online', 'onAppActive'],
		minWakeIntervalMs: BACKGROUND_MIN_WAKE_INTERVAL_MS,
	}).promise;

	let backgroundManagersUserId = null;

	const getCurrentUserId = () => Number(env.userId) || 0;

	// How the decision about the tour ended is not this contour's alone any more: the popup about the
	// presence list waits on the very same answer, and it is drawn on a screen this contour never sees.
	// So the result is published twice over - announced for whoever is up already, and written down for
	// whoever comes up after. The write is on the device and concerns nobody in the chain below, so the
	// chain does not wait for it, and a store that refused the write leaves the reader with an unknown
	// decision, which is what it had before the write.
	const publishOnboardingRunResult = async (onboardingRunResult) => {
		BX.postComponentEvent(ONBOARDING_RUN_RESULT_EVENT, [onboardingRunResult]);

		try
		{
			await new MemoryStorage(ONBOARDING_RUN_RESULT_STORAGE_ID)
				.set(ONBOARDING_RUN_RESULT_KEY, onboardingRunResult)
			;
		}
		catch (error)
		{
			console.error(error);
		}
	};

	const runBackgroundManagersIfNeeded = async () => {
		const userId = getCurrentUserId();

		if (userId === 0 || backgroundManagersUserId === userId)
		{
			return;
		}

		backgroundManagersUserId = userId;

		// The popup waits for the tour only where this very start has queued it, so the manager of the popup
		// is told how the decision about the tour ended.
		const onboardingRunResult = await OnboardingUIManager.openInBackgroundIfNeeded();

		if (getCurrentUserId() !== userId)
		{
			return;
		}

		void publishOnboardingRunResult(onboardingRunResult);

		await LocationPermissionPopupUIManager.openInBackgroundIfNeeded(onboardingRunResult);
	};

	const rememberLocationPermissionGrantedIfNeeded = async (isAutoCheckInEnabledInSettings) => {
		if (isAutoCheckInEnabledInSettings === true)
		{
			await Tourist.remember(LOCATION_PERMISSION_GRANTED_REMEMBERED);
		}
	};

	const forgetLocationPermissionGrantedIfNeeded = async (isAutoCheckInEnabledInSettings) => {
		if (isAutoCheckInEnabledInSettings === true)
		{
			await Tourist.forget(LOCATION_PERMISSION_GRANTED_REMEMBERED);
		}
	};

	const announceLocationPermissionGranted = async (isAutoCheckInEnabledInSettings) => {
		await rememberLocationPermissionGrantedIfNeeded(isAutoCheckInEnabledInSettings);

		BX.postComponentEvent(LOCATION_PERMISSION_GRANTED_EVENT, []);
	};

	const startBackground = () => {
		if (isModuleInstalled('timeman'))
		{
			const { AutoCheckIn } = require('stafftrack/check-in-v3/auto-check-in');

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

					await announceLocationPermissionGranted(isAutoCheckInEnabledInSettings);

					return;
				}

				const result = await new Geo({ shouldShowAlert: true }).requestPosition();
				if (result.status === GeoStatus.SUCCESS)
				{
					void registerLocationPermissionGranted();

					await announceLocationPermissionGranted(isAutoCheckInEnabledInSettings);

					setTimeout(() => {
						LocationPermissionGrantedPopupUIManager.openComponent({
							isAutoCheckInEnabledInSettings: isAutoCheckInEnabledInSettings === true,
							isCheckInRequiredOnWorkDayStart: isCheckInRequiredOnWorkDayStart === true,
						});
						// the popup about the presence list gives way to this one until the next start
						void markShownInThisLaunch(LaunchPopup.AUTO_CHECK_INS_ENABLED);
					}, 300);
				}
			});

			BX.addCustomEvent(LOCATION_PERMISSION_POPUP_REVEAL_CHECK_IN, () => {
				setTimeout(() => {
					void Entry.revealCheckInEntry();
				}, 300);
			});
		}

		void runBackgroundManagersIfNeeded();
	};

	void (async () => {
		const state = await readState();

		// NO_RESULT comes only from stopped retries: nothing is known, so no generation is started.
		if (state === NO_RESULT)
		{
			return;
		}

		const { isAccessDenied, isCheckInRolloutEnabled, isGeoFeaturesAvailableByRegion } = state;

		// A refusal of access means the new check-in is not on for this user, the same as a rollout that is off.
		const isNewCheckIn = !(isAccessDenied === true || isCheckInRolloutEnabled === false);

		// Ahead of both gates below: the section of the work reports is open to either generation, and in a
		// region the check-in is switched off in as well.
		startWorkReportCounterSync({ isNewCheckIn });

		if (!isNewCheckIn)
		{
			// The previous generation ships with the background of the application, so this is answered
			// out of the local registry and not over the network. One decision, taken here, is what keeps
			// the two generations from tracking the same employee at once.
			const { startCheckInBackground } = await requireLazy('stafftrack:check-in-v2/background', false) ?? {};

			startCheckInBackground?.();

			return;
		}

		// The region the check-in is switched off in has the tab hidden and the server actions refused
		// with a 403. A tracker raised here would ask the employee for the geo permission and fill the
		// queue with points that never reach the server - for a feature that is off on this portal.
		if (isGeoFeaturesAvailableByRegion === false)
		{
			return;
		}

		startBackground();
	})();
})();
