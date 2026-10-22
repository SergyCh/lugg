/**
 * @module stafftrack/statemanager/redux/slices/settings/thunk
 */
jn.define('stafftrack/statemanager/redux/slices/settings/thunk', (require, exports, module) => {
	const { RunActionExecutor } = require('rest/run-action-executor');
	const { settingUpserted } = require('stafftrack/statemanager/redux/slices/settings');
	const { dispatch } = require('statemanager/redux/store');

	const fetchIsCheckInToolEnabled = () => async () => {
		try
		{
			void new RunActionExecutor('stafftrackmobile.v2.CheckIn.isEnabledBySettings')
				.setHandler((response) => {
					if (response?.status === 'success')
					{
						dispatch(
							settingUpserted({
								id: 'check_in_tool_enabled',
								value: response?.data,
							}),
						);
					}
				})
				.call()
			;
		}
		catch (error)
		{
			console.error('Failed to load check-in settings:', error);
		}
	};

	module.exports = {
		fetchIsCheckInToolEnabled,
	};
});
