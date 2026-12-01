/**
 * @module stafftrack/check-in-v3/auto-check-in/telemetry
 */
jn.define('stafftrack/check-in-v3/auto-check-in/telemetry', (require, exports, module) => {
	const { SHARED_STORAGE_KEY } = require('stafftrack/check-in-v3/auto-check-in/const');
	const { checkFeatureFlag, FeatureFlagType } = require('feature-flag');
	const { NO_RESULT, createCancellationToken, withDeadline } = require('stafftrack/check-in-v3/deadline');

	const JOURNAL_KEY = 'auto_check_in_telemetry';

	// Moved by every clear. The journal is read-modify-written by a tracker that lives in a
	// background context while the reading tool clears it from another one, and the two share
	// nothing but this storage - so a writer has to be able to notice that the journal underneath
	// it was replaced. Kept apart from the journal on purpose: a writer checks it on every record
	// and must not parse the whole journal to do so.
	const GENERATION_KEY = 'auto_check_in_telemetry_generation';

	// Deep enough that the start records of a session survive the sends of a whole working
	// stretch: the failure worth diagnosing is a start that never raised the cycle. Raised to a
	// thousand so a full field walk fits raw - the journal doubles as the way a recorded trajectory
	// leaves the device for analysis. Bounded still: the journal is read-modify-written on every
	// record, so a ceiling is what keeps one record from costing the whole of an unbounded day.
	const JOURNAL_SIZE = 1000;

	// The flag is read through the executor of server actions, which does not call its handler for an
	// undelivered request - the very shape of wait the tracking subsystem is bounded against
	// everywhere else, so it is bounded here by the same primitive. Short for the same reason as the
	// general bound of the tracker: such a request answers within milliseconds or never at all.
	const PERMISSION_WAIT_TIMEOUT_MS = 5000;

	// A flag that does not answer is asked again by the next record, and offline that is every point of
	// the route: without a step between them the reads go out one bound after another for as long as
	// the link is gone. Rare enough to cost a device nothing, and short enough that a stand starts
	// writing soon after the flag is up.
	const PERMISSION_READ_MIN_INTERVAL_MS = 60_000;

	const TelemetryStage = Object.freeze({
		START_ATTEMPT: 'start_attempt',
		PRECONDITIONS: 'preconditions',
		SETTINGS: 'settings',
		PERMISSION_REMEMBERED: 'permission_remembered',
		PERMISSION_STATUS: 'permission_status',
		WORKTIME_SYNC: 'worktime_sync',
		WORKDAY_STATE: 'workday_state',
		STATE_LOAD: 'state_load',
		POSITION: 'position',
		// A fix the receiver did not vouch for: too old to judge anything by (SKIPPED) or a displacement
		// no movement could produce (DROPPED). Without it "the track is not built" and "the fixes are
		// being rejected" are indistinguishable on a stand.
		FIX_REJECTED: 'fix_rejected',
		// The emergency memory bound of the simplification buffer, never a release criterion: a record
		// here means the thresholds and the source rate have drifted apart.
		BUFFER_OVERFLOW: 'buffer_overflow',
		// A step of coarsening of the geometric thresholds, written when the daily budget moves it. The
		// step rides in `count`, so the label of the stage has to name that quantity itself.
		BUDGET: 'budget',
		QUEUE: 'queue',
		SEND: 'send',
		// A refusal of the server, and the outcome says of what: a few points of a batch it accepted
		// (DROPPED) or the whole batch, dropped for good (FAILED). Apart from SEND on purpose - there a
		// failure means the points stayed in the queue, here it means they left it without being saved.
		REJECTED: 'rejected',
		// The daily ceiling of the server, apart from REJECTED because it is the one refusal a stand has to
		// see: the points it takes the client deletes, and among the other refusals of that stage they read
		// as a refusal by time or by validity.
		QUOTA_EXCEEDED: 'quota_exceeded',
		// The pause before a failed send is repeated, written when the repeat is planned. The pause
		// rides in `count`, so the label of the stage has to name that quantity itself.
		RETRY: 'retry',
		// The safety valve of the queue: a batch given up after the server refused the same head of the
		// queue over and over. Apart from REJECTED because it says something about the portal rather
		// than about the points - the server is refusing everything this client sends it.
		BATCH_GIVEN_UP: 'batch_given_up',
		// The server saved the batch and taking its answer apart threw here - the store, its reducers,
		// the markup of the funnel. Apart from SEND because the send succeeded: this one names a defect
		// of the build, and the runtime reports it nowhere else (no unhandledrejection reaches JS, and
		// every caller of the drain forgets the promise).
		ANSWER_BROKEN: 'answer_broken',
		CYCLE: 'cycle',
		WORKDAY_STOP: 'workday_stop',
		JOURNAL: 'journal',
		// One call of the presence confirmation from a confirmed stay. Apart from SEND on purpose: nothing
		// is queued or repeated here, so a failure means the signal of this interval is gone, not waiting.
		PRESENCE_SIGNAL: 'presence_signal',
	});

	const TelemetryOutcome = Object.freeze({
		OK: 'ok',
		FAILED: 'failed',
		TIMED_OUT: 'timed_out',
		CANCELLED: 'cancelled',
		SKIPPED: 'skipped',
		DROPPED: 'dropped',
	});

	const AppState = Object.freeze({
		FOREGROUND: 'foreground',
		BACKGROUND: 'background',
	});

	/**
	 * Diagnostic journal of the tracking subsystem. The channel is the persistent queue of the
	 * check-in sender applied to diagnostics: the same sharedStorage, the same load-append-persist
	 * shape, the same bounded size. The failure being diagnosed happens with the app backgrounded,
	 * where the console is unreachable, the network is often gone and the JS context may not
	 * survive until a send - so a channel that sends straight away would not do.
	 *
	 * Every start attempt is recorded, not only a failed one: without the denominator, silence in
	 * the journal is indistinguishable from a journal that never arrived.
	 *
	 * A record carries the stage, the outcome, the cycle generation, the build version and the app
	 * state at the moment of the attempt. Coordinates are never written: the journal must not
	 * become an extra source of data about employee movements.
	 *
	 * The journal is written only where it can be read: the tool that reads and clears it lives
	 * behind the developer menu, so anywhere else the records fill the storage of a device nobody
	 * will ever take them off. Reading and clearing stay open - a journal left by an earlier build
	 * is still a journal.
	 * @class TrackingTelemetry
	 */
	class TrackingTelemetry
	{
		constructor(props = {})
		{
			this.storage = props.storage || Application.sharedStorage(SHARED_STORAGE_KEY);
			this.appVersion = props.appVersion ?? Application.getAppVersion?.() ?? null;
			this.generation = this.#readGeneration();
			this.records = this.#load();

			// null until the developer menu flag answers; the records made meanwhile wait in memory
			this.isRecordingEnabled = props.isRecordingEnabled ?? null;
			this.heldRecords = [];
			this.heldDroppedCount = 0;
			this.isReadingPermission = false;
			this.lastPermissionReadAt = 0;
			this.permissionWaitTimeoutMs = props.permissionWaitTimeoutMs ?? PERMISSION_WAIT_TIMEOUT_MS;
			this.permissionReadMinIntervalMs = props.permissionReadMinIntervalMs ?? PERMISSION_READ_MIN_INTERVAL_MS;
		}

		/**
		 * The native storage is written synchronously and can fail, so the whole record is guarded:
		 * a journal that brings down the code it diagnoses is worse than no journal at all.
		 * @param {string} stage - a TelemetryStage value
		 * @param {string} outcome - a TelemetryOutcome value
		 * @param {{ generation?: ?number, count?: ?number }} [details] - scalars only, never a position
		 */
		record(stage, outcome, details = {})
		{
			if (this.isRecordingEnabled === false)
			{
				return;
			}

			try
			{
				const entry = {
					time: Date.now(),
					stage,
					outcome,
					generation: details.generation ?? null,
					appState: this.#readAppState(),
					appVersion: this.appVersion,
				};

				if (details.count != null)
				{
					entry.count = details.count;
				}

				if (this.isRecordingEnabled === null)
				{
					this.#holdUntilPermissionIsKnown(entry);

					return;
				}

				this.#append([entry]);
			}
			catch (error)
			{
				console.error(error);
			}
		}

		/**
		 * @returns {Array<{
		 *     time: number,
		 *     stage: string,
		 *     outcome: string,
		 *     generation: ?number,
		 *     appState: string,
		 *     appVersion: ?string,
		 * }>}
		 */
		read()
		{
			// straight from the storage: the reader lives in its own context and the records it is
			// after are written in another one, so its own copy is stale by construction
			return this.#load();
		}

		clear()
		{
			this.records = [];
			this.heldRecords = [];
			this.heldDroppedCount = 0;
			this.generation = this.#readGeneration() + 1;
			this.#persistGeneration();
			this.#persist();
		}

		/**
		 * The flag answers over the network while record() is synchronous, and the first records of a
		 * session are made before the answer arrives. Dropped instead of held, they would take with
		 * them the start attempts the journal exists for - the denominator of everything else in it.
		 *
		 * A hold deep enough to overflow means the flag has been silent for a whole working stretch,
		 * and what leaves is the oldest record, as everywhere else in the subsystem. Counted rather
		 * than forgotten: a chain that starts in the middle looks like a session that started there.
		 * @param {object} entry
		 */
		#holdUntilPermissionIsKnown(entry)
		{
			this.heldRecords.push(entry);

			if (this.heldRecords.length > JOURNAL_SIZE)
			{
				this.heldRecords.shift();
				this.heldDroppedCount += 1;
			}

			void this.#readRecordingPermission();
		}

		/**
		 * Only an answer decides: a read that expired or failed leaves the permission unknown, and the
		 * next record asks again, so one refusal at the start of a session does not silence the journal
		 * for the rest of it. One read is in flight at a time and every one of them is bounded, so the
		 * retries cannot pile requests up behind a network that stays down.
		 *
		 * Until an answer arrives nothing reaches the storage. The unknown is resolved towards not
		 * writing: a build without the developer menu has no way to ever take the records off the
		 * device, while a build with it answers the flag off a day-long cache - so holding costs a
		 * stand nothing, and writing costs every employee a journal nobody will ever read.
		 */
		async #readRecordingPermission()
		{
			if (this.isReadingPermission
				|| Date.now() - this.lastPermissionReadAt < this.permissionReadMinIntervalMs)
			{
				return;
			}

			this.isReadingPermission = true;
			this.lastPermissionReadAt = Date.now();

			let isEnabled = NO_RESULT;
			try
			{
				isEnabled = await withDeadline(
					checkFeatureFlag(FeatureFlagType.DEVELOPER_MENU),
					this.permissionWaitTimeoutMs,
					createCancellationToken(),
				);
			}
			catch (error)
			{
				// a read that failed says nothing about the build the app is running on
			}
			finally
			{
				this.isReadingPermission = false;
			}

			if (isEnabled === NO_RESULT)
			{
				return;
			}

			this.isRecordingEnabled = Boolean(isEnabled);

			const held = this.heldRecords;
			const droppedCount = this.heldDroppedCount;
			this.heldRecords = [];
			this.heldDroppedCount = 0;

			if (!this.isRecordingEnabled)
			{
				return;
			}

			try
			{
				// The notice is a record like any other and lands under the same cap: appended to a hold
				// that is already full it pushes one more of the held records out, so the loss it reports
				// includes the one it displaces itself.
				this.#append(droppedCount > 0 ? [...held, this.#buildOverflowRecord(droppedCount + 1)] : held);
			}
			catch (error)
			{
				console.error(error);
			}
		}

		/**
		 * The overflow of the hold told the way the send queue tells its own: one entry with the
		 * count, because the loss is a single event of the session and not one per record. Written
		 * last, where it belongs by time and where the cap of the journal cannot evict it first.
		 * @param {number} count
		 * @returns {object}
		 */
		#buildOverflowRecord(count)
		{
			return {
				time: Date.now(),
				stage: TelemetryStage.JOURNAL,
				outcome: TelemetryOutcome.DROPPED,
				generation: null,
				appState: this.#readAppState(),
				appVersion: this.appVersion,
				count,
			};
		}

		/**
		 * @param {Array<object>} entries
		 */
		#append(entries)
		{
			this.#dropStaleRecords();

			for (const entry of entries)
			{
				this.#appendOne(entry);
			}

			if (this.records.length > JOURNAL_SIZE)
			{
				this.records.splice(0, this.records.length - JOURNAL_SIZE);
			}

			this.#persist();
		}

		/**
		 * Runs of identical events are what fills this journal when the link is gone: every point of the
		 * route has the queue drop one and the send fail once, and at that rate the whole depth is spent
		 * within the hour - the start records it is kept for are the first to leave. A run is folded into
		 * its first record and a count of repeats, so the order and the moment the run began are kept
		 * while the depth goes back to covering a working stretch.
		 * @param {object} entry
		 */
		#appendOne(entry)
		{
			const last = this.records[this.records.length - 1];

			if (last && this.#isRepeatOf(last, entry))
			{
				last.repeats = (last.repeats ?? 1) + 1;

				return;
			}

			this.records.push(entry);
		}

		/**
		 * Everything a reader tells two records apart by, the time aside - the attempt counter among it,
		 * so the attempts of one procedure, alike in stage and outcome and differing only in number,
		 * never fold into one another. The same holds for the app state: a run that spans the moment the
		 * app went into the background says so, instead of being remembered as one state or the other.
		 *
		 * The build version is here for the same reason and for one of its own: the journal outlives an
		 * update of the app, so the first record of a new build stands next to the last record of the
		 * old one. Folded, the run would be counted onto the old version and the new one would leave no
		 * trace at all - and a journal read to tell which build a failure belongs to would name the
		 * wrong one.
		 * @param {object} last
		 * @param {object} entry
		 * @returns {boolean}
		 */
		#isRepeatOf(last, entry)
		{
			return last.stage === entry.stage
				&& last.outcome === entry.outcome
				&& last.generation === entry.generation
				&& last.count === entry.count
				&& last.appState === entry.appState
				&& last.appVersion === entry.appVersion;
		}

		/**
		 * The cached journal is written back wholesale, so it may only be appended to while it is
		 * still the one in the storage. A clear from another context moves the generation, and the
		 * cached copy is dropped instead of being written over the cleared journal.
		 */
		#dropStaleRecords()
		{
			const generation = this.#readGeneration();

			if (generation === this.generation)
			{
				return;
			}

			this.generation = generation;
			this.records = this.#load();
		}

		/**
		 * Read in the constructor, before a single event of the tracking is subscribed to: the native
		 * storage is read synchronously and can fail on its own, and a failure raised from here would
		 * bring down the whole subsystem the journal exists to diagnose.
		 *
		 * A read that failed says nothing about the generation, so the one already held is what it
		 * answers with - every later read is the check for a clear from another context, and a made-up
		 * value there reads as such a clear and has the cached journal dropped and written over. In the
		 * constructor nothing is held yet, which is the journal nobody ever cleared.
		 * @returns {number}
		 */
		#readGeneration()
		{
			try
			{
				return Number(this.storage.get(GENERATION_KEY)) || 0;
			}
			catch (error)
			{
				return this.generation ?? 0;
			}
		}

		#persistGeneration()
		{
			this.storage.set(GENERATION_KEY, String(this.generation));
		}

		#readAppState()
		{
			return Application.isBackground?.() === true ? AppState.BACKGROUND : AppState.FOREGROUND;
		}

		#load()
		{
			let parsed = null;
			try
			{
				const raw = this.storage.get(JOURNAL_KEY);
				parsed = raw ? JSON.parse(raw) : null;
			}
			catch (error)
			{
				// a corrupted or unreadable journal is not worth recovering: diagnostics restart empty
			}

			return Array.isArray(parsed) ? parsed : [];
		}

		#persist()
		{
			this.storage.set(JOURNAL_KEY, JSON.stringify(this.records));
		}
	}

	module.exports = { TrackingTelemetry, TelemetryStage, TelemetryOutcome, AppState, JOURNAL_SIZE };
});
