/**
 * @module stafftrack/layout/check-in-v2/tabs/shifts/preload
 */
jn.define('stafftrack/layout/check-in-v2/tabs/shifts/preload', (require, exports, module) => {
	const { RunActionExecutor } = require('rest/run-action-executor');

	function preload()
	{
		return new Promise((resolve) => {
			void new RunActionExecutor('stafftrackmobile.v2.CheckIn.isEnabledBySettings')
				.setHandler((response) => {
					resolve({ isEnabledBySettings: response?.status === 'success' && response.data === true });
				})
				.call()
			;
		});
	}

	module.exports = { preload };
});
