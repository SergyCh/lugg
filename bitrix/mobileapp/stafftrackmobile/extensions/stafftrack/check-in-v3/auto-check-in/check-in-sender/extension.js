/**
 * @module stafftrack/check-in-v3/auto-check-in/check-in-sender
 */
jn.define('stafftrack/check-in-v3/auto-check-in/check-in-sender', (require, exports, module) => {
	const {
		SHARED_STORAGE_KEY,
		OUTBOX_KEY,
		MAX_POINT_AGE_SEC,
	} = require('stafftrack/check-in-v3/auto-check-in/const');
	const { OUTBOX_CHANGED_EVENT } = require('stafftrack/check-in-v3/outbox');
	const { GeoEvent } = require('stafftrack/check-in-v3/auto-check-in/geo-state-machine');
	const { THRESHOLDS: RELEASE } = require('stafftrack/check-in-v3/auto-check-in/track-simplifier');
	const { TelemetryStage, TelemetryOutcome } = require('stafftrack/check-in-v3/auto-check-in/telemetry');
	const { NO_RESULT, createCancellationToken, withDeadline } = require('stafftrack/check-in-v3/deadline');
	const store = require('statemanager/redux/store');
	const {
		upsertCheckIns,
		incrementStatByUser,
		selectCheckInEntities,
	} = require('stafftrack/statemanager/redux/slices/check-in');
	const { batchActions } = require('statemanager/redux/batched-actions');
	const { PerfPoint } = require('debug/prism');

	// The capacity is never below the widest day reachable - 1918 points, a shift with the app never
	// closed, the figure the suite of the state machine measures - and keeps half a day more on top: a
	// shorter queue would lose the beginning of the path in silence. About 330 KB on a day that fills it.
	const MAX_OUTBOX = 3000;

	// The server refuses a batch above its own limit, so the queue is drained in chunks that fit
	// it: without this a queue longer than the limit would never flush at all.
	const MAX_BATCH = 100;

	/**
	 * How an answer of the server left the queue on the disk. The two are told apart in the measurement of
	 * the send because they cost different things: the first serializes the whole queue and writes it
	 * through the native bridge inside the apply, the second leaves that to a window of its own. NONE is
	 * neither - the apply threw before the queue was touched at all.
	 */
	const OUTBOX_WRITE_NOW = 'now';
	const OUTBOX_WRITE_DEFERRED = 'deferred';
	const OUTBOX_WRITE_NONE = 'none';

	// A point opens a window instead of leaving at once: a batch endpoint served one point at a time is
	// the same traffic under another name. The cost is the delay before a point reaches the manager
	// watching the track, and half a minute is the order the map already re-requests the route on.
	const OUTBOX_WINDOW_SEC = 30;

	// The width of the write window at one batch; past that length it is scaled by the batches queued,
	// because a write costs the whole queue (about 330 KB at capacity) while a point of a walk is
	// released only every 15 s. Over a shift with no link: 1258 writes and 112 MB against 1917 and 205.
	const PERSIST_WINDOW_MS = 2500;

	// The ceiling of that growth, reached at twelve batches. It bounds the loss when the JS context is
	// killed inside a window - six points, at the MIN_INTERVAL_SEC = 5 s of the simplification - and the
	// pace of the notices, which falls to 30 s here, drawing the unsent tail up to 30 s late.
	const PERSIST_WINDOW_MAX_MS = 30_000;

	// The name the two generations used to share. A client that updates into the name above takes
	// over whatever is left there and empties it, so the queue is neither lost on the update nor
	// handed back to the other generation afterwards.
	const SHARED_OUTBOX_KEY = 'auto_check_in_pending';

	// The send is an external wait like every other one in the subsystem and carries a bound: left
	// unbounded it holds the flush latch for the rest of the JS context life, and a persistent queue
	// that never drains is worse than no queue at all. The bound is wide because it insures against
	// a hang and not against a slow link: a batch of a hundred points legitimately takes tens of seconds,
	// and cut off it is only sent again. A repeat costs no second copy - the server recognises it by the
	// natural key of the point (see withoutEmptyOverwrites).
	const SEND_TIMEOUT_MS = 60_000;

	// Refusals of a whole batch that no repeat can cure - every one is a defect of this client - so the
	// batch is dropped rather than kept. Compared in full, with the prefix, the way the command declares
	// them (\Bitrix\StaffTrack\Public\Command\CheckIn\AddBatch).
	const TERMINAL_BATCH_CODES = new Set([
		'STAFFTRACK_CHECK_IN_MIXED_BATCH',
		'STAFFTRACK_CHECK_IN_NOT_AUTOMATIC',
		'STAFFTRACK_CHECK_IN_BATCH_ONLY_COMMAND',
	]);

	// The batch did not fit the limit of the server, so the same points are not worth sending again as
	// they are. Reachable only when MAX_BATCH and the limit of the server have drifted apart, hence the
	// self-healing treatment: the working limit is halved and the queue is cut finer.
	const ERROR_BATCH_SIZE_EXCEEDED = 'STAFFTRACK_CHECK_IN_BATCH_SIZE_EXCEEDED';

	// The daily ceiling of the server. Refused by it, a point is deleted here like any other refusal, so
	// the only trace it can leave is in the journal.
	const ERROR_DAILY_QUOTA_EXCEEDED = 'STAFFTRACK_CHECK_IN_DAILY_QUOTA_EXCEEDED';

	// Refusals the portal itself can stop making - the key of the encryption is restored by an
	// administrator, which takes hours and not the forty minutes of the series below. They are repeated
	// like any other refusal but never spend the series: given up by it, the points would be lost to a
	// portal that is about to take them, boundaries of a stay included.
	const RECOVERABLE_BATCH_CODES = new Set([
		'STAFFTRACK_CHECK_IN_GEO_ENCRYPTION_UNAVAILABLE',
	]);

	// A refusal of the command and a failure of the link both reach this module as a rejection; the
	// transport writes this code into the answer it assembles for a request that never arrived (see
	// ActionPromiseWrapper of rest/transport), so the code is what tells the two apart.
	const NETWORK_ERROR = 'NETWORK_ERROR';

	// The rest of the closed list - LOCATION_REQUIRED, SAVE_FAILED - is repeated, and so is an answer
	// carrying no code of the list at all: it comes from outside the command - the network layer, an
	// access filter of the kernel, an exception nobody handled.

	// The first pause before a failed send is repeated. Without a repeat the queue waits for an outside
	// event - the link coming back, a start or a resume of the tracking cycle - and a point may lie on
	// the device for the whole day it lives.
	const RETRY_BASE_MS = 30_000;

	// The ceiling the pause grows to. A constant interval turns a long stretch with no link into a
	// background source of load and of battery drain, and the growth is what keeps it from becoming one;
	// the ceiling keeps the queue from waiting out an hour once the link is back.
	const RETRY_MAX_MS = 300_000;

	// The queue drains from the head, so a batch the server refuses without a terminal code holds the
	// whole of it: the boundaries of a stay do not age out, and a portal that refuses every batch - an
	// older stafftrack, one with no location module installed - would hold the queue for good. After
	// this many refusals in a row met by one and the same head the batch is given up. At the pause
	// above it is about forty minutes of a tracker: a restart of the server or a short maintenance is
	// waited out, a portal that will not take these points is not waited out for days.
	const MAX_HEAD_REFUSALS = 10;

	/**
	 * The boundaries a stay is told by. The route is cut into intervals at them, so one of them lost
	 * leaves an interval without a beginning or without an end, while any other point only coarsens the
	 * line. The age filter spares them for the same reason.
	 * @param {{ description: string }} checkIn
	 * @returns {boolean}
	 */
	function isRouteBoundary(checkIn)
	{
		return checkIn?.description === GeoEvent.ENTER || checkIn?.description === GeoEvent.LEAVE;
	}

	function getCheckInKey(checkIn)
	{
		return `${checkIn.latitude}:${checkIn.longitude}:${checkIn.dateCreate}:${checkIn.description}`;
	}

	/**
	 * @param {*} value
	 * @returns {boolean} whether the field of the answer carries nothing at all
	 */
	function isEmptyValue(value)
	{
		return value === '' || value === null || (Array.isArray(value) && value.length === 0);
	}

	/**
	 * A point the server recognised as a repeat comes back with `address` and `files` present and empty,
	 * and the store merges field by field - so merged as it is, the record wipes an address already
	 * resolved. Empty fields are left out wherever the store holds a filled one.
	 * @param {object} checkIn - the record of the answer
	 * @param {?object} stored - the record of the same id already in the store, if there is one
	 * @returns {object}
	 */
	function withoutEmptyOverwrites(checkIn, stored)
	{
		if (!stored)
		{
			return checkIn;
		}

		return Object.fromEntries(
			Object.entries(checkIn).filter(([field, value]) => !isEmptyValue(value) || isEmptyValue(stored[field])),
		);
	}

	/**
	 * A repeat writes no row and moves no count of the day, so a client that counted it would drift from
	 * the server. A portal that predates `isDuplicate` leaves only the older reading - a record already
	 * in the store - which is wrong where the store holds a day count without the records behind it.
	 * @param {object} checkIn - the record of the answer
	 * @param {object} stored - the records of the store, by id, as they were before this upsert
	 * @returns {boolean}
	 */
	function isRecognisedRepeat(checkIn, stored)
	{
		if (checkIn.isDuplicate === undefined)
		{
			return Boolean(stored[checkIn.id]);
		}

		return checkIn.isDuplicate === true;
	}

	/**
	 * The flag above speaks of this answer and not of the row behind it, so it is read where the day is
	 * counted and left out of what goes into the store: merged into an entity of the slice it would
	 * outlive the send that carried it, and the map and the timeline read those entities.
	 * @param {object} checkIn - the record of the answer
	 * @returns {object}
	 */
	function withoutRepeatFlag(checkIn)
	{
		const record = { ...checkIn };
		delete record.isDuplicate;

		return record;
	}

	/**
	 * How a send ended, as one word for the measurement: a category of the outcome and never a body of
	 * the answer.
	 * @param {*} response
	 * @returns {string}
	 */
	function getSendStatus(response)
	{
		if (response === NO_RESULT)
		{
			return 'timed_out';
		}

		if (response?.status === 'success')
		{
			return 'success';
		}

		return response?.errors?.[0]?.code ?? 'refused';
	}

	/**
	 * A rejected send carries either a refusal of the server or a failure that never reached one, and the
	 * two lead to opposite treatments of the batch. A refusal is told by the shape the transport rejects
	 * it in: the status of an error and the errors of the command, the code not being NETWORK_ERROR.
	 * @param {*} rejection - whatever the send was rejected with
	 * @returns {boolean}
	 */
	function isRefusalOfServer(rejection)
	{
		return rejection?.status === 'error'
			&& Array.isArray(rejection?.errors)
			&& rejection.errors[0]?.code !== NETWORK_ERROR;
	}

	/**
	 * @param {{ dateCreate: number, description: string }} checkIn
	 * @returns {boolean} false for a point with no creation time: there is nothing to judge its age by
	 */
	function isOutdated(checkIn)
	{
		if (isRouteBoundary(checkIn))
		{
			// The server takes a boundary with the creation time it was made with, and nothing later in
			// the day can stand in for the one that is gone: a stay whose beginning or end was dropped
			// by age stays an unclosed interval for good, while any other point only coarsens the line.
			return false;
		}

		const dateCreate = Number(checkIn?.dateCreate);

		return Number.isFinite(dateCreate) && (Date.now() / 1000) - dateCreate > MAX_POINT_AGE_SEC;
	}

	/**
	 * Outbox sender of auto check-ins: every outgoing point is persisted
	 * in the sharedStorage queue FIRST (so it survives JS context death),
	 * then the queue goes to the server in batches the server accepts.
	 * A point of movement waits out the accumulation window; the events of a stay drain the queue at
	 * once. A point leaves it only on an answer of the server - a batch saved, or a refusal no repeat
	 * can cure - and every change of the queue is announced to the other JS contexts.
	 * @class CheckInSender
	 */
	class CheckInSender
	{
		constructor(props = {})
		{
			this.outbox = [];
			// The keys of the queued points, beside the queue itself: a scan for a duplicate rebuilt the
			// key of every point it passed, and at the capacity of the queue that is nine thousand strings
			// per fix of a walk. Kept in step with the queue by every path that moves it.
			this.outboxKeys = new Set();
			this.isFlushing = false;
			this.telemetry = props.telemetry ?? null;
			this.flushTimer = null;
			this.retryTimer = null;
			this.persistTimer = null;
			// Which way a write still waiting out its window is behind the queue, and the two are not
			// worth the same. A record SHORT of points holds the only copy of them there is: the JS
			// context dying over it loses a piece of the path, so every boundary and every send commits
			// it. A record holding points the server has already taken is behind by nothing that matters:
			// the copy costs a repeat both sides recognise - the server by the natural key of the point,
			// this client by isRecognisedRepeat - and a drain that wrote the whole queue between every
			// two batches paid a megabyte of JSON on the main thread for that copy.
			this.isRecordShortOfPoints = false;
			// Raised by the owner of the cycle taking the repeat down and dropped by it raising the cycle
			// again: what the repeat not living in the background is hung on. See cancelRetry() for why.
			this.isRetrySuspended = false;
			// null until the first failure, so a reading point moved by a test is read at the moment the
			// pause is actually needed and not at the moment the sender was built
			this.retryDelayMs = null;
			// The working limit rather than the constant: the server refusing a batch for its size means
			// the two limits have drifted apart, and the queue is then cut finer for the rest of the
			// session. It goes back to the constant with the next JS context.
			this.batchLimit = MAX_BATCH;
			// The refusals met in a row by one and the same head of the queue, beside the key that head
			// had. Held in memory alone the way the limit above is: a series earned in a past JS context
			// says nothing about this one, and points would be given up on the strength of it.
			this.headRefusalKey = null;
			this.headRefusalCount = 0;
			// Injected so a suite can drive the window by hand: the set runs on bare Mocha with no fake
			// timers. Wrapped rather than taken by reference - a host that binds its timers to the global
			// object refuses them as methods of anything else.
			this.schedule = props.schedule ?? ((handler, delay) => setTimeout(handler, delay));
			this.cancelSchedule = props.cancelSchedule ?? ((handle) => clearTimeout(handle));
		}

		async loadOutbox()
		{
			let outbox = this.#readOutbox(OUTBOX_KEY);
			const isTakenOver = outbox === null;

			if (isTakenOver)
			{
				outbox = this.#readOutbox(SHARED_OUTBOX_KEY);
			}

			if (!Array.isArray(outbox))
			{
				return;
			}

			this.outbox = outbox;
			this.#reindexOutbox();
			// A record written by a client of a wider capacity outlives the narrowing of it, and enqueue
			// would cut it on the first point of the next walk instead: the loss belongs to the update
			// that narrowed the queue and is dated by it.
			const isCut = this.#enforceCapacity() > 0;

			if (isTakenOver || isCut)
			{
				// Never behind a window, for either reason: on a take-over a JS context dying before the
				// other record is emptied would leave the queue under neither name, and a cut left
				// unwritten hands the same points back - and reports the same loss - on the next start.
				this.#commitOutbox();
			}

			if (isTakenOver)
			{
				this.#clearSharedOutbox();
			}

			this.#dropOutdated();
		}

		/**
		 * Persists the point in the outbox without sending; duplicates
		 * (same coordinates, dateCreate and description) are ignored.
		 * On overflow the queue is thinned and the loss is reported:
		 * points dropped in silence are indistinguishable from
		 * a path that never happened.
		 * @param {{ latitude: number, longitude: number, entityType: string, dateCreate: number, description: string }} checkIn
		 */
		enqueue(checkIn)
		{
			const key = getCheckInKey(checkIn);

			// The index is derived from the queue and the queue is an ordinary field: rebuilt whenever the
			// two disagree in length, so a queue handed over from the outside cannot leave the check blind.
			if (this.outboxKeys.size !== this.outbox.length)
			{
				this.#reindexOutbox();
			}

			if (this.outboxKeys.has(key))
			{
				return;
			}

			this.outbox.push(checkIn);
			this.outboxKeys.add(key);
			this.#enforceCapacity();
			this.isRecordShortOfPoints = true;
			this.#persistOutbox();
		}

		/**
		 * Queues the point and opens the accumulation window, so what leaves is a batch and not a request
		 * per point. A queue already filling a whole batch leaves at once; neither happens while a repeat
		 * of a failed send is waiting - the queue is then paced by that pause alone.
		 * @param {{ latitude: number, longitude: number, entityType: string, dateCreate: number, description: string }} checkIn
		 */
		send(checkIn)
		{
			this.enqueue(checkIn);

			// A repeat already waiting says the link is down and an attempt is booked, so a point of the
			// stream asks for no send of its own: left to do so, the walk would set the rate of the
			// attempts and the pause meant to space them out would govern nothing.
			if (this.retryTimer !== null)
			{
				return;
			}

			if (this.outbox.length >= this.batchLimit)
			{
				void this.flush();

				return;
			}

			this.#scheduleFlush();
		}

		/**
		 * The same point with no window in front of it, for the events a stay is told by: they are the
		 * boundaries the route is cut into intervals at, and behind a window one would arrive after the
		 * movement points of the next interval. Everything accumulated goes out with it.
		 * @param {{ latitude: number, longitude: number, entityType: string, dateCreate: number,
		 *   description: string }} checkIn
		 */
		sendNow(checkIn)
		{
			this.enqueue(checkIn);
			void this.flush();
		}

		/**
		 * Sends the head of the outbox as one batch; on success removes the sent points
		 * from the queue and batch-upserts the saved check-ins into the store, then keeps
		 * draining while anything is left. On a failure worth repeating the points stay
		 * queued and the next attempt is planned here, with no outside trigger waited for.
		 *
		 * @param {{ isContinuationOfDrain?: boolean }} [options] a drain going on to the rest of the queue
		 *     names itself: every other call may be the last thing this JS context does, and commits the
		 *     write that is waiting whichever way it is behind
		 */
		async flush({ isContinuationOfDrain = false } = {})
		{
			// Any flush supersedes the timers that would have asked for one - this is the attempt they
			// promised. The pause itself is not touched: it measures how long the link has been down.
			// Neither is the hold - only the owner of the cycle knows whether one is up. See cancelRetry().
			this.#cancelScheduledFlush();
			this.#cancelRetryTimer();

			// Above the early returns on purpose: a drain turned away by the latch or by an empty queue is
			// still a stop of the tracking cycle or an app going into the background, either of which may
			// be the last thing that happens in this JS context. The continuation of a drain is the one
			// call that is none of those - it is the same drain going on to the next batch, and a record
			// behind by nothing but points the server has taken may go on waiting out its window there.
			this.#commitPendingPersist({ isBoundary: !isContinuationOfDrain });

			if (this.isFlushing || this.outbox.length === 0)
			{
				return;
			}

			// Checked here and not on the load alone: the JS context of the tracker outlives the day
			// whose points it queued, so a queue that spent an offline night on the device is pruned
			// by the send that finally reaches the network and not by a restart that may never come.
			this.#dropOutdated();

			if (this.outbox.length === 0)
			{
				return;
			}

			this.isFlushing = true;
			const batch = this.outbox.slice(0, this.batchLimit);
			let acceptedData = null;
			let isSent = false;
			const point = new PerfPoint('StaffTrack CheckIn Batch Send', `${batch.length} points`).start();

			try
			{
				try
				{
					point.startPoint('Send');
					const response = await withDeadline(
						BX.ajax.runAction('stafftrackmobile.v2.CheckIn.batchAdd', {
							data: { checkIns: batch },
						}),
						this.getSendTimeout(),
						createCancellationToken(),
					);
					point.endPoint('Send', { itemsCount: batch.length, status: getSendStatus(response) });

					// A refusal of the whole batch is rejected by the transport rather than resolved, so it
					// is read in the catch below. Here the queue is cleared strictly on a success status -
					// otherwise the points would be dropped unsaved.
					if (response === NO_RESULT)
					{
						this.#scheduleRetry();
						this.telemetry?.record(TelemetryStage.SEND, TelemetryOutcome.TIMED_OUT, { count: batch.length });
					}
					else if (response?.status === 'success')
					{
						isSent = true;
						acceptedData = response?.data ?? null;
					}
					else
					{
						// An answer that resolved carrying no success status of its own: out of reach while
						// the transport rejects those, and read by the same closed list of codes should one
						// arrive.
						this.#acceptRefusal(response?.errors?.[0]?.code, batch);
					}
				}
				catch (error)
				{
					// The answer of a refused batch arrives here, so the closed list of codes decides what
					// becomes of the batch: without this reading every refusal counted as a failure of the
					// link, and one no repeat can cure was sent again for as long as its points lived.
					if (isRefusalOfServer(error))
					{
						point.endPoint('Send', { itemsCount: batch.length, status: getSendStatus(error) });
						this.#acceptRefusal(error.errors?.[0]?.code, batch);
					}
					else
					{
						point.endPoint('Send', { itemsCount: batch.length, status: 'failed' });
						// points stay in the outbox
						this.#scheduleRetry();
						this.telemetry?.record(TelemetryStage.SEND, TelemetryOutcome.FAILED, { count: batch.length });
					}
				}

				if (isSent)
				{
					// Called here and not below the guard of the measurement: inside the point, outside the
					// guard of the send. Both halves matter, and the method says why.
					this.#applyAnswer(acceptedData, batch, point);
				}
			}
			finally
			{
				this.isFlushing = false;
				point.end();
			}

			if (isSent && this.outbox.length > 0)
			{
				// the rest of the queue and the points enqueued while the batch was in flight
				void this.flush({ isContinuationOfDrain: true });
			}
		}

		/**
		 * Applying an accepted answer, as a measured stretch of the send it belongs to. It is the heavier
		 * half of a successful send: the queue is serialized whole - up to a megabyte on a day with no link
		 * - and written to the shared storage synchronously, on the main thread. Left out of the point, a
		 * success read as CHEAPER than a refusal, whose own write of the queue stayed under it - the
		 * measurement was not merely short, it had the two the wrong way round.
		 *
		 * Called from outside the guard that reads a rejection of the send by the closed list of codes: what
		 * throws in here is the store or its reducers, and read as an answer of a server it planned a
		 * repeat of a batch the server had already saved.
		 *
		 * @param {?{ checkIns: ?Array, rejected: ?Array }} data
		 * @param {Array} batch - the points as they were sent
		 * @param {object} point - the measurement of this send, already started
		 */
		#applyAnswer(data, batch, point)
		{
			point.startPoint('Apply');
			let isApplied = false;
			let outboxWrite = OUTBOX_WRITE_NONE;

			try
			{
				outboxWrite = this.#acceptResponse(data, batch);
				isApplied = true;
			}
			catch (error)
			{
				// Written down here because nothing else in this runtime would: the platform delivers no
				// unhandledrejection to JS - a listener for it never fires - and every caller of the drain
				// forgets the promise, so a defect left to the throw alone is a defect nobody ever sees.
				this.telemetry?.record(TelemetryStage.ANSWER_BROKEN, TelemetryOutcome.FAILED, {
					count: batch.length,
				});

				// Rethrown rather than swallowed: the answer is half read, and the drain of the caller would
				// take the same points again - the batch is still in the queue when what threw is the
				// reading of the answer.
				throw error;
			}
			finally
			{
				// In a finally of its own: the stretch is closed on the throw as well, and closed once. An
				// outcome of its own beside it, because an aborted apply is a short one and averaged in with
				// the whole ones it would quietly pull the reading down.
				//
				// The write of the queue is named for the same reason and it is the heavier half of the
				// two: the whole queue is serialized and handed to the native side inside this stretch when
				// the queue is short, and waits out its window when it is long. A drain of thirty batches
				// is one stretch of the first kind and twenty-nine of the second, so a reading that did not
				// tell them apart would follow the length of the drains of the users rather than the code.
				point.endPoint('Apply', {
					itemsCount: batch.length,
					status: isApplied ? 'ok' : 'failed',
					outboxWrite,
				});
			}
		}

		/**
		 * The answer of an accepted batch. The whole batch leaves the queue: the points the server
		 * refused one by one were part of it, they are refused for good, and a repeat of them would be
		 * answered the same way - so they leave together with the accepted ones.
		 * @param {?{ checkIns: ?Array, rejected: ?Array }} data
		 * @param {Array} batch - the points as they were sent
		 * @return {string} which write of the queue this answer made, OUTBOX_WRITE_*
		 */
		#acceptResponse(data, batch)
		{
			// The field is in every successful answer, an empty list included, so its absence is an
			// answer of an older server and not a failure of the parsing.
			const rejected = Array.isArray(data?.rejected) ? data.rejected : [];

			// The store as it was before this answer landed in it: a point the server recognised as a
			// repeat is told from one it saved for the first time against it, and the upsert below would
			// answer that question differently. The count of the day is moved by this one reading.
			const stored = selectCheckInEntities(store.getState()) ?? {};

			// Built before the points it describes leave the queue: the records of the store are read
			// here, and a defect of that reading must not cost points the server has already saved.
			const storeActions = this.#buildStoreActions(data?.checkIns, batch, rejected, stored);
			const outboxWrite = this.#removeFromOutbox(batch, { isTakenByServer: true });
			this.#dispatchStoreActions(storeActions);

			if (rejected.length > 0)
			{
				// Told apart from the loss in the queue by the stage: these points did reach the server,
				// and it is the server that refused them - by their time, by the daily quota or by their
				// own validity. All three are ordinary outcomes rather than failures.
				this.telemetry?.record(TelemetryStage.REJECTED, TelemetryOutcome.DROPPED, { count: rejected.length });
			}

			// The ceiling of the day apart from the rest: the points it takes are gone for good, and under
			// the stage above they read as a refusal by time or by validity.
			const byQuota = rejected.filter((point) => point?.code === ERROR_DAILY_QUOTA_EXCEEDED).length;
			if (byQuota > 0)
			{
				this.telemetry?.record(TelemetryStage.QUOTA_EXCEEDED, TelemetryOutcome.DROPPED, { count: byQuota });
			}

			this.resetRetry();
			this.#resetHeadRefusals();
			this.telemetry?.record(TelemetryStage.SEND, TelemetryOutcome.OK, { count: batch.length });

			return outboxWrite;
		}

		/**
		 * A refusal of the whole batch, read off the closed list of codes the command answers with.
		 * @param {?string} code - the code of the first error, absent for an answer from outside the command
		 * @param {Array} batch - the points as they were sent
		 */
		#acceptRefusal(code, batch)
		{
			if (TERMINAL_BATCH_CODES.has(code))
			{
				this.#removeFromOutbox(batch);
				this.resetRetry();
				this.#resetHeadRefusals();
				// The same stage as a refusal of single points, a different outcome: the whole batch is
				// dropped and nothing is repeated. Which code it was the journal does not carry.
				this.telemetry?.record(TelemetryStage.REJECTED, TelemetryOutcome.FAILED, { count: batch.length });

				// The rest of the queue is not chased with the same defect in the same turn: no repeat is
				// planned either, so what is left leaves with the next trigger of a send.
				return;
			}

			if (code === ERROR_BATCH_SIZE_EXCEEDED)
			{
				this.batchLimit = Math.max(1, Math.floor(this.batchLimit / 2));
			}

			// Counted on the refusals of the server alone: a send the link never carried is answered a
			// step above, and a long offline would otherwise spend the series and give up points the
			// server never saw.
			if (!RECOVERABLE_BATCH_CODES.has(code) && this.#countHeadRefusal(batch[0]) >= MAX_HEAD_REFUSALS)
			{
				this.#giveUpOnBatch(batch);

				return;
			}

			this.#scheduleRetry();
			this.telemetry?.record(TelemetryStage.SEND, TelemetryOutcome.FAILED, { count: batch.length });
		}

		/**
		 * Counts one more refusal against the head of the queue. The series belongs to the head and not
		 * to the sender: coarsening may take a point out of the middle of the first batch, and the head
		 * changing means the batch refused next is made of other points than the one the series counted.
		 * @param {?object} head - the first point of the batch that was refused
		 * @returns {number} the length of the series this refusal closes
		 */
		#countHeadRefusal(head)
		{
			const key = head ? getCheckInKey(head) : null;

			if (key !== this.headRefusalKey)
			{
				this.headRefusalKey = key;
				this.headRefusalCount = 0;
			}

			this.headRefusalCount += 1;

			return this.headRefusalCount;
		}

		#resetHeadRefusals()
		{
			this.headRefusalKey = null;
			this.headRefusalCount = 0;
		}

		/**
		 * The way out of a queue the server will not take. The batch leaves unsaved - the points are lost
		 * - and the queue moves on to a head the portal may still accept. No repeat is planned: what is
		 * left goes out with the next trigger of a send, the way it does after a terminal refusal.
		 * @param {Array} batch - the points as they were sent
		 */
		#giveUpOnBatch(batch)
		{
			this.#removeFromOutbox(batch);
			this.resetRetry();
			this.#resetHeadRefusals();
			this.telemetry?.record(TelemetryStage.BATCH_GIVEN_UP, TelemetryOutcome.DROPPED, { count: batch.length });
		}

		/**
		 * The bound the send is measured against; a single reading point, so a refinement
		 * of the built-in default lands in one place.
		 * @returns {number} milliseconds
		 */
		getSendTimeout()
		{
			return SEND_TIMEOUT_MS;
		}

		/**
		 * The first pause before a failed send is repeated; a single reading point, the way the bound on
		 * the send has one.
		 * @returns {number} milliseconds
		 */
		getRetryBase()
		{
			return RETRY_BASE_MS;
		}

		/**
		 * The ceiling the pause grows to.
		 * @returns {number} milliseconds
		 */
		getRetryMax()
		{
			return RETRY_MAX_MS;
		}

		/**
		 * Drops the pause back to the first one and takes down the repeat that was waiting. Called on a
		 * send the server accepted and by the owner of the cycle on the link coming back - both say the
		 * reason for the growth is gone. The hold is left alone: it answers a different question.
		 */
		resetRetry()
		{
			this.#cancelRetryTimer();
			this.retryDelayMs = null;
		}

		/**
		 * Takes down the repeat that was waiting, holds the next one back and leaves the pause where it
		 * is. Called by the owner of the cycle when the cycle goes down: the tracking does not live in
		 * the background, so neither does the repeat. The hold is lifted by resumeRetry() and nothing else.
		 */
		cancelRetry()
		{
			this.isRetrySuspended = true;
			this.#cancelRetryTimer();

			// The cycle is going down, so a write still waiting out its window has nobody left to wait for.
			// The stop that comes through stopTracking has already committed it by way of the drain; the
			// one that comes from a cycle abandoned before it rose has not.
			this.#commitPendingPersist();
		}

		/**
		 * Lets the repeats be planned again. Called by the owner of the cycle where the cycle is actually
		 * raised: a drain says nothing about that - the link coming back and the point that closes the day
		 * both ask for one with no cycle behind them.
		 */
		resumeRetry()
		{
			this.isRetrySuspended = false;
		}

		#cancelRetryTimer()
		{
			if (this.retryTimer === null)
			{
				return;
			}

			this.cancelSchedule(this.retryTimer);
			this.retryTimer = null;
		}

		/**
		 * The repeat of a failed send, on a pause that doubles with every failure up to the ceiling. It
		 * competes with nothing: the window of accumulation and the triggers of the owner lead into the
		 * same flush, and the latch of the flush is what keeps two sends from overlapping.
		 */
		#scheduleRetry()
		{
			if (this.retryTimer !== null || this.isRetrySuspended)
			{
				return;
			}

			const delay = this.retryDelayMs ?? this.getRetryBase();
			this.retryDelayMs = Math.min(delay * 2, this.getRetryMax());
			this.telemetry?.record(TelemetryStage.RETRY, TelemetryOutcome.OK, { count: delay });

			this.retryTimer = this.schedule(() => {
				this.retryTimer = null;
				void this.flush();
			}, delay);
		}

		/**
		 * The width of the accumulation window; a single reading point, the way the bound on the send
		 * has one.
		 * @returns {number} milliseconds
		 */
		getOutboxWindow()
		{
			return OUTBOX_WINDOW_SEC * 1000;
		}

		/**
		 * The window is opened by the first point that finds none open and is not restarted by the ones
		 * that join it: on the move a fix arrives every ten metres, and a window restarted by each of
		 * them would put the send off for the whole of the walk.
		 */
		#scheduleFlush()
		{
			if (this.flushTimer !== null)
			{
				return;
			}

			this.flushTimer = this.schedule(() => {
				this.flushTimer = null;
				void this.flush();
			}, this.getOutboxWindow());
		}

		#cancelScheduledFlush()
		{
			if (this.flushTimer === null)
			{
				return;
			}

			this.cancelSchedule(this.flushTimer);
			this.flushTimer = null;
		}

		/**
		 * The same loss as an overflow and reported the same way: the points never left the device,
		 * and dropped in silence they are indistinguishable from a path never walked. The pruned
		 * queue is persisted at once, so the next load does not report a loss that already happened.
		 */
		#dropOutdated()
		{
			const kept = this.outbox.filter((checkIn) => !isOutdated(checkIn));

			if (kept.length === this.outbox.length)
			{
				return;
			}

			const dropped = this.outbox.length - kept.length;
			this.outbox = kept;
			this.#reindexOutbox();
			this.telemetry?.record(TelemetryStage.QUEUE, TelemetryOutcome.DROPPED, { count: dropped });
			// Committed rather than deferred: the drop happens on a load and in front of a send, and both
			// of them are the moments the record in the storage is the only copy of the queue there is.
			this.#commitOutbox();
		}

		/**
		 * Brings the queue down to the capacity, wherever it came over it: a point queued past the cap
		 * or a record of a client that held more of them. The loss happens before any send, and told
		 * apart in the journal it stays readable as "never left the device" and not as "refused".
		 * @returns {number} the points given up
		 */
		#enforceCapacity()
		{
			if (this.outbox.length <= MAX_OUTBOX)
			{
				return 0;
			}

			const dropped = this.outbox.length - MAX_OUTBOX;
			this.#thin(dropped);
			this.telemetry?.record(TelemetryStage.QUEUE, TelemetryOutcome.DROPPED, { count: dropped });

			return dropped;
		}

		/**
		 * Thins the queue instead of cutting its head off. The day is coarsened where the coarsening
		 * costs the drawn line least, wherever in the day that place is, and the order of the queue is
		 * never touched. Taken from the head instead, a queue filled by an offline shift gives up the
		 * path that was actually walked and keeps what came after it - which under a receiver that
		 * understates its error is the noise of standing still.
		 * @param {number} count
		 */
		#thin(count)
		{
			for (let thinned = 0; thinned < count && this.outbox.length > 0; thinned++)
			{
				const [given] = this.outbox.splice(this.#pickThinnable(), 1);
				this.outboxKeys.delete(getCheckInKey(given));
			}
		}

		/**
		 * The point the queue can give up at the smallest cost: the one standing closest to the line
		 * between its own neighbours, among those whose removal leaves no gap wider than the ceiling
		 * the release keeps anyway - so a thinned day cannot draw a break the emitted one had not. The
		 * ends of the queue are no candidates at all, and neither are the boundaries of a stay; a queue
		 * of nothing but those gives up its head, the way an overflow always did - the cap has to hold
		 * either way.
		 * @returns {number} the index of the point to give up
		 */
		#pickThinnable()
		{
			// A ranking and not a metre: the offsets below are only ever compared with each other, so
			// the frame is the bare plane of the degrees, with the east-west one shortened by the
			// latitude. The metre of the module ranks them the same way, and it would be asked for once
			// per point of the queue on every point that overflows it - which is where its cost is.
			const eastWest = Math.cos((this.outbox[0].latitude * Math.PI) / 180);
			let flattest = -1;
			let flattestOffset = Infinity;
			let closest = -1;
			let closestGap = Infinity;

			for (let index = 1; index < this.outbox.length - 1; index++)
			{
				const checkIn = this.outbox[index];

				if (isRouteBoundary(checkIn))
				{
					continue;
				}

				const previous = this.outbox[index - 1];
				const next = this.outbox[index + 1];
				const gap = next.dateCreate - previous.dateCreate;

				if (gap < closestGap)
				{
					closestGap = gap;
					closest = index;
				}

				if (gap > RELEASE.TIME_CEILING_SEC)
				{
					continue;
				}

				const chordX = (next.longitude - previous.longitude) * eastWest;
				const chordY = next.latitude - previous.latitude;
				const armX = (checkIn.longitude - previous.longitude) * eastWest;
				const armY = checkIn.latitude - previous.latitude;
				const chord = (chordX * chordX) + (chordY * chordY);
				const cross = (chordX * armY) - (chordY * armX);
				// squared and left so: the comparison of two of them is the comparison of the offsets
				const offset = chord === 0 ? (armX * armX) + (armY * armY) : (cross * cross) / chord;

				if (offset < flattestOffset)
				{
					flattestOffset = offset;
					flattest = index;
				}
			}

			if (flattest !== -1)
			{
				return flattest;
			}

			// every candidate would leave a gap above the ceiling, so the narrowest of them is the one
			return closest === -1 ? 0 : closest;
		}

		// The index of the keys, rebuilt from the queue. Called wherever the queue is replaced whole,
		// where keeping the two in step point by point would cost the same pass anyway.
		#reindexOutbox()
		{
			this.outboxKeys = new Set(this.outbox.map((checkIn) => getCheckInKey(checkIn)));
		}

		/**
		 * @param {string} key
		 * @returns {?Array} null when the record is absent or cannot be read
		 */
		#readOutbox(key)
		{
			try
			{
				// the native storage is read synchronously and can fail on its own, so the read is
				// under the same guard as the parsing of what it returns
				const result = Application.sharedStorage(SHARED_STORAGE_KEY).get(key);

				return result ? JSON.parse(result) : null;
			}
			catch (error)
			{
				// unreadable or corrupted storage content is ignored, the outbox stays empty
				return null;
			}
		}

		#clearSharedOutbox()
		{
			try
			{
				Application.sharedStorage(SHARED_STORAGE_KEY).set(SHARED_OUTBOX_KEY, '');
			}
			catch (error)
			{
				// the take-over above already holds the only copy that matters; a record left under
				// the shared name costs a duplicate of its points at worst
			}
		}

		/**
		 * The batch always leaves from the head of the queue (flush), so the ordinary removal is a shift
		 * of that head and not a pass over the whole queue per batch. A head that moved underneath the
		 * send - a point given up on overflow, a prune by age - falls back to that pass.
		 * @param {Array} batch - the points as they were sent, in the order they were taken
		 * @param {{ isTakenByServer?: boolean }} [options] true only where the batch left because the
		 *     server stored it: the copy left in the record then costs a repeat and never a lost point,
		 *     which is what lets the write of a long queue wait out its window
		 * @return {string} which of the two writes of the queue this call made, OUTBOX_WRITE_*. Read by
		 *     the measurement of the send: the two cost different things, and a stretch that averaged
		 *     them together would move with the length of the drains of the users rather than the code.
		 */
		#removeFromOutbox(batch, { isTakenByServer = false } = {})
		{
			const sentKeys = batch.map((checkIn) => getCheckInKey(checkIn));
			const isHeadIntact = batch.length <= this.outbox.length
				&& sentKeys.every((key, index) => getCheckInKey(this.outbox[index]) === key);

			if (isHeadIntact)
			{
				this.outbox = this.outbox.slice(batch.length);
				sentKeys.forEach((key) => this.outboxKeys.delete(key));
			}
			else
			{
				const removed = new Set(sentKeys);
				this.outbox = this.outbox.filter((queued) => !removed.has(getCheckInKey(queued)));
				this.#reindexOutbox();
			}

			// The map is told at once whatever the write does: a batch confirmed is a batch to redraw, and
			// holding the notice back would draw the points of every chunk of a long drain as unsent for
			// the whole of it.
			//
			// The write itself waits out its window while the queue is longer than a batch - the same bar
			// #persistOutbox branches by. What stays in the record then is points the server has already
			// stored, so the JS context dying over it costs a repeat both sides recognise and never a lost
			// point; written on the spot instead, a drain of thirty batches serialized the whole queue
			// thirty times, up to a megabyte each, synchronously on the main thread. A batch that left the
			// queue unsaved - a terminal refusal, the valve of the queue - takes no such option and is
			// written at once: those points the server never had.
			if (isTakenByServer && this.outbox.length > MAX_BATCH)
			{
				this.#schedulePersist();
				this.#notifyOutboxChanged();

				return OUTBOX_WRITE_DEFERRED;
			}

			this.#commitOutbox();

			return OUTBOX_WRITE_NOW;
		}

		/**
		 * @param {?Array} checkIns - the records of the answer, one per accepted point of the request
		 * @param {Array} batch - the points as they were sent
		 * @param {Array} rejected - the points the server refused, in the shape of the request
		 * @param {object} stored - the records of the store, by id, as they were before this upsert: what
		 *     the empty fields of a repeat may overwrite is decided against the store as it was, and so is
		 *     the repeat itself where the answer of an older portal leaves nothing else to decide it by
		 */
		#buildStoreActions(checkIns, batch, rejected, stored)
		{
			if (!Array.isArray(checkIns) || checkIns.length === 0)
			{
				return null;
			}

			const records = this.#buildStoreRecords(checkIns, batch, rejected, stored);
			const actions = [upsertCheckIns(records)];

			// The record of the store beside the record of the answer, by the position they share: the
			// flag of a repeat is the answer speaking of this send, and the store never holds it.
			records.forEach((record, index) => {
				const date = String(record.dateCreate || '').slice(0, 10);

				if (!date
					|| Number(record.userId) !== Number(env.userId)
					|| isRecognisedRepeat(checkIns[index], stored))
				{
					return;
				}

				actions.push(incrementStatByUser({ userId: record.userId, date }));
			});

			return actions;
		}

		#dispatchStoreActions(actions)
		{
			if (actions === null)
			{
				return;
			}

			store.dispatch(batchActions(actions));
		}

		/**
		 * The time is carried over from the request rather than read off the answer, where `dateCreate` is
		 * a string shifted by the time zone of the point. The match is by order - one record per accepted
		 * point - and should the two disagree in length the field is left out rather than guessed.
		 * @param {Array} checkIns
		 * @param {Array} batch
		 * @param {Array} rejected
		 * @param {object} stored - the records of the store, by id, as they were before this upsert
		 * @returns {Array}
		 */
		#buildStoreRecords(checkIns, batch, rejected, stored)
		{
			// By the key and not by the position: every field of it is sent as a number or as a string of
			// a fixed list, so the point comes back in the very shape it left in.
			const rejectedKeys = new Set(rejected.map((point) => getCheckInKey(point)));
			const accepted = batch.filter((queued) => !rejectedKeys.has(getCheckInKey(queued)));
			const isAligned = accepted.length === checkIns.length;

			return checkIns.map((checkIn, index) => {
				const record = withoutEmptyOverwrites(withoutRepeatFlag(checkIn), stored[checkIn.id]);

				return isAligned ? { ...record, dateCreateSec: accepted[index].dateCreate } : record;
			});
		}

		/**
		 * The width of the window the writes of a long queue are collapsed into, scaled by the batches
		 * the queue has grown to: a write costs the whole of the queue. Counted by the working limit and
		 * not by MAX_BATCH: halved by a refusal of the server, the very same queue is twice the batches,
		 * and a window that kept reading the constant would stay half as wide as it was meant to be in
		 * exactly the case the halving exists for.
		 * @returns {number} milliseconds
		 */
		getPersistWindow()
		{
			const batchesQueued = Math.max(1, this.outbox.length / this.batchLimit);

			return Math.min(PERSIST_WINDOW_MS * batchesQueued, PERSIST_WINDOW_MAX_MS);
		}

		/**
		 * Every path that moves the queue ends in exactly one call of this method. A queue that still
		 * fits one batch is written on the spot - the point is on the device before the request for it
		 * is made; past that length the writes are collapsed into the one the window ends with.
		 */
		#persistOutbox()
		{
			if (this.outbox.length > MAX_BATCH)
			{
				this.#schedulePersist();

				return;
			}

			this.#commitOutbox();
		}

		#schedulePersist()
		{
			if (this.persistTimer !== null)
			{
				return;
			}

			this.persistTimer = this.schedule(() => {
				this.persistTimer = null;
				this.#commitOutbox();
			}, this.getPersistWindow());
		}

		#cancelScheduledPersist()
		{
			if (this.persistTimer === null)
			{
				return;
			}

			this.cancelSchedule(this.persistTimer);
			this.persistTimer = null;
		}

		/**
		 * The write a window is still waiting on, made now. Called on the boundaries that may be the last
		 * thing this JS context does; where nothing is waiting it writes nothing, so a boundary crossed
		 * over a queue that never moved announces no change of it either.
		 *
		 * @param {{ isBoundary?: boolean }} [options] false only where the caller knows the context goes
		 *     on - the continuation of a drain - and a record short of no points may keep waiting
		 */
		#commitPendingPersist({ isBoundary = true } = {})
		{
			if (this.persistTimer === null)
			{
				return;
			}

			if (!isBoundary && !this.isRecordShortOfPoints)
			{
				return;
			}

			this.#commitOutbox();
		}

		/**
		 * The queue is committed here and nowhere else, and this is therefore where the change of it is
		 * announced: the notice and the record it speaks of always leave together.
		 */
		#commitOutbox()
		{
			this.#cancelScheduledPersist();
			this.isRecordShortOfPoints = false;

			// Outside the guard on purpose: a queue that cannot be serialized at all is a defect of
			// this code, not a failure of the device.
			const serialized = JSON.stringify(this.outbox);

			try
			{
				Application.sharedStorage(SHARED_STORAGE_KEY).set(OUTBOX_KEY, serialized);
			}
			catch (error)
			{
				// The queue in memory is what the send works from, and the next write that succeeds
				// persists it whole. An exception raised here travels into the closure of the work day
				// instead - the send of the leave point is the first thing that handler does - and takes
				// with it the state reset and the stop of the cycle that follow it there.
			}

			this.#notifyOutboxChanged();
		}

		/**
		 * Tells the other JS contexts the queue moved. The payload carries the size alone: the platform
		 * forbids a whole queue in a component event, and the size is all the map needs to tell a queue
		 * that grew from one that lost points. The pace is the pace of the writes.
		 */
		#notifyOutboxChanged()
		{
			try
			{
				BX.postComponentEvent(OUTBOX_CHANGED_EVENT, [{ size: this.outbox.length }]);
			}
			catch
			{
				// The queue is already moved and already written, and the notice says a change happened
				// and never what it was - so the next one announces this state anyway.
			}
		}
	}

	module.exports = { CheckInSender, MAX_OUTBOX, MAX_BATCH, MAX_HEAD_REFUSALS };
});
