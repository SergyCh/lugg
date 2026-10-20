/**
 * @module stafftrack/check-in-v3/location-permission-popup/api
 */
jn.define('stafftrack/check-in-v3/location-permission-popup/api', (require, exports, module) => {
	const { RunActionExecutor } = require('rest/run-action-executor');

	const CACHE_TTL = 24 * 60 * 60;

	/**
	 * @returns {Promise<LocationPermissionPopupState>}
	 */
	function getLocationPermissionPopupState()
	{
		return new Promise((resolve) => {
			const handle = (response) => {
				const isLoaded = response?.status === 'success' && Boolean(response.data);
				const data = isLoaded ? response.data : {};

				resolve({
					isLoaded,
					isAutoCheckInEnabledInSettings: data.isAutoCheckInEnabledInSettings === true,
					isCheckInRequiredOnWorkDayStart: data.isCheckInRequiredOnWorkDayStart === true,
					isCheckInRolloutEnabled: data.isCheckInRolloutEnabled === true,
					// Read the other way round than the flags above: only an explicit ban forbids. A
					// portal that has not been updated to a server which answers this field at all is
					// a portal where the check-in was never restricted by region.
					isGeoFeaturesAvailableByRegion: data.isGeoFeaturesAvailableByRegion !== false,
				});
			};

			// the cache answers instantly and keeps the state readable offline, but the request is never
			// skipped: otherwise a rollout switch on the server stays unseen until the ttl expires
			void new RunActionExecutor('stafftrackmobile.v2.CheckIn.Settings.getLocationPermissionPopupState')
				.setCacheId(`stafftrack.locationPermissionPopupState_${currentDomain}_${env.userId}`)
				.setCacheTtl(CACHE_TTL)
				.setSkipDuplicateRequests()
				.setCacheHandler(handle)
				.setHandler(handle)
				.call(true)
				.catch(() => handle(null));
		});
	}

	module.exports = {
		getLocationPermissionPopupState,
	};
});
