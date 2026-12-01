/**
 * @module stafftrack/check-in-v2/location-permission-popup/ui-manager
 */
jn.define('stafftrack/check-in-v2/location-permission-popup/ui-manager', (require, exports, module) => {
	const { Feature } = require('feature');
	const { Tourist } = require('tourist');
	const { Geo } = require('utils/geo');
	const { BackgroundUIManager } = require('background/ui-manager');
	const {
		LOCATION_PERMISSION_POPUP_COMPONENT_NAME,
		LOCATION_PERMISSION_POPUP_SHOWN,
		LOCATION_PERMISSION_POPUP_TIMEMAN_SHOWN,
		LOCATION_PERMISSION_GRANTED_REMEMBERED,
		LOCATION_PERMISSION_GRANTED_TEST,
	} = require('stafftrack/check-in-v2/location-permission-popup/const');
	const {
		getLocationPermissionPopupState,
		getLiveLocationPermissionPopupState,
	} = require('stafftrack/check-in-v2/location-permission-popup/api');
	const {
		openLocationPermissionPopupComponent,
	} = require('stafftrack/check-in-v2/location-permission-popup/component-opener');
	// Taken from the next generation on purpose: the bounded wait carries no logic of a generation, and
	// a copy of it here would be a second race to keep in step with the first.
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

	class LocationPermissionPopupUIManager
	{
		/**
		 * @public
		 * @param {LocationPermissionPopupOpenParams} [params]
		 */
		static openComponent(params = {})
		{
			openLocationPermissionPopupComponent(params);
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
		 * @public
		 * @return {Promise<void>}
		 */
		static async openInBackgroundIfNeeded()
		{
			if (!Feature.isLocationStatusSupported())
			{
				return;
			}

			await Tourist.ready();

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
