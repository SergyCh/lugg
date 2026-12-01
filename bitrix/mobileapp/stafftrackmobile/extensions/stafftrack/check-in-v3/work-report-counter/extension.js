/**
 * @module stafftrack/check-in-v3/work-report-counter
 */
jn.define('stafftrack/check-in-v3/work-report-counter', (require, exports, module) => {
	const { RunActionExecutor } = require('rest/run-action-executor');

	const WORK_REPORT_COUNTER_CODE = 'check_in_work_report';
	const APP_ACTIVE_SYNC_INTERVAL_MS = 15 * 60 * 1000;
	const SIGNAL_SYNC_JITTER_MS = 30 * 1000;
	// The server answers busy while another request writes the counter, and a lost connection takes a while to come
	// back: a failed sync is asked again after these delays in turn, and an answer begins them anew.
	const FAILED_SYNC_RETRY_DELAYS_MS = [10 * 1000, 60 * 1000];

	const SYNC_ACTION = 'stafftrackmobile.v2.CheckIn.WorkReport.syncCounter';
	const USER_COUNTERS_KEY = 'userCounters';
	const SET_USER_COUNTERS_EVENT = 'onSetUserCounters';
	const COUNTERS_COMPONENT = 'communication';

	// The sync runs in the background of the check-in, the label of the work reports tab is put by the shell of the
	// tabs - another JS context. The applicability of the last answer reaches it through the storage of the device.
	const APPLICABILITY_STORAGE_ID = 'check-in';
	const APPLICABILITY_KEY_PREFIX = 'work-report-counter-applicability';

	const APP_ACTIVE_EVENT = 'onAppActive';
	const PULL_EVENT = 'onPullEvent-stafftrackmobile';
	const WORK_REPORT_CHANGED_COMMAND = 'workReportChanged';
	const MORE_MENU_LOADED_EVENT = 'MoreMenu::Loaded';
	// keep v2 event name and tab id: the list of work reports in timemanmobile emits them as hardcoded strings
	const SET_TAB_LABEL_EVENT = 'stafftrack.check-in-v2.tabs:set-tab-label';
	const WORK_REPORTS_TAB_ID = 'work-reports';

	let pendingSync = null;
	let repeatedSync = null;
	let lastSyncStartedAt = 0;
	let failedSyncRetries = 0;
	let failedSyncRetryTimer = null;
	// Moved on by stopListening: whatever a request sent before brings may concern a previous user and is dropped.
	let syncGeneration = 0;

	let startedUserId = null;
	let isListening = false;
	let areReportChangesListened = false;
	let subscriptions = [];
	let signalSyncTimer = null;

	/**
	 * @param {?Record<string, Record<string, number>>} userCounters the user counters of every site, the way
	 *   communication keeps them on the device and posts them in onUpdateUserCounters
	 * @return {number|null} the counter of the current site, null without one
	 */
	function readWorkReportCounter(userCounters)
	{
		const value = userCounters?.[env.siteId]?.[WORK_REPORT_COUNTER_CODE];

		return Number.isFinite(value) ? value : null;
	}

	/**
	 * @return {number|null} the counter communication keeps on the device for the current site, null without one
	 */
	function getDeviceWorkReportCounter()
	{
		try
		{
			return readWorkReportCounter(JSON.parse(Application.sharedStorage().get(USER_COUNTERS_KEY)));
		}
		catch
		{
			return null;
		}
	}

	/**
	 * An answer is about the user of a portal and tells nothing about another one.
	 *
	 * @return {string|null} null while the portal or the user is not known
	 */
	function getApplicabilityKey()
	{
		const domain = typeof currentDomain === 'string' ? currentDomain : '';
		const userId = Number(env.userId) || 0;

		return domain !== '' && userId > 0 ? `${APPLICABILITY_KEY_PREFIX}_${domain}_${userId}` : null;
	}

	/**
	 * @return {boolean|null} whether the last answer of the sync kept on the device for the current user said the
	 *   counter applies to them, null without such an answer
	 */
	function getDeviceWorkReportCounterApplicability()
	{
		try
		{
			const key = getApplicabilityKey();
			const isApplicable = key === null
				? null
				: JSON.parse(Application.sharedStorage(APPLICABILITY_STORAGE_ID).get(key))
			;

			return typeof isApplicable === 'boolean' ? isApplicable : null;
		}
		catch
		{
			return null;
		}
	}

	/**
	 * @param {boolean} isApplicable
	 */
	function keepApplicability(isApplicable)
	{
		try
		{
			const key = getApplicabilityKey();
			if (key !== null)
			{
				Application.sharedStorage(APPLICABILITY_STORAGE_ID).set(key, JSON.stringify(isApplicable));
			}
		}
		catch
		{
			// the label of the work reports tab goes on as if no answer came
		}
	}

	/**
	 * The time of the server goes along as the start of the value: communication keeps a pull of the counter
	 * that came after the sync began instead of this answer. The precise time is the one pulls carry, so a pull sent
	 * earlier within the same second does not outdate the answer; an answer without it gives whole seconds.
	 * The applicability stays on the device for the label of the work reports tab: where the counter does not apply,
	 * the zero it gets is no reason to put the label out. It is kept before the value goes to communication, since the
	 * shell of the tabs reads it once communication reports the value.
	 *
	 * @param {?ActionResponse} response
	 * @return {boolean|null} whether the counter applies to the user, null for an answer without a value
	 */
	function handOverAnswer(response)
	{
		const data = (response?.status === 'success' && response.data) || {};
		const { value, serverTime, serverTimeUnix, isApplicable } = data;
		if (!Number.isInteger(value) || !Number.isInteger(serverTime) || ![true, false].includes(isApplicable))
		{
			return null;
		}

		const start = Number.isFinite(serverTimeUnix) ? serverTimeUnix : serverTime;

		keepApplicability(isApplicable);
		BX.postComponentEvent(
			SET_USER_COUNTERS_EVENT,
			[{ [env.siteId]: { [WORK_REPORT_COUNTER_CODE]: value } }, { start }],
			COUNTERS_COMPONENT,
		);

		return isApplicable;
	}

	function dropFailedSyncRetry()
	{
		clearTimeout(failedSyncRetryTimer);
		failedSyncRetryTimer = null;
	}

	/**
	 * After a failed sync a return from the background asks at once, and the sync is asked again after the next
	 * of the delays while any is left.
	 */
	function retryFailedSync()
	{
		lastSyncStartedAt = 0;
		if (failedSyncRetries >= FAILED_SYNC_RETRY_DELAYS_MS.length)
		{
			return;
		}

		failedSyncRetryTimer = setTimeout(() => {
			failedSyncRetryTimer = null;
			void syncWorkReportCounter();
		}, FAILED_SYNC_RETRY_DELAYS_MS[failedSyncRetries]);
		failedSyncRetries++;
	}

	/**
	 * A request on its way stands for the retry still waiting.
	 *
	 * @return {Promise<boolean|null>}
	 */
	async function requestSync()
	{
		const generation = syncGeneration;
		dropFailedSyncRetry();
		lastSyncStartedAt = Date.now();

		let response = null;
		try
		{
			response = await new RunActionExecutor(SYNC_ACTION).call(false);
		}
		catch
		{
			// the request never reached the server, which fails the sync as any other answer without a value
		}

		if (generation !== syncGeneration)
		{
			return null;
		}

		const isApplicable = handOverAnswer(response);
		if (isApplicable === null)
		{
			retryFailedSync();
		}
		else
		{
			failedSyncRetries = 0;
		}

		return isApplicable;
	}

	function listen(event, handler)
	{
		BX.addCustomEvent(event, handler);
		subscriptions.push({ event, handler });
	}

	function stopListening()
	{
		subscriptions.forEach(({ event, handler }) => BX.removeCustomEvent(event, handler));
		subscriptions = [];
		clearTimeout(signalSyncTimer);
		signalSyncTimer = null;
		dropFailedSyncRetry();
		failedSyncRetries = 0;
		isListening = false;
		areReportChangesListened = false;
		syncGeneration++;
		pendingSync = null;
		repeatedSync = null;
	}

	function syncOnAppActive()
	{
		if (pendingSync === null && Date.now() - lastSyncStartedAt >= APP_ACTIVE_SYNC_INTERVAL_MS)
		{
			void syncWorkReportCounter();
		}
	}

	// The drafts of a department are written by agents on one schedule, so their signals come in a burst.
	function syncOnSignal(command)
	{
		if (command !== WORK_REPORT_CHANGED_COMMAND || signalSyncTimer !== null)
		{
			return;
		}

		signalSyncTimer = setTimeout(() => {
			signalSyncTimer = null;
			void syncWorkReportCounter();
		}, Math.random() * SIGNAL_SYNC_JITTER_MS);
	}

	function syncOnMoreMenuLoaded()
	{
		void syncWorkReportCounter();
	}

	function syncOnTabLabel(payload)
	{
		if (payload?.tabId === WORK_REPORTS_TAB_ID)
		{
			void syncWorkReportCounter();
		}
	}

	/**
	 * @param {boolean|null} isApplicable
	 */
	function followApplicability(isApplicable)
	{
		if (!isListening)
		{
			return;
		}

		if (isApplicable === false)
		{
			stopListening();

			return;
		}

		if (isApplicable === true && !areReportChangesListened)
		{
			areReportChangesListened = true;
			listen(PULL_EVENT, syncOnSignal);
			listen(MORE_MENU_LOADED_EVENT, syncOnMoreMenuLoaded);
			listen(SET_TAB_LABEL_EVENT, syncOnTabLabel);
		}
	}

	/**
	 * Asks the server for the counter and hands its answer to communication. A call made while a request is on
	 * its way sends nothing: one repeat follows that request for all such calls, unless it answered that the
	 * counter does not apply. A sync without an answer is asked again after FAILED_SYNC_RETRY_DELAYS_MS in turn.
	 *
	 * @return {Promise<boolean|null>} whether the counter applies to the user, null without an answer; never rejects
	 */
	function syncWorkReportCounter()
	{
		const generation = syncGeneration;
		if (pendingSync === null)
		{
			pendingSync = requestSync().then((isApplicable) => {
				if (generation === syncGeneration)
				{
					pendingSync = null;
					followApplicability(isApplicable);
				}

				return isApplicable;
			});

			return pendingSync;
		}

		if (repeatedSync === null)
		{
			repeatedSync = pendingSync.then((isApplicable) => {
				if (generation !== syncGeneration)
				{
					return isApplicable;
				}

				repeatedSync = null;

				return isApplicable === false ? false : syncWorkReportCounter();
			});
		}

		return repeatedSync;
	}

	/**
	 * Once per user in a run of the application. The new check-in asks at once and on a return from the
	 * background, and listens for the changes of the report once the counter applies; an answer that it does not
	 * apply ends all of it until the next start. The old check-in has no such counter, so only the one left on
	 * the device is put out. Another user begins anew with nothing of the previous one left: a request of theirs
	 * still on its way is not waited for, and its answer or failure is dropped.
	 *
	 * @param {{ isNewCheckIn: boolean }} options
	 * @return {void}
	 */
	function startWorkReportCounterSync({ isNewCheckIn })
	{
		const userId = Number(env.userId) || 0;
		if (userId === 0 || userId === startedUserId)
		{
			return;
		}

		stopListening();
		startedUserId = userId;

		if (isNewCheckIn)
		{
			isListening = true;
			listen(APP_ACTIVE_EVENT, syncOnAppActive);
			void syncWorkReportCounter();
		}
		else if ((getDeviceWorkReportCounter() ?? 0) > 0)
		{
			void syncWorkReportCounter();
		}
	}

	module.exports = {
		WORK_REPORT_COUNTER_CODE,
		APP_ACTIVE_SYNC_INTERVAL_MS,
		SIGNAL_SYNC_JITTER_MS,
		FAILED_SYNC_RETRY_DELAYS_MS,
		readWorkReportCounter,
		getDeviceWorkReportCounter,
		getDeviceWorkReportCounterApplicability,
		syncWorkReportCounter,
		startWorkReportCounterSync,
	};
});
