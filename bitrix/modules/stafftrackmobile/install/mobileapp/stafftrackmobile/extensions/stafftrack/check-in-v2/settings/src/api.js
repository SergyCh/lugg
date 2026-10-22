/**
 * @module stafftrack/check-in-v2/settings/src/api
 */
jn.define('stafftrack/check-in-v2/settings/src/api', (require, exports, module) => {
	const { RunActionExecutor } = require('rest/run-action-executor');

	function runVoidAction(actionName, data = {})
	{
		return new Promise((resolve) => {
			void new RunActionExecutor(actionName, data)
				.setHandler((response) => resolve(response?.status === 'success'))
				.call()
			;
		});
	}

	function loadSettings()
	{
		return new Promise((resolve) => {
			void new RunActionExecutor('stafftrackmobile.v2.CheckIn.getSettings')
				.setHandler((response) => resolve(response?.status === 'success' ? response.data : null))
				.call()
			;
		});
	}

	function changeTimemanIntegration(enabled)
	{
		return runVoidAction(
			'stafftrack.Option.changeTimemanIntegrationOption',
			{ enabled: enabled ? 'Y' : 'N' },
		);
	}

	function enableCheckIn()
	{
		return runVoidAction('stafftrack.Feature.turnCheckInSettingOn');
	}

	function disableCheckIn()
	{
		return runVoidAction('stafftrack.Feature.turnCheckInSettingOff');
	}

	module.exports = {
		loadSettings,
		changeTimemanIntegration,
		enableCheckIn,
		disableCheckIn,
	};
});
