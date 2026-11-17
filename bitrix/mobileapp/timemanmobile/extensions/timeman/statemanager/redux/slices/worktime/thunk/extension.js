/**
 * @module timeman/statemanager/redux/slices/worktime/thunk
 */
jn.define('timeman/statemanager/redux/slices/worktime/thunk', (require, exports, module) => {
	const { createAsyncThunk } = require('statemanager/redux/toolkit');
	const { RunActionExecutor } = require('rest/run-action-executor');
	const { isOnline } = require('device/connection');
	const { sliceName } = require('timeman/statemanager/redux/slices/worktime/meta');

	const runActionPromise = ({ action, options }) => new Promise((resolve) => {
		(new RunActionExecutor(action, options))
			.enableJson()
			.setHandler(resolve)
			.setSkipDuplicateRequests()
			.call(false);
	});

	const condition = () => isOnline();

	const fetchCurrentRecord = createAsyncThunk(
		`${sliceName}/fetchCurrentRecord`,
		async () => {
			const response = await runActionPromise({
				action: 'timeman.V2.Record.getCurrentRecord',
				options: { userId: env.userId },
			});

			const record = response?.data ?? null;

			return { record };
		},
		{ condition },
	);

	const startWorkday = createAsyncThunk(
		`${sliceName}/start`,
		async () => {
			await runActionPromise({
				action: 'timeman.V2.Record.start',
			});
		},
		{ condition },
	);

	const pauseWorkday = createAsyncThunk(
		`${sliceName}/pause`,
		async () => {
			await runActionPromise({
				action: 'timeman.V2.Record.pause',
			});
		},
		{ condition },
	);

	const continueWorkday = createAsyncThunk(
		`${sliceName}/continue`,
		async () => {
			await runActionPromise({
				action: 'timeman.V2.Record.continue',
			});
		},
		{ condition },
	);

	/**
	 * @param {Object} params
	 * @param {string} [params.reason]
	 * @param {number} [params.stopTimestamp]
	 */
	const stopWorkday = createAsyncThunk(
		`${sliceName}/stop`,
		async ({ reason, stopTimestamp } = {}) => {
			const options = {};
			if (reason)
			{
				options.reason = reason;
			}

			if (stopTimestamp)
			{
				options.stopTimestamp = stopTimestamp;
			}

			await runActionPromise({
				action: 'timeman.V2.Record.stop',
				options,
			});
		},
		{ condition },
	);

	module.exports = {
		fetchCurrentRecord,
		startWorkday,
		pauseWorkday,
		continueWorkday,
		stopWorkday,
	};
});
