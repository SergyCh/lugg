/**
 * @module stafftrack/statemanager/redux/slices/settings/selector
 */
jn.define('stafftrack/statemanager/redux/slices/settings/selector', (require, exports, module) => {
	const { sliceName, settingsAdapter } = require('stafftrack/statemanager/redux/slices/settings/meta');
	const { createDraftSafeSelector } = require('statemanager/redux/toolkit');

	const { selectById } = settingsAdapter.getSelectors(
		(state) => state[sliceName] ?? settingsAdapter.getInitialState(),
	);

	const selectIsCheckInToolEnabled = createDraftSafeSelector(
		(state) => selectById(state, 'check_in_tool_enabled'),
		(checkInSetting) => checkInSetting?.value ?? null,
	);

	module.exports = {
		selectById,
		selectIsCheckInToolEnabled,
	};
});