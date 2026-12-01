/**
 * @module stafftrack/check-in-v3/location-permission-popup/api
 */
jn.define('stafftrack/check-in-v3/location-permission-popup/api', (require, exports, module) => {
	const { RunActionExecutor } = require('rest/run-action-executor');

	const STATE_ACTION = 'stafftrackmobile.v2.CheckIn.Settings.getLocationPermissionPopupState';
	const CACHE_TTL = 24 * 60 * 60;
	const ACCESS_DENIED_CODE = 403;

	/**
	 * The action filters answer 403 where the new check-in is off on the portal or the user is not an
	 * intranet one. Authentication, CSRF and network failures carry codes of their own and stay transient.
	 *
	 * @param {ActionResponse|null} response
	 * @returns {boolean}
	 */
	function isAccessDeniedResponse(response)
	{
		const errors = response?.status === 'error' && Array.isArray(response.errors) ? response.errors : [];

		return errors.length > 0 && errors.every((error) => Number(error?.code) === ACCESS_DENIED_CODE);
	}

	/**
	 * @param {ActionResponse|null} response
	 * @returns {LocationPermissionPopupState}
	 */
	function normalizeState(response)
	{
		const isLoaded = response?.status === 'success' && Boolean(response.data);
		const data = isLoaded ? response.data : {};

		return {
			isLoaded,
			isAccessDenied: isAccessDeniedResponse(response),
			isAutoCheckInEnabledInSettings: data.isAutoCheckInEnabledInSettings === true,
			isCheckInRequiredOnWorkDayStart: data.isCheckInRequiredOnWorkDayStart === true,
			isCheckInRolloutEnabled: data.isCheckInRolloutEnabled === true,
			isPresenceSignalEnabled: data.isPresenceSignalEnabled === true,
			isPostponementLimitReached: data.isPostponementLimitReached === true,
			// Read the other way round than the flags above: only an explicit ban forbids. A
			// portal that has not been updated to a server which answers this field at all is
			// a portal where the check-in was never restricted by region.
			isGeoFeaturesAvailableByRegion: data.isGeoFeaturesAvailableByRegion !== false,
		};
	}

	/**
	 * Both reads of the state share one record of the executor cache, and the executor names that
	 * record after the id and the ttl together: a read that set either of them apart would write its
	 * answer where the other read never looks.
	 *
	 * @returns {RunActionExecutor}
	 */
	function createStateExecutor()
	{
		return new RunActionExecutor(STATE_ACTION)
			.setCacheId(`stafftrack.locationPermissionPopupState_${currentDomain}_${env.userId}`)
			.setCacheTtl(CACHE_TTL)
			.setSkipDuplicateRequests();
	}

	/**
	 * @returns {Promise<LocationPermissionPopupState>}
	 */
	function getLocationPermissionPopupState()
	{
		return new Promise((resolve) => {
			const handle = (response) => resolve(normalizeState(response));

			// the cache answers instantly and keeps the state readable offline, but the request is never
			// skipped: otherwise a rollout switch on the server stays unseen until the ttl expires
			void createStateExecutor()
				.setCacheHandler(handle)
				.setHandler(handle)
				.call(true)
				.catch(() => handle(null));
		});
	}

	/**
	 * The state as the server sees it now, for a decision a cache must not take: a cached state may
	 * predate a postponement made since, on this device or on another one. Nothing is read from the
	 * cache, yet the answer still replaces the shared record, so every later read sees it as well.
	 * A request for the state already on its way is joined instead of being sent a second time.
	 *
	 * @returns {Promise<LocationPermissionPopupState>} isLoaded is false when the server gave no answer
	 */
	function getLiveLocationPermissionPopupState()
	{
		return new Promise((resolve) => {
			const handle = (response) => resolve(normalizeState(response));

			void createStateExecutor()
				.setHandler(handle)
				.call(false)
				.catch(() => handle(null));
		});
	}

	/**
	 * A command, not a read of a state: no cache is read - a postponement answered from a cache
	 * would never reach the server. The executor still keeps its own copy of the answer under a
	 * default key, and nothing ever looks at it. The mark is a service record, so a request that
	 * failed is swallowed - the caller is answered either way and the popup closes as it did before.
	 *
	 * @param {string} action
	 * @returns {Promise<void>}
	 */
	function runCommand(action)
	{
		return new Promise((resolve) => {
			void new RunActionExecutor(action)
				.setHandler(() => resolve())
				.call()
				.catch(() => resolve());
		});
	}

	/**
	 * @returns {Promise<void>}
	 */
	function postponeLocationPermission()
	{
		return runCommand('stafftrackmobile.v2.CheckIn.Settings.postponeLocationPermission');
	}

	/**
	 * @returns {Promise<void>}
	 */
	function registerLocationPermissionGranted()
	{
		return runCommand('stafftrackmobile.v2.CheckIn.Settings.registerLocationPermissionGranted');
	}

	module.exports = {
		getLocationPermissionPopupState,
		getLiveLocationPermissionPopupState,
		postponeLocationPermission,
		registerLocationPermissionGranted,
	};
});
