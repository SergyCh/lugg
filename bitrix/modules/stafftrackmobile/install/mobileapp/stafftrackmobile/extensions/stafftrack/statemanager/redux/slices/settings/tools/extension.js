/**
 * @module stafftrack/statemanager/redux/slices/settings/tools
 */
jn.define('stafftrack/statemanager/redux/slices/settings/tools', (require, exports, module) => {
	const store = require('statemanager/redux/store');
	const { dispatch } = store;
	const { selectById } = require('stafftrack/statemanager/redux/slices/settings/selector');
	const { fetchIsCheckInToolEnabled } = require('stafftrack/statemanager/redux/slices/settings/thunk');

	const loadCheckInToolAvailability = (isForceLoad = false) => {
		const isLoaded = selectById(store.getState(), 'check_in_tool_enabled') !== undefined;

		if (!isForceLoad && isLoaded)
		{
			return Promise.resolve();
		}

		return dispatch(fetchIsCheckInToolEnabled()).catch((error) => {
			console.error('Failed to dispatch fetchIsCheckInToolEnabled:', error);
		});
	};

	module.exports = { loadCheckInToolAvailability };
});
