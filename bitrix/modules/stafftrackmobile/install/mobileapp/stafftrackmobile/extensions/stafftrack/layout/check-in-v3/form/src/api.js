/**
 * @module stafftrack/layout/check-in-v3/form/src/api
 */
jn.define('stafftrack/layout/check-in-v3/form/src/api', (require, exports, module) => {
	const { RunActionExecutor } = require('rest/run-action-executor');

	function loadCheckInForm(latitude = 0, longitude = 0)
	{
		return new Promise((resolve) => {
			void new RunActionExecutor(
				'stafftrackmobile.v2.CheckIn.loadCheckInForm',
				{ latitude, longitude },
			)
				.setHandler((response) => resolve(response?.status === 'success' ? response.data : null))
				.call()
				// a network failure rejects the call without ever reaching the handler
				.catch(() => resolve(null))
			;
		});
	}

	module.exports = {
		loadCheckInForm,
	};
});
