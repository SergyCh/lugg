/**
 * @module timeman/statemanager/redux/slices/worktime/selector
 */
jn.define('timeman/statemanager/redux/slices/worktime/selector', (require, exports, module) => {
	const { createDraftSafeSelector } = require('statemanager/redux/toolkit');
	const { sliceName, RecordStatus, FetchStatus } = require('timeman/statemanager/redux/slices/worktime/meta');

	const selectSlice = (state) => state[sliceName];

	const selectRecord = createDraftSafeSelector(
		selectSlice,
		(slice) => slice?.record ?? null,
	);

	const selectRecordId = createDraftSafeSelector(
		selectRecord,
		(record) => record?.id ?? null,
	);

	const selectStatus = createDraftSafeSelector(
		selectSlice,
		(slice) => slice?.state?.status ?? RecordStatus.UNKNOWN,
	);

	const selectActions = createDraftSafeSelector(
		selectSlice,
		(slice) => slice?.state?.actions ?? {},
	);

	const selectShift = createDraftSafeSelector(
		selectSlice,
		(slice) => slice?.shift ?? null,
	);

	const selectSchedule = createDraftSafeSelector(
		selectSlice,
		(slice) => slice?.schedule ?? null,
	);

	const selectFetchStatus = createDraftSafeSelector(
		selectSlice,
		(slice) => slice?.fetchStatus ?? FetchStatus.IDLE,
	);

	const selectIsOpened = createDraftSafeSelector(
		selectStatus,
		(status) => status === RecordStatus.OPENED,
	);

	const selectIsPaused = createDraftSafeSelector(
		selectStatus,
		(status) => status === RecordStatus.PAUSED,
	);

	const selectIsClosed = createDraftSafeSelector(
		selectStatus,
		(status) => status === RecordStatus.CLOSED,
	);

	const selectIsLoading = createDraftSafeSelector(
		selectFetchStatus,
		(fetchStatus) => fetchStatus === FetchStatus.LOADING,
	);

	const selectIsLoaded = createDraftSafeSelector(
		selectFetchStatus,
		(fetchStatus) => fetchStatus === FetchStatus.LOADED,
	);

	const selectDuration = createDraftSafeSelector(
		selectRecord,
		(record) => record?.duration ?? 0,
	);

	const selectBreakLength = createDraftSafeSelector(
		selectRecord,
		(record) => record?.breakLength ?? 0,
	);

	const selectIsExpired = createDraftSafeSelector(
		selectStatus,
		selectIsOpened,
		selectActions,
		(status, isOpened, actions) => (
			status === RecordStatus.EXPIRED
			|| (isOpened && !actions.canPause && !actions.canContinue && !actions.canStart)
		),
	);

	module.exports = {
		selectRecord,
		selectRecordId,
		selectStatus,
		selectActions,
		selectShift,
		selectSchedule,
		selectFetchStatus,
		selectIsOpened,
		selectIsPaused,
		selectIsClosed,
		selectIsLoading,
		selectIsLoaded,
		selectDuration,
		selectBreakLength,
		selectIsExpired,
	};
});
