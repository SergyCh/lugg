/**
 * @module timeman/statemanager/redux/slices/worktime
 */
jn.define('timeman/statemanager/redux/slices/worktime', (require, exports, module) => {
	const { ReducerRegistry } = require('statemanager/redux/reducer-registry');
	const { createSlice } = require('statemanager/redux/toolkit');
	const { sliceName, initialState, RecordStatus, FetchStatus } = require('timeman/statemanager/redux/slices/worktime/meta');
	const selectors = require('timeman/statemanager/redux/slices/worktime/selector');
	const {
		fetchCurrentRecord,
		startWorkday,
		pauseWorkday,
		continueWorkday,
		stopWorkday,
	} = require('timeman/statemanager/redux/slices/worktime/thunk');

	const prepareRecord = (data) => {
		if (!data)
		{
			return null;
		}

		return {
			id: Number(data.id),
			userId: Number(data.userId),
			startTime: data.startTime ?? null,
			endTime: data.endTime ?? null,
			duration: data.duration ?? null,
			breakLength: data.breakLength ?? null,
			isApproved: Boolean(data.isApproved),
		};
	};

	const prepareState = (data) => {
		if (!data?.state)
		{
			return initialState.state;
		}

		const { state } = data;

		return {
			status: state.status ?? RecordStatus.UNKNOWN,
			actions: {
				canStart: Boolean(state.actions?.canStart),
				canPause: Boolean(state.actions?.canPause),
				canStop: Boolean(state.actions?.canStop),
				canContinue: Boolean(state.actions?.canContinue),
				canReopen: Boolean(state.actions?.canReopen),
			},
		};
	};

	const prepareShift = (data) => {
		if (!data?.shift)
		{
			return null;
		}

		const { shift } = data;

		return {
			id: Number(shift.id),
			name: shift.name ?? '',
			workTimeStart: shift.workTimeStart ?? 0,
			workTimeEnd: shift.workTimeEnd ?? 0,
			start: shift.start ?? null,
			stop: shift.stop ?? null,
		};
	};

	const prepareSchedule = (data) => {
		if (!data?.schedule)
		{
			return null;
		}

		const { schedule } = data;

		return {
			id: Number(schedule.id),
			name: schedule.name ?? '',
			type: schedule.type ?? '',
		};
	};

	const worktimeSlice = createSlice({
		name: sliceName,
		initialState,
		reducers: {
			worktimeRecordSet: {
				reducer: (state, { payload }) => {
					state.record = payload.record;
					state.state = payload.state;
					state.shift = payload.shift;
					state.schedule = payload.schedule;
				},
				prepare: (data) => ({
					payload: {
						record: prepareRecord(data),
						state: prepareState(data),
						shift: prepareShift(data),
						schedule: prepareSchedule(data),
					},
				}),
			},
			worktimeRecordCleared: (state) => {
				state.record = initialState.record;
				state.state = initialState.state;
				state.shift = initialState.shift;
				state.schedule = initialState.schedule;
				state.fetchStatus = FetchStatus.IDLE;
			},
		},
		extraReducers: (builder) => {
			builder
				.addCase(fetchCurrentRecord.pending, (state) => {
					state.fetchStatus = FetchStatus.LOADING;
				})
				.addCase(fetchCurrentRecord.fulfilled, (state, { payload }) => {
					const { record: data } = payload;

					state.record = prepareRecord(data);
					state.state = prepareState(data);
					state.shift = prepareShift(data);
					state.schedule = prepareSchedule(data);
					state.fetchStatus = FetchStatus.LOADED;
				})
				.addCase(fetchCurrentRecord.rejected, (state) => {
					state.fetchStatus = FetchStatus.ERROR;
				});
		},
	});

	const {
		worktimeRecordSet,
		worktimeRecordCleared,
	} = worktimeSlice.actions;

	const { reducer } = worktimeSlice;

	ReducerRegistry.register(sliceName, reducer);

	const { subscribe, getState } = require('statemanager/redux/store');

	/**
	 * Subscribe to workday state changes.
	 * Fires callback synchronously with current state, then on every relevant store change.
	 *
	 * @param {Function} callback - receives WorkdayState value
	 * @return {Function} unsubscribe
	 */
	function subscribeToWorkDayState(callback)
	{
		let prevWorkdayState = null;
		let prevRecord = null;

		const check = () => {
			const state = getState();
			const workdayState = selectors.selectWorkdayState(state);
			const record = selectors.selectRecord(state);

			if (workdayState !== prevWorkdayState || record !== prevRecord)
			{
				prevWorkdayState = workdayState;
				prevRecord = record;
				callback(workdayState);
			}
		};

		check();

		return subscribe(check);
	}

	module.exports = {
		worktimeReducer: reducer,
		...selectors,
		worktimeRecordSet,
		worktimeRecordCleared,
		fetchCurrentRecord,
		startWorkday,
		pauseWorkday,
		continueWorkday,
		stopWorkday,
		subscribeToWorkDayState,
		RecordStatus,
		FetchStatus,
	};
});
