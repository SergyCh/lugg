/**
 * @module timeman/statemanager/redux/slices/worktime/meta
 */
jn.define('timeman/statemanager/redux/slices/worktime/meta', (require, exports, module) => {
	const sliceName = 'timeman:worktime';

	const RecordStatus = Object.freeze({
		OPENED: 'opened',
		PAUSED: 'paused',
		CLOSED: 'closed',
		EXPIRED: 'expired',
		UNKNOWN: 'unknown',
	});

	const FetchStatus = Object.freeze({
		IDLE: 'idle',
		LOADING: 'loading',
		LOADED: 'loaded',
		ERROR: 'error',
	});

	const defaultState = {
		record: null,
		state: {
			status: RecordStatus.UNKNOWN,
			actions: {
				canStart: false,
				canPause: false,
				canStop: false,
				canContinue: false,
				canReopen: false,
			},
		},
		shift: null,
		schedule: null,
		fetchStatus: FetchStatus.IDLE,
	};

	module.exports = {
		sliceName,
		initialState: defaultState,
		RecordStatus,
		FetchStatus,
	};
});
