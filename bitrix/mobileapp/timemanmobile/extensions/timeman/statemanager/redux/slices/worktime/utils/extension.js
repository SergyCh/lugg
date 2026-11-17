/**
 * @module timeman/statemanager/redux/slices/worktime/utils
 */
jn.define('timeman/statemanager/redux/slices/worktime/utils', (require, exports, module) => {
	const { debounce } = require('utils/function');
	const { dispatch, getState } = require('statemanager/redux/store');
	const {
		worktimeRecordSet,
		selectRecord,
		selectShift,
		selectSchedule,
		RecordStatus,
	} = require('timeman/statemanager/redux/slices/worktime');

	const DEBOUNCE_DELAY = 500;

	const WORKTIME_COMMANDS = new Set([
		'start',
		'pause',
		'continue',
		'stop',
		'relaunch',
		'edit',
		'approve',
	]);

	const STATE_MAP = {
		OPENED: RecordStatus.OPENED,
		PAUSED: RecordStatus.PAUSED,
		CLOSED: RecordStatus.CLOSED,
		EXPIRED: RecordStatus.EXPIRED,
	};

	const extractInfo = (params) => {
		if (params?.info)
		{
			return params.info;
		}

		if (params?.STATE || params?.INFO)
		{
			return {
				state: params.STATE ?? params.INFO?.CURRENT_STATUS,
				dateStart: params.INFO?.DATE_START,
				dateFinish: params.INFO?.DATE_FINISH,
				timeLeaks: params.INFO?.TIME_LEAKS,
				duration: params.INFO?.DURATION,
				canOpen: params.CAN_OPEN,
				lastPause: params.LAST_PAUSE,
			};
		}

		return null;
	};

	/**
	 * @param {object} params
	 * @param {object} [params.info]
	 * @param {number} [params.entityId]
	 */
	const applyPullData = (params) => {
		const info = extractInfo(params);
		if (!info)
		{
			return;
		}

		const { entityId } = params ?? {};
		const state = getState();
		const currentRecord = selectRecord(state);

		const status = STATE_MAP[info.state] ?? RecordStatus.UNKNOWN;
		const isOpened = status === RecordStatus.OPENED;
		const isPaused = status === RecordStatus.PAUSED;
		const isClosed = status === RecordStatus.CLOSED;
		const isExpired = status === RecordStatus.EXPIRED;

		dispatch(worktimeRecordSet({
			id: entityId ?? currentRecord?.id,
			userId: currentRecord?.userId ?? env.userId,
			startTime: info.dateStart || null,
			endTime: info.dateFinish || null,
			duration: info.duration ?? currentRecord?.duration,
			breakLength: info.timeLeaks ?? currentRecord?.breakLength,
			isApproved: currentRecord?.isApproved ?? false,
			state: {
				status,
				actions: {
					canStart: isClosed && Boolean(info.canOpen),
					canPause: isOpened,
					canStop: isOpened || isPaused || isExpired,
					canContinue: isPaused,
					canReopen: info.canOpen === 'REOPEN',
				},
			},
			shift: selectShift(state),
			schedule: selectSchedule(state),
		}));
	};

	const applyPullDataDebounced = debounce((params) => {
		applyPullData(params);
	}, DEBOUNCE_DELAY);

	/**
	 * @param {object} data
	 * @param {string} data.command
	 * @param {object} data.params
	 */
	const subscribeToPullEvent = (data) => {
		if (WORKTIME_COMMANDS.has(data.command))
		{
			applyPullDataDebounced(data.params);
		}
	};

	module.exports = { subscribeToPullEvent };
});
