/**
 * @module stafftrack/check-in-v2/location-permission-popup/api
 */
jn.define('stafftrack/check-in-v2/location-permission-popup/api', (require, exports, module) => {
	const { RunActionExecutor } = require('rest/run-action-executor');

	const STATE_ACTION = 'stafftrackmobile.v2.CheckIn.Settings.getLocationPermissionPopupState';
	const CACHE_TTL = 24 * 60 * 60;

	/**
	 * @param {ActionResponse|null} response
	 * @returns {boolean}
	 */
	function isStateLoaded(response)
	{
		return response?.status === 'success' && Boolean(response.data);
	}

	/**
	 * @param {ActionResponse|null} response
	 * @returns {{
	 *   isAutoCheckInEnabledInSettings: boolean,
	 *   isCheckInRequiredOnWorkDayStart: boolean,
	 *   isPostponementLimitReached: boolean,
	 * }}
	 */
	function normalizeState(response)
	{
		const data = isStateLoaded(response) ? response.data : {};

		return {
			isAutoCheckInEnabledInSettings: data.isAutoCheckInEnabledInSettings === true,
			isCheckInRequiredOnWorkDayStart: data.isCheckInRequiredOnWorkDayStart === true,
			isPostponementLimitReached: data.isPostponementLimitReached === true,
		};
	}

	/**
	 * The record of the executor cache is kept per portal user, so while either of them is unknown
	 * there is no record to read or to write. Both reads of the state share that record, and the
	 * executor names it after the id and the ttl together: a read that set either of them apart would
	 * write its answer where the other read never looks.
	 *
	 * @returns {RunActionExecutor|null} null while the portal or the user of the session is unknown
	 */
	function createStateExecutor()
	{
		const domain = globalThis.currentDomain;
		const userId = globalThis.env?.userId;
		if (!domain || userId === null || userId === undefined)
		{
			return null;
		}

		return new RunActionExecutor(STATE_ACTION)
			.setCacheId(`stafftrack.locationPermissionPopupState_${domain}_${userId}`)
			.setCacheTtl(CACHE_TTL)
			.setSkipDuplicateRequests();
	}

	/**
	 * @returns {Promise<{
	 *   isAutoCheckInEnabledInSettings: boolean,
	 *   isCheckInRequiredOnWorkDayStart: boolean,
	 *   isPostponementLimitReached: boolean,
	 * }>}
	 */
	function getLocationPermissionPopupState()
	{
		const executor = createStateExecutor();
		if (executor === null)
		{
			return Promise.resolve(normalizeState(null));
		}

		return new Promise((resolve) => {
			const handle = (response) => resolve(normalizeState(response));

			void executor
				.setSkipRequestIfCacheExists()
				.setCacheHandler(handle)
				.setHandler(handle)
				.call(true)
				.catch(console.error);
		});
	}

	/**
	 * The state as the server sees it now, for a decision a cache must not take: a cached state may
	 * predate a postponement made since, on this device or on another one. Nothing is read from the
	 * cache, yet the answer still replaces the shared record, so every later read sees it as well.
	 * A request for the state already on its way is joined instead of being sent a second time.
	 * isLoaded is false when the server gave no answer.
	 *
	 * @returns {Promise<{
	 *   isLoaded: boolean,
	 *   isAutoCheckInEnabledInSettings: boolean,
	 *   isCheckInRequiredOnWorkDayStart: boolean,
	 *   isPostponementLimitReached: boolean,
	 * }>}
	 */
	function getLiveLocationPermissionPopupState()
	{
		const executor = createStateExecutor();
		if (executor === null)
		{
			return Promise.resolve({ isLoaded: false, ...normalizeState(null) });
		}

		return new Promise((resolve) => {
			const handle = (response) => resolve({ isLoaded: isStateLoaded(response), ...normalizeState(response) });

			void executor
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
