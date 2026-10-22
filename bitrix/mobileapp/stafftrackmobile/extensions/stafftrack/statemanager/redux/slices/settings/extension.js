/**
 * @module stafftrack/statemanager/redux/slices/settings
 */
jn.define('stafftrack/statemanager/redux/slices/settings', (require, exports, module) => {
	const { ReducerRegistry } = require('statemanager/redux/reducer-registry');
	const { createSlice } = require('statemanager/redux/toolkit');
	const { sliceName, settingsAdapter, initialState } = require('stafftrack/statemanager/redux/slices/settings/meta');

	const settingsSlice = createSlice({
		name: sliceName,
		initialState,
		reducers: {
			settingUpserted: (state, { payload }) => {
				settingsAdapter.upsertOne(state, payload);
			},
			settingsUpserted: (state, { payload }) => {
				settingsAdapter.upsertMany(state, payload);
			},
		},
	});

	const {
		settingUpserted,
		settingsUpserted,
	} = settingsSlice.actions;

	ReducerRegistry.register(sliceName, settingsSlice.reducer);

	module.exports = {
		settingUpserted,
		settingsUpserted,
	};
});
