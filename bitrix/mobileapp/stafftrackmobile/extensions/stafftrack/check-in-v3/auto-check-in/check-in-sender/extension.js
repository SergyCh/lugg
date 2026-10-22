/**
 * @module stafftrack/check-in-v3/auto-check-in/check-in-sender
 */
jn.define('stafftrack/check-in-v3/auto-check-in/check-in-sender', (require, exports, module) => {
	const { SHARED_STORAGE_KEY } = require('stafftrack/check-in-v3/auto-check-in/const');
	const { GeoEvent } = require('stafftrack/check-in-v3/auto-check-in/geo-state-machine');
	const { TelemetryStage, TelemetryOutcome } = require('stafftrack/check-in-v3/auto-check-in/telemetry');
	const { NO_RESULT, createCancellationToken, withDeadline } = require('stafftrack/check-in-v3/deadline');
	const store = require('statemanager/redux/store');
	const { upsertCheckIns, incrementStatByUser } = require('stafftrack/statemanager/redux/slices/check-in');
	const { batchActions } = require('statemanager/redux/batched-actions');

	// Offline for longer than the queue window is routine for a field employee - a basement, a lift,
	// the metro, a client building - and what gets dropped is the beginning of the path. The window
	// is sized by the point rate: once a minute while moving, up to four a minute on a turn-heavy
	// transport leg, so 200 points cover about three hours of the nominal rate.
	const MAX_OUTBOX = 200;

	// The server refuses a batch above its own limit, so the queue is drained in chunks that fit
	// it: without this a queue longer than the limit would never flush at all.
	const MAX_BATCH = 100;

	// A queue that does not drain keeps the route on the device for as long as the app lives, and a
	// point that old is of no use to the route being drawn now. The age is measured by the creation
	// time of the point and against a rolling window rather than against the calendar day: a point
	// made at 23:59 is worth exactly as much a minute later as it was a minute earlier.
	const MAX_POINT_AGE_SEC = 86_400;

	// The queue is named after its own generation. The previous one reads the same container and
	// holds three points against two hundred, so a rollout switched back off - the standard way back -
	// would hand it this queue and return at most three of the points to it on the first failure.
	const OUTBOX_KEY = 'auto_check_in_pending_v3';

	// The name the two generations used to share. A client that updates into the name above takes
	// over whatever is left there and empties it, so the queue is neither lost on the update nor
	// handed back to the other generation afterwards.
	const SHARED_OUTBOX_KEY = 'auto_check_in_pending';

	// The send is an external wait like every other one in the subsystem and carries a bound: left
	// unbounded it holds the flush latch for the rest of the JS context life, and a persistent queue
	// that never drains is worse than no queue at all. The bound is wide because it insures against
	// a hang and not against a slow link: the server accepts a batch without idempotency, so a slow
	// but already accepted answer cut off as a failure comes back as a second copy of the same
	// points in the route.
	const SEND_TIMEOUT_MS = 60_000;

	function getCheckInKey(checkIn)
	{
		return `${checkIn.latitude}:${checkIn.longitude}:${checkIn.dateCreate}:${checkIn.description}`;
	}

	/**
	 * @param {{ dateCreate: number, description: string }} checkIn
	 * @returns {boolean} false for a point with no creation time: there is nothing to judge its age by
	 */
	function isOutdated(checkIn)
	{
		if (checkIn?.description === GeoEvent.LEAVE)
		{
			// The point that closes the route is the one the route is finished by, and the server takes
			// it with the creation time it was made with. Dropped by age, a day of no network leaves the
			// route without an end for good, while any other point only shortens its beginning.
			return false;
		}

		const dateCreate = Number(checkIn?.dateCreate);

		return Number.isFinite(dateCreate) && (Date.now() / 1000) - dateCreate > MAX_POINT_AGE_SEC;
	}

	/**
	 * Outbox sender of auto check-ins: every outgoing point is persisted
	 * in the sharedStorage queue FIRST (so it survives JS context death),
	 * then the queue goes to the server in batches the server accepts.
	 * Points are removed from the queue strictly on a success response.
	 * @class CheckInSender
	 */
	class CheckInSender
	{
		constructor(props = {})
		{
			this.outbox = [];
			this.isFlushing = false;
			this.telemetry = props.telemetry ?? null;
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

			if (isTakenOver)
			{
				this.#persistOutbox();
				this.#clearSharedOutbox();
			}

			this.#dropOutdated();
		}

		/**
		 * Persists the point in the outbox without sending; duplicates
		 * (same coordinates, dateCreate and description) are ignored.
		 * On overflow the oldest points are evicted and the loss is reported:
		 * a silently dropped beginning of the path is indistinguishable from
		 * a path that never happened.
		 * @param {{ latitude: number, longitude: number, entityType: string, dateCreate: number, description: string }} checkIn
		 */
		enqueue(checkIn)
		{
			const key = getCheckInKey(checkIn);

			if (this.outbox.some((queued) => getCheckInKey(queued) === key))
			{
				return;
			}

			this.outbox.push(checkIn);

			if (this.outbox.length > MAX_OUTBOX)
			{
				const dropped = this.outbox.length - MAX_OUTBOX;
				this.#evictOldest(dropped);
				// the loss happens in the queue, before any send: told apart in the journal it stays
				// readable as "never left the device" and not as "the server refused it"
				this.telemetry?.record(TelemetryStage.QUEUE, TelemetryOutcome.DROPPED, { count: dropped });
			}

			this.#persistOutbox();
		}

		/**
		 * @param {{ latitude: number, longitude: number, entityType: string, dateCreate: number, description: string }} checkIn
		 */
		send(checkIn)
		{
			this.enqueue(checkIn);
			void this.flush();
		}

		/**
		 * Sends the head of the outbox as one batch; on success removes the sent points
		 * from the queue and batch-upserts the saved check-ins into the store, then keeps
		 * draining while anything is left. On failure the points stay queued for the next
		 * flush (online event, tracking cycle start, next machine event).
		 */
		async flush()
		{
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
			const batch = this.outbox.slice(0, MAX_BATCH);
			let isSent = false;

			try
			{
				const response = await withDeadline(
					BX.ajax.runAction('stafftrackmobile.v2.CheckIn.batchAdd', {
						data: { checkIns: batch },
					}),
					this.getSendTimeout(),
					createCancellationToken(),
				);

				// runAction also resolves on a server-side refusal (status 'error'), so the queue is
				// cleared strictly on a success status - otherwise the points would be dropped unsaved.
				if (response === NO_RESULT)
				{
					this.telemetry?.record(TelemetryStage.SEND, TelemetryOutcome.TIMED_OUT, { count: batch.length });
				}
				else if (response?.status === 'success')
				{
					isSent = true;
					this.#removeFromOutbox(batch);
					this.#upsertToStore(response?.data?.checkIns);
					this.telemetry?.record(TelemetryStage.SEND, TelemetryOutcome.OK, { count: batch.length });
				}
				else
				{
					this.telemetry?.record(TelemetryStage.SEND, TelemetryOutcome.FAILED, { count: batch.length });
				}
			}
			catch (error)
			{
				// points stay in the outbox
				this.telemetry?.record(TelemetryStage.SEND, TelemetryOutcome.FAILED, { count: batch.length });
			}
			finally
			{
				this.isFlushing = false;
			}

			if (isSent && this.outbox.length > 0)
			{
				// the rest of the queue and the points enqueued while the batch was in flight
				void this.flush();
			}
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
			this.telemetry?.record(TelemetryStage.QUEUE, TelemetryOutcome.DROPPED, { count: dropped });
			this.#persistOutbox();
		}

		/**
		 * Evicts from the head of the queue, stepping over the point that closes a route: a queue that
		 * spent an offline night holds that point at its very head, and the age filter spares it there
		 * for the same reason - a route without an end never folds into an interval of a stay, while
		 * any other point only shortens the beginning of the path. A queue made of closing points alone
		 * gives one of them up: the cap has to hold either way.
		 * @param {number} count
		 */
		#evictOldest(count)
		{
			for (let evicted = 0; evicted < count; evicted++)
			{
				const index = this.outbox.findIndex((checkIn) => checkIn?.description !== GeoEvent.LEAVE);

				this.outbox.splice(index === -1 ? 0 : index, 1);
			}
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

		#removeFromOutbox(batch)
		{
			const sentKeys = new Set(batch.map((checkIn) => getCheckInKey(checkIn)));
			this.outbox = this.outbox.filter((queued) => !sentKeys.has(getCheckInKey(queued)));
			this.#persistOutbox();
		}

		#upsertToStore(checkIns)
		{
			if (!Array.isArray(checkIns) || checkIns.length === 0)
			{
				return;
			}

			const actions = [upsertCheckIns(checkIns)];

			checkIns.forEach((checkIn) => {
				const date = String(checkIn.dateCreate || '').slice(0, 10);

				if (date && Number(checkIn.userId) === Number(env.userId))
				{
					actions.push(incrementStatByUser({ userId: checkIn.userId, date }));
				}
			});

			store.dispatch(batchActions(actions));
		}

		#persistOutbox()
		{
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
		}
	}

	module.exports = { CheckInSender, MAX_OUTBOX, MAX_BATCH };
});
