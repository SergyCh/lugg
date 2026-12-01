/**
 * @module stafftrack/layout/check-in-v3/inline-form/src/api
 */
jn.define('stafftrack/layout/check-in-v3/inline-form/src/api', (require, exports, module) => {
	const { RunActionExecutor } = require('rest/run-action-executor');

	/**
	 * Bootstrap of the check-in: address, map snapshot, work day settings and chat defaults.
	 * Called without coordinates on a geo cache hit, exactly as the full form does.
	 * @param {number} [latitude]
	 * @param {number} [longitude]
	 * @param {?string} [dialogId]
	 * @return {Promise<?InlineCheckInFormData>} null when the action failed
	 */
	function loadCheckInForm(latitude = 0, longitude = 0, dialogId = null)
	{
		return new Promise((resolve) => {
			void new RunActionExecutor(
				'stafftrackmobile.v2.CheckIn.loadCheckInForm',
				{ latitude, longitude, dialogId: dialogId ?? '' },
			)
				.setHandler((response) => resolve(response?.status === 'success' ? response.data : null))
				.call()
				// A request that never reached the server rejects instead of answering, and the handler
				// is not called at all. Left unhandled it would hold the skeleton of the snapshot until
				// the watchdog of the controller gives up, instead of the refusal the contract promises.
				.catch(() => resolve(null))
			;
		});
	}

	/**
	 * Settings of the check-in the block reads for the badge of the auto check-in alone. Kept apart
	 * from the bootstrap of the form: `loadCheckInForm` belongs to the write path of the check-in
	 * and does not carry the settings, and the badge must not delay the snapshot.
	 * @return {Promise<?InlineCheckInSettings>} null when the action failed
	 */
	function loadCheckInSettings()
	{
		return new Promise((resolve) => {
			void new RunActionExecutor('stafftrackmobile.v2.CheckIn.Settings.getSettings')
				.setHandler((response) => resolve(response?.status === 'success' ? response.data : null))
				.call()
				.catch(() => resolve(null))
			;
		});
	}

	module.exports = { loadCheckInForm, loadCheckInSettings };
});
