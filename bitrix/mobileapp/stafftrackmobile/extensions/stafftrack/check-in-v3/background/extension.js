(() => {
	const require = jn.require;

	const { isModuleInstalled } = require('module');
	const { Feature } = require('feature');
	const { Tourist } = require('tourist');
	const { Geo, GeoStatus } = require('utils/geo');
	const { requireLazy } = require('require-lazy');
	const { OnboardingUIManager } = require('stafftrack/check-in-v3/onboarding/ui-manager');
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
	const { getLocationPermissionPopupState } = require('stafftrack/check-in-v3/location-permission-popup/api');
	const { NO_RESULT, createCancellationToken, withDeadline } = require('stafftrack/check-in-v3/deadline');
	const { Entry } = require('stafftrack/entry');

	// The bound every request-shaped wait of the subsystem carries: answers to those are bimodal -
	// back within milliseconds, or never back at all. This one decides whether the tracker is created
	// at all, and left unbounded a request the transport accepted and then lost keeps the whole
	// background from starting for the rest of the session - invisibly, since the journal of the
	// tracking lives inside the object that was never built.
	const STATE_WAIT_TIMEOUT_MS = 5000;

	// The tracker measures the same request against the same bound, but it does so up to three times,
	// so no single lapse there is final. This gate has one answer and it stands for the whole session,
	// while the request it stands on is made at the coldest moment there is - a start where nothing is
	// cached yet and the whole application is asking for something. So a lapsed bound is not a verdict
	// here: the request is never cancelled and lives on, and the second wait below is on that very same
	// one. Only a silence as long as the three attempts of the tracker add up to hands the session over.
	const STATE_LATE_ANSWER_TIMEOUT_MS = 10000;

	const readState = async () => {
		const request = getLocationPermissionPopupState();
		const state = await withDeadline(request, STATE_WAIT_TIMEOUT_MS, createCancellationToken());

		if (state !== NO_RESULT)
		{
			return state;
		}

		return withDeadline(request, STATE_LATE_ANSWER_TIMEOUT_MS, createCancellationToken());
	};

	let backgroundManagersUserId = null;

	const getCurrentUserId = () => Number(env.userId) || 0;

	const runBackgroundManagersIfNeeded = async () => {
		const userId = getCurrentUserId();

		if (userId === 0 || backgroundManagersUserId === userId)
		{
			return;
		}

		backgroundManagersUserId = userId;

		await OnboardingUIManager.openInBackgroundIfNeeded();

		if (getCurrentUserId() !== userId)
		{
			return;
		}

		await LocationPermissionPopupUIManager.openInBackgroundIfNeeded();
	};

	const rememberLocationPermissionGrantedIfNeeded = async (isAutoCheckInEnabledInSettings) => {
		if (isAutoCheckInEnabledInSettings === true)
		{
			await Tourist.remember(LOCATION_PERMISSION_GRANTED_REMEMBERED);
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

				if (Geo.isLocationPermissionGranted(status))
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
					return;
				}

				status = await Geo.getLocationStatus();

				if (Geo.isLocationPermissionGranted(status))
				{
					await announceLocationPermissionGranted(isAutoCheckInEnabledInSettings);

					return;
				}

				const result = await new Geo({ shouldShowAlert: true }).requestPosition();
				if (result.status === GeoStatus.SUCCESS)
				{
					await announceLocationPermissionGranted(isAutoCheckInEnabledInSettings);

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

		void runBackgroundManagersIfNeeded();
	};

	void (async () => {
		const state = await readState();
		const {
			isLoaded,
			isCheckInRolloutEnabled,
			isGeoFeaturesAvailableByRegion,
		} = state === NO_RESULT ? {} : state;

		// An unknown state - the request failed, or both its bounds lapsed - is the state the previous
		// generation is left with no background of its own on: no tracking, no permission popups and
		// no onboarding for the rest of the session. This generation loses nothing to the handover,
		// its own preconditions read the very same unloaded answer and raise no cycle either way.
		if (!isLoaded || !isCheckInRolloutEnabled)
		{
			// The previous generation ships with the background of the application, so this is answered
			// out of the local registry and not over the network - the state being unknown is what an
			// installation with no network looks like, and that is exactly where the handover matters.
			// Nothing is started until it is asked to: one decision, taken here, is what keeps the two
			// generations from tracking the same employee at once.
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
