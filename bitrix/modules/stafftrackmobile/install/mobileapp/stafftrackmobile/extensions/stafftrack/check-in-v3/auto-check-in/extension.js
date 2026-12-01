/**
 * @module stafftrack/check-in-v3/auto-check-in
 */
jn.define('stafftrack/check-in-v3/auto-check-in', (require, exports, module) => {
	const { Feature } = require('feature');
	const { Tourist } = require('tourist');
	const { CheckInSender } = require('stafftrack/check-in-v3/auto-check-in/check-in-sender');
	const { GeoStateMachine, GeoEvent, GeoState, THRESHOLDS } = require('stafftrack/check-in-v3/auto-check-in/geo-state-machine');
	const {
		SHARED_STORAGE_KEY,
		roundSentCoord,
	} = require('stafftrack/check-in-v3/auto-check-in/const');
	const {
		TrackingTelemetry,
		TelemetryStage,
		TelemetryOutcome,
	} = require('stafftrack/check-in-v3/auto-check-in/telemetry');
	const { DailyPointBudget } = require('stafftrack/check-in-v3/auto-check-in/budget');
	const { PresenceSignal } = require('stafftrack/check-in-v3/auto-check-in/presence-signal');
	const { CurrentLocation } = require('stafftrack/check-in-v3/current-location');
	const { DateHelper } = require('stafftrack/date-helper');
	const {
		LOCATION_PERMISSION_GRANTED_EVENT,
		LOCATION_PERMISSION_GRANTED_REMEMBERED,
	} = require('stafftrack/check-in-v3/location-permission-popup/const');
	const {
		getLocationPermissionPopupState,
	} = require('stafftrack/check-in-v3/location-permission-popup/api');
	const { CheckInTypeEnum } = require('stafftrack/check-in-v3/enums');
	const {
		NO_RESULT,
		CancelReason,
		createCancellationToken,
		withDeadline,
	} = require('stafftrack/check-in-v3/deadline');
	const { Geo } = require('utils/geo');
	const { PerfPoint } = require('debug/prism');
	const store = require('statemanager/redux/store');

	let selectIsWorkTimeOpened;
	let selectIsExpired;
	let selectRecordId;
	let fetchWorkTimeStatus;
	let subscribeToPullEvent;
	try
	{
		({
			selectIsOpened: selectIsWorkTimeOpened,
			selectIsExpired,
			selectRecordId,
			fetchCurrentRecord: fetchWorkTimeStatus,
		} = require('timeman/statemanager/redux/slices/worktime'));
		({ subscribeToPullEvent } = require('timeman/statemanager/redux/slices/worktime/utils'));
	}
	catch (error)
	{
		console.error(error);

		module.exports = { AutoCheckIn: null };

		return;
	}

	// The grid the repeated entry into the same stay is cut off by, and nothing else - it is coarser than
	// the grid the point is sent on, and it stays where it is: the sending precision may be raised
	// without the granularity of that cut-off following it.
	const STAY_DEDUP_COORD_PRECISION = 4;
	const CACHE_TTL_SEC = 28800;
	// Named after its own generation, like the queue, but unlike the queue not carried over. A queued
	// point is a finished check-in and means the same to either generation; this is the position of one
	// algorithm inside its own thresholds, and the two confirm a stay by different criteria and keep
	// different fields for it. Read across, a stay confirmed by the other generation places and dates
	// the departure point emitted here. Starting clean costs the one boundary event of the changeover,
	// and the points already made are in the queue, which is carried over.
	const STATE_CACHE_KEY = 'auto_check_in_state_v3';
	const LEAVE_EMITTED_KEY = 'auto_check_in_leave_emitted';
	const INIT_BURST_SEC = 10;
	// The accuracy the position of a session start is actualized on. Its own number and not the one the
	// machine trusts a single fix by: this one only decides whether the marker may be moved at all.
	// Fifteen is an open sky, and a receiver of a built-up area declares about twenty-two and never passed.
	const ACTUALIZE_ACCURACY_LIMIT_METERS = 25;
	const FIX_MAX_AGE_SEC = 60;
	// The source is switched by the phase, and a phase by the time it has been held - not by a number of
	// readings, which means one thing on a rare grid and another on a frequent one. It lives here and not
	// among the thresholds of the machine because the machine knows nothing of the native session.
	const PHASE_SWITCH_CONFIRM_SEC = 15;

	// The longest silence a live native session can produce in a phase of movement, past which the session
	// is taken for dead. Doubled, so an ordinary handover of the phase is never read as a session that
	// died: the price of being wrong is a re-raise, which costs locking on again and the first fixes.
	const WATCH_SILENCE_MAX_SEC = 180;

	// Two bounds, told apart by the nature of the wait. Answers of the request-shaped waits are
	// bimodal - back within milliseconds, or never back at all - so their bound only has to be
	// short enough that the start attempts do not eat a minute of tracking on a hung request.
	// A fix is the exception: a cold GPS start legitimately outlives that, and the marker after
	// an app return is actualized within an INIT_BURST_SEC window, so the general bound would cut
	// off the normal case and not only the hang. The fix bound still stays under POLL_MOVING_MS,
	// so a hung poll iteration cannot overlap the next one. Both are built into the client on
	// purpose: the very first wait of the start procedure is the settings request itself.
	const EXTERNAL_WAIT_TIMEOUT_MS = 5000;
	const POSITION_WAIT_TIMEOUT_MS = 20_000;
	const START_ATTEMPTS = 3;
	const START_RETRY_DELAY_MS = 3000;

	// Long next to the poll and short next to a work day: a request every so often costs nothing, one
	// per poll would be the same waste the start attempts were freed from.
	const WORKTIME_SYNC_INTERVAL_MS = 600_000;

	// How often a confirmed stay is confirmed to the server again, counted by the wall clock between the
	// fixes that confirmed it. Well under the hour the server keeps a presence for, so a lost signal or
	// two costs nothing; the value is a release of the client on purpose - there is no knob for it.
	const PRESENCE_SIGNAL_INTERVAL_MS = 900_000;

	// The floor under what is left of the interval when an iteration ate it whole. A poll a second
	// after a twenty-second wait for a fix is not a busy loop - the receiver is still warm - while no
	// floor at all would turn a cycle whose every wait expires into one.
	const POLL_MIN_GAP_MS = 1000;

	// A stop that arrives once the conditions have already been checked ends the attempts without any
	// stage of them having failed. Told apart from a stage verdict, so the journal does not report a
	// stop as preconditions that never passed.
	const START_CANCELLED = Symbol('check-in-v3:start-cancelled');

	// What a synchronization established about the stored state of the work day. Three outcomes and not
	// two: a server that answered an error has contradicted the store, while a request that never came
	// back has contradicted nothing.
	const SyncVerdict = Object.freeze({
		CONFIRMED: 'confirmed',
		UNANSWERED: 'unanswered',
		REFUSED: 'refused',
	});

	function roundStayDedupCoord(value)
	{
		const factor = 10 ** STAY_DEDUP_COORD_PRECISION;

		return Math.round(value * factor) / factor;
	}

	/**
	 * @param {{ lat: number, lon: number }} point
	 * @returns {string} the cell of the coarse grid the repeated entry into the same stay is cut off by
	 */
	function buildStayDedupKey(point)
	{
		return `${roundStayDedupCoord(point.lat)}:${roundStayDedupCoord(point.lon)}`;
	}

	function getDistance(p1, p2)
	{
		return Geo.getHaversineDistanceInMeters(p1.lat, p1.lon, p2.lat, p2.lon);
	}

	/**
	 * A thunk refused by its own condition never reaches the network, and the action it settles on
	 * carries the mark of that refusal. The condition of this one is the link being up, so the mark
	 * says the request was never sent - not that the server was asked and stayed silent.
	 * @param {{ type: string, meta: ?{ condition: ?boolean } }} action
	 * @returns {boolean}
	 */
	function isRequestRefusedOffline(action)
	{
		return fetchWorkTimeStatus.rejected.match(action) && action.meta?.condition === true;
	}

	/**
	 * @class AutoCheckIn
	 */
	class AutoCheckIn
	{
		constructor()
		{
			this.telemetry = new TrackingTelemetry();
			this.sender = new CheckInSender({ telemetry: this.telemetry });
			// Built before the machine on purpose: what the machine is handed is a function closed over this
			// very budget, and the stage of simplification reads it on every fix.
			this.budget = new DailyPointBudget({
				readLocalDate: () => DateHelper.getLocalDateFromTimestamp(Math.floor(Date.now() / 1000)),
				readWorkDayRecordId: () => selectRecordId(store.getState()),
				markDirty: () => this.markDirty(),
				telemetry: this.telemetry,
			});
			this.geo = new GeoStateMachine({
				telemetry: this.telemetry,
				getCoarsening: () => this.budget.coarsening(),
			});
			this.presenceSignal = new PresenceSignal({ telemetry: this.telemetry });
			this.currentLocation = CurrentLocation.getInstance();
			this.timer = null;
			// When the poll the timer above is standing for is due. Kept beside the timer because the
			// platform does not tell how much of a wait is left, and that is what says whether a rhythm
			// that has just changed is worth re-arming for.
			this.nextPollAt = null;
			this.burstTimer = null;
			this.isRunning = false;
			this.isStarting = false;
			this.isProcessing = false;
			this.isBurstActive = false;
			this.isWatchActive = false;
			this.isActualized = false;
			this.heldPhase = null;
			this.phaseHeldSince = null;
			this.lastWatchPointAt = null;
			this.dirty = false;
			this.cycleGeneration = 0;
			this.startToken = null;
			this.processingToken = null;
			this.pendingTokens = new Set();
			this.hasPendingOnlineTrigger = false;
			this.settingsRead = null;
			this.lastWorkTimeSyncAt = 0;
			this.lastEnterCoordKey = null;
			this.lastEnterPoint = null;

			this.stopTracking = this.stopTracking.bind(this);
			this.startTracking = this.startTracking.bind(this);
			this.handleOnline = this.handleOnline.bind(this);
			this.handleWatchPoint = this.handleWatchPoint.bind(this);

			this.subscribeToEvents();
			this.startTracking();
		}

		subscribeToEvents()
		{
			BX.addCustomEvent('onAppPaused', this.stopTracking);
			BX.addCustomEvent('onAppActive', this.startTracking);
			BX.addCustomEvent('online', this.handleOnline);
			BX.addCustomEvent('onPullEvent-timeman', (command, params) => {
				subscribeToPullEvent({ command, params });
				if (command === 'stop')
				{
					void this.handleWorkDayStop(params);
				}
			});
			BX.addCustomEvent('stafftrack_add_check-in', () => {
				this.handleManualCheckIn();
			});
			// The settings are read at the raise of the cycle and never again, so a cycle already up learns
			// of the check-in being switched off from nothing else and would collect to the end of the work
			// day. Symmetric to the permission below, which raises the cycle the same way.
			BX.addCustomEvent('check-in-settings:disabled', this.stopTracking);
			BX.addCustomEvent(LOCATION_PERMISSION_GRANTED_EVENT, this.startTracking);

			this.subscribeToWorkTimeStore();
		}

		subscribeToWorkTimeStore()
		{
			let prevIsOpened = selectIsWorkTimeOpened(store.getState());

			store.subscribe(() => {
				const isOpened = selectIsWorkTimeOpened(store.getState());

				if (isOpened !== prevIsOpened)
				{
					prevIsOpened = isOpened;

					if (isOpened)
					{
						// a new work day owns its own leave point
						this.clearLeaveEmitted();
						this.resumeTracking();
					}
					else
					{
						this.stopTracking();
					}
				}
			});
		}

		/**
		 * A manual check-in inside a stay hands the phase back to movement, but the employee has not moved:
		 * the coordinate of the entry the server already knows stays in place, so a stillness window maturing
		 * on the same spot sends no second entry. See dispatchCheckIn for what releases it.
		 *
		 * A check-in is a boundary of the route in its own right, the way the close of the day is: sent
		 * from wherever the employee stands, it becomes the newest vertex of the track at once, while the
		 * stretch that led to it is still held by the buffer of the simplification stage and by the window
		 * of the queue. Left there, the way reaches the server later than the check-in that ends it, and
		 * until it does the day is a chord drawn straight to the check-in - beside which the screen keeps
		 * drawing the way it saw as a line of its own, because nothing of the line carries it. So the tail
		 * goes out here on the same terms as at the close of the day, and strictly before the reset below:
		 * the reset takes the buffer of the stage down with it.
		 */
		handleManualCheckIn()
		{
			// The reset is what hands the phase back to movement, and the guard of the entry rests on it:
			// left undone, the stillness window matures again on the same spot and sends a second entry
			// with no departure between them. So it answers for itself whatever the release of the tail
			// does - the same order, and for the same reason, as the close of the day keeps.
			try
			{
				this.flushTrackTail();
				this.sender.flush();
			}
			finally
			{
				if (this.geo.getState().status === GeoState.STAY)
				{
					this.geo.resetState();
					this.markDirty();
				}
			}
		}

		/**
		 * Three actions with three different guards. The order is fixed: the leave point is guarded
		 * by the emission fact of this very closure, the state reset by nothing at all, and the
		 * tracking stop by the cycle generation - you do not stop a cycle you did not raise.
		 *
		 * The wait of this handler is bounded by its own deadline and by nothing else: the closure
		 * brings the tracking down itself, and a stop that cancelled this wait would turn the last
		 * point of the route into a lost one. Cancellability here is about the freshness of the fix,
		 * not about the emission of the point.
		 * @param {?object} params - pull command params of the closure
		 */
		async handleWorkDayStop(params = null)
		{
			const closureId = this.buildClosureId(params);
			const cycleGeneration = this.cycleGeneration;
			const token = createCancellationToken(cycleGeneration);

			if (!selectIsExpired(store.getState()))
			{
				let { lastReceivedPoint } = this.geo.getState();

				if (!lastReceivedPoint)
				{
					const position = await this.awaitExternal(
						TelemetryStage.POSITION,
						() => this.getPosition(),
						token,
					);

					if (position !== NO_RESULT && position)
					{
						lastReceivedPoint = this.buildPoint(position);
					}
				}

				if (lastReceivedPoint)
				{
					if (this.isLeaveEmitted(closureId))
					{
						this.telemetry.record(TelemetryStage.WORKDAY_STOP, TelemetryOutcome.SKIPPED, {
							generation: cycleGeneration,
						});
					}
					else
					{
						// strictly sequential: the tail of the route goes into the queue before the event
						// that closes the day
						this.flushTrackTail();
						this.dispatchCheckIn(GeoEvent.LEAVE, lastReceivedPoint);
						this.markLeaveEmitted(closureId);
						this.telemetry.record(TelemetryStage.WORKDAY_STOP, TelemetryOutcome.OK, {
							generation: cycleGeneration,
						});
					}
				}
				else
				{
					this.telemetry.record(TelemetryStage.WORKDAY_STOP, TelemetryOutcome.FAILED, {
						generation: cycleGeneration,
					});
				}
			}

			// The reset takes the buffer of the stage down with it and nothing later in the day releases
			// what was in it: an expired day, a repeated closure and a position that never arrived all
			// reach here having flushed nothing. A tail already released above leaves this call empty.
			this.flushTrackTail();
			this.geo.resetState();
			this.releaseEntryGuard();
			this.markDirty();

			if (this.cycleGeneration === cycleGeneration)
			{
				this.stopTracking();
			}
			else
			{
				this.saveState();
			}
		}

		/**
		 * The link coming back is the only trigger that fires the moment the reason a start failed is
		 * gone, and the attempts of the procedure do not reach that moment: a request refused offline
		 * is refused at once, so the whole window they cover is the pauses between them. A cycle that
		 * is already up is turned away here by the same latch as any other trigger.
		 *
		 * What the start needs the link for is the settings: a device that never cached them reads
		 * nothing at all offline, while the state of the work day it takes from the store either way.
		 */
		handleOnline()
		{
			// Ahead of the drain and not after it: what the growing pause measures is how long the link
			// has been down, and the link is back. A reset that came after would take down the repeat the
			// failed drain had just planned and leave nothing behind it at all.
			this.sender.resetRetry();
			this.sender.flush();

			// A cycle raised with no link runs on a work day state nothing has confirmed, and its own
			// next ask is up to a synchronization interval away. The link coming back is the first
			// moment that state can be checked at all, so the last ask is marked stale and the asking
			// is left to the next iteration of the cycle - on its own token and in its own turn. A
			// cycle that is not up needs nothing from this: the start procedure asks by itself.
			this.lastWorkTimeSyncAt = 0;

			// A trigger that lands inside a start procedure is turned away by its latch, and the reason
			// that procedure is about to fail on is the one that has just disappeared. Remembered here
			// and played by the procedure itself: a restart from within would put out the cycle the
			// procedure is raising.
			this.hasPendingOnlineTrigger = this.isStarting;

			void this.startTracking();
		}

		/**
		 * The trigger the latch turned away, played once the procedure that held it is over. It goes
		 * through the single entry like every other trigger, so a cycle this procedure did raise turns
		 * the replay away by the same latch - a restart of a live cycle is what this must never become.
		 * The flag is raised by the link event alone and dropped before the replay, so one trigger buys
		 * one entry into the procedure and a replay cannot feed itself another one. An entry is not a
		 * start: the latch may turn it away, which is why only the procedure the flag belongs to gets
		 * to spend it.
		 */
		async replayPendingOnlineTrigger()
		{
			if (!this.hasPendingOnlineTrigger)
			{
				return;
			}

			this.hasPendingOnlineTrigger = false;

			await this.startTracking();
		}

		async startTracking()
		{
			return this.runStartProcedure({ shouldSyncWorkTimeStatus: true });
		}

		async resumeTracking()
		{
			return this.runStartProcedure({ shouldSyncWorkTimeStatus: false });
		}

		/**
		 * The single entry into tracking. The generation is issued here, before the first wait:
		 * issued at the moment the cycle is raised it would let a procedure hung until the app
		 * was backgrounded pick up a fresh value after the stop and pass every check.
		 * @param {{ shouldSyncWorkTimeStatus: boolean }} options
		 */
		async runStartProcedure({ shouldSyncWorkTimeStatus })
		{
			if (this.isRunning || this.isStarting)
			{
				// a trigger turned away by the latch is the denominator of the whole journal:
				// a latch that never lets anyone in shows up here and nowhere else
				this.telemetry.record(TelemetryStage.START_ATTEMPT, TelemetryOutcome.SKIPPED, {
					generation: this.cycleGeneration,
				});

				return;
			}

			const generation = this.acquireStartLatch();
			const token = this.startToken;

			try
			{
				this.telemetry.record(TelemetryStage.START_ATTEMPT, TelemetryOutcome.OK, { generation });

				if (!await this.passesStartConditionsWithRetry(token, { shouldSyncWorkTimeStatus }))
				{
					return;
				}

				if (!this.isCurrentStart(generation, token))
				{
					return;
				}

				if (!this.isForeground())
				{
					this.telemetry.record(TelemetryStage.CYCLE, TelemetryOutcome.SKIPPED, { generation });

					return;
				}

				await this.beginTracking(generation, token);
			}
			catch (error)
			{
				// The running flag is raised before the first wait of the cycle, and only the timer
				// scheduled at the end of it makes the cycle real. An exception in between left the
				// subsystem looking busy with nothing running, and the latch then turned away every
				// later trigger until the app was backgrounded.
				this.abandonCycle(generation);
				this.telemetry.record(TelemetryStage.CYCLE, TelemetryOutcome.FAILED, { generation });

				throw error;
			}
			finally
			{
				this.releaseStartLatch(generation, token);

				// Guarded by the generation, the way the latch above is: a procedure that was superseded
				// lives on until its wait answers, and the flag it would find belongs to the procedure
				// that replaced it. Spent here, the trigger buys an entry the live latch turns away, and
				// the procedure it was meant for finds nothing left to play.
				if (this.cycleGeneration === generation)
				{
					await this.replayPendingOnlineTrigger();
				}
			}
		}

		/**
		 * A bounded retry inside a single app return: the typical failure here is a network that is
		 * not ready yet right after the app comes back, and it shows up as a request that never
		 * comes back at all. An expired deadline cancels the token it was measured against, so each
		 * attempt gets its own - shared with the procedure it would end the attempts meant to cover
		 * exactly this failure. The procedure token is left to the stop alone. Exhausted attempts do
		 * not lock anything: the next onAppActive tries again.
		 *
		 * Only an attempt that left something unanswered is repeated. A verdict reached with every
		 * wait answered - a work day the store says is closed - reads the same after three attempts,
		 * and evenings and weekends are the state most app returns happen in.
		 * @param {{ cancelled: boolean }} token
		 * @param {{ shouldSyncWorkTimeStatus: boolean }} options
		 * @returns {Promise<boolean>}
		 */
		async passesStartConditionsWithRetry(token, { shouldSyncWorkTimeStatus })
		{
			let stage = TelemetryStage.PRECONDITIONS;

			for (let attempt = 1; attempt <= START_ATTEMPTS; attempt++)
			{
				if (token.cancelled)
				{
					return false;
				}

				const attemptToken = this.acquireToken(token.generation);

				try
				{
					const verdict = await this.checkStartConditions(attemptToken, { shouldSyncWorkTimeStatus });

					if (verdict === null)
					{
						return true;
					}

					if (verdict.stage === START_CANCELLED)
					{
						this.telemetry.record(TelemetryStage.START_ATTEMPT, TelemetryOutcome.CANCELLED, {
							generation: token.generation,
						});

						return false;
					}

					stage = verdict.stage;

					if (verdict.isFinal)
					{
						this.telemetry.record(stage, TelemetryOutcome.SKIPPED, {
							generation: token.generation,
							count: attempt,
						});

						if (stage === TelemetryStage.PRECONDITIONS)
						{
							// The queue is trimmed by age on the paths of a running cycle alone, and a
							// collection switched off is the state no cycle is raised in again: the queue
							// would keep the coordinates with no age limit. Nothing is sent - the load trims.
							void this.sender.loadOutbox();
						}

						return false;
					}
				}
				finally
				{
					this.releaseToken(attemptToken);
				}

				if (attempt < START_ATTEMPTS)
				{
					this.telemetry.record(stage, TelemetryOutcome.FAILED, {
						generation: token.generation,
						count: attempt,
					});
					await this.delay(START_RETRY_DELAY_MS);
				}
			}

			this.telemetry.record(stage, TelemetryOutcome.SKIPPED, {
				generation: token.generation,
				count: START_ATTEMPTS,
			});

			return false;
		}

		/**
		 * The failing stage is the answer, not a boolean: a closed work day is the most frequent
		 * reason a start ends without a cycle, and under one shared outcome it buries the failures
		 * worth diagnosing. Along with the stage goes whether a repeat can change it: an attempt whose
		 * waits all answered has been decided, one that waited in vain has established nothing.
		 * @param {{ cancelled: boolean, hasUnansweredWait: boolean }} token
		 * @param {{ shouldSyncWorkTimeStatus: boolean }} options
		 * @returns {Promise<?{ stage: string|Symbol, isFinal: boolean }>} the TelemetryStage that did
		 * not pass, null when all did, or the stage START_CANCELLED when a stop ended the attempt with
		 * nothing having failed
		 */
		async checkStartConditions(token, { shouldSyncWorkTimeStatus })
		{
			if (!await this.passesTrackingPreconditions(token))
			{
				return { stage: TelemetryStage.PRECONDITIONS, isFinal: !token.hasUnansweredWait };
			}

			if (token.cancelled)
			{
				return { stage: START_CANCELLED, isFinal: true };
			}

			let syncVerdict = SyncVerdict.CONFIRMED;

			if (shouldSyncWorkTimeStatus)
			{
				syncVerdict = await this.syncWorkTimeStatus(token);
			}

			if (!this.isWorkdayValidForTracking())
			{
				// The store does not change between the attempts of one procedure - unless the
				// synchronization that feeds it is what went unanswered.
				return { stage: TelemetryStage.WORKDAY_STATE, isFinal: !token.hasUnansweredWait };
			}

			if (syncVerdict === SyncVerdict.REFUSED)
			{
				// The server was reached and answered an error, so it has contradicted the stored state
				// and the state is not acted upon. A single refusal is not yet a server out of reach,
				// which is what the attempts tell apart.
				return { stage: TelemetryStage.WORKTIME_SYNC, isFinal: false };
			}

			if (syncVerdict === SyncVerdict.UNANSWERED)
			{
				// Nothing came back, so nothing contradicted the store - the standing an ask that never left
				// the device already has, and that one raises the cycle. It does not stay unconfirmed for long:
				// marked stale, the ask is repeated within one poll instead of one synchronization interval.
				this.lastWorkTimeSyncAt = 0;
			}

			return null;
		}

		/**
		 * @param {{ cancelled: boolean }} token
		 * @returns {Promise<boolean>}
		 */
		async passesTrackingPreconditions(token)
		{
			if (!await this.isCheckInRolloutEnabled(token))
			{
				return false;
			}

			if (!await this.isGeoFeaturesAvailableByRegion(token))
			{
				return false;
			}

			if (!await this.isAutoCheckInEnabledInSettings(token))
			{
				return false;
			}

			if (!await this.isLocationPermissionGrantedRemembered(token))
			{
				return false;
			}

			if (!await this.hasLocationPermission(token))
			{
				return false;
			}

			this.telemetry.record(TelemetryStage.PRECONDITIONS, TelemetryOutcome.OK, { generation: token.generation });

			return true;
		}

		isWorkdayValidForTracking()
		{
			const isWorkTimeOpened = selectIsWorkTimeOpened(store.getState());
			const isWorkTimeExpired = selectIsExpired(store.getState());

			return isWorkTimeOpened && !isWorkTimeExpired;
		}

		/**
		 * @param {{ cancelled: boolean }} token
		 * @param {{ shouldRecordOfflineSkip: boolean }} [options] - whether an ask that never left the
		 * device is worth a record. It is at the start, where it is the only trace of a cycle raised on
		 * stored state; the running cycle re-asks every poll, and a link that keeps flapping would fill
		 * the whole journal with those records and push out the start ones it is kept for.
		 * @returns {Promise<string>} the SyncVerdict the ask reached about the stored state
		 */
		async syncWorkTimeStatus(token, { shouldRecordOfflineSkip = true } = {})
		{
			// The moment of the ask and not of the answer: a network that is down would otherwise put
			// a request on every poll, and the journal already carries what came back from this one.
			this.lastWorkTimeSyncAt = Date.now();

			const action = await this.awaitExternal(
				TelemetryStage.WORKTIME_SYNC,
				() => store.dispatch(fetchWorkTimeStatus()),
				token,
			);

			// A dispatched thunk settles on whatever became of the request and never rejects: a device
			// that is offline ends it on the condition of the thunk, an error from the server on a
			// rejected action, and from the outside both look exactly like an answer. Only the action
			// tells a store that was refreshed from one that was left as it was - and among the latter,
			// a request the server refused from one that never left the device.
			if (action !== NO_RESULT && fetchWorkTimeStatus.fulfilled.match(action))
			{
				return SyncVerdict.CONFIRMED;
			}

			// An ask that expired against its bound, was cancelled or failed outright brought no answer
			// at all, and the journal already carries which of the three it was.
			if (action === NO_RESULT)
			{
				return SyncVerdict.UNANSWERED;
			}

			if (!isRequestRefusedOffline(action))
			{
				return SyncVerdict.REFUSED;
			}

			// A device with no link asked nothing and therefore contradicted nothing: the state it went
			// offline with is all there is, and acting on it sends nothing anywhere - the points wait in
			// the queue until the link is back, and the ask that comes with it corrects the state. The
			// journal has to keep this apart from a confirmation, or a route written for a day that had
			// ended reads as a route the server agreed to.
			//
			// The stage and the outcome are the ones the exhausted start attempts write too, and there
			// they mean the opposite - no cycle at all. The two are told apart by the attempt count:
			// attempts carry it, an ask that never left the device has nothing to count.
			if (shouldRecordOfflineSkip)
			{
				this.telemetry.record(TelemetryStage.WORKTIME_SYNC, TelemetryOutcome.SKIPPED, {
					generation: token.generation,
				});
			}

			return SyncVerdict.CONFIRMED;
		}

		/**
		 * Pull notifications own the freshness of the work day and the cycle only puts a floor under
		 * them: a closure that happens while the app is in the background reaches the store by
		 * notification, and a notification that was lost leaves the store saying the day is still open,
		 * with the points going on being written for a day that ended. Nothing else in the cycle would
		 * catch it - processPoint re-reads the store, it does not synchronize it.
		 * @param {{ cancelled: boolean }} token
		 */
		async resyncWorkTimeIfStale(token)
		{
			if (Date.now() - this.lastWorkTimeSyncAt < this.getWorkTimeSyncInterval())
			{
				return;
			}

			await this.syncWorkTimeStatus(token, { shouldRecordOfflineSkip: false });
		}

		/**
		 * The step the cycle re-asks the server on; a single reading point, the way the wait bounds
		 * have one.
		 * @returns {number} milliseconds
		 */
		getWorkTimeSyncInterval()
		{
			return WORKTIME_SYNC_INTERVAL_MS;
		}

		async isAutoCheckInEnabledInSettings(token)
		{
			const state = await this.readSettingsState(token);

			return state !== NO_RESULT && Boolean(state?.isAutoCheckInEnabledInSettings);
		}

		async isCheckInRolloutEnabled(token)
		{
			const state = await this.readSettingsState(token);

			return state !== NO_RESULT && Boolean(state?.isCheckInRolloutEnabled);
		}

		/**
		 * The permission of the server for the presence signal, read off the very answer the cycle was
		 * raised on and never asked for again: the client caches that answer for a day, and the next raise
		 * of the cycle reads it anew. Synchronous on purpose - it is asked on every fix that confirmed a
		 * stay. The generation is checked because an answer is kept only when it was worth keeping: an
		 * unloaded one leaves the answer of the previous cycle in place, and that one permits nothing here.
		 * @returns {boolean}
		 */
		isPresenceSignalEnabled()
		{
			return this.settingsRead?.generation === this.cycleGeneration
				&& this.settingsRead?.state?.isPresenceSignalEnabled === true;
		}

		/**
		 * The region where the geo features are switched off refuses the points on the server side
		 * (403) and hides the check-in tab, so a cycle raised here collects a route nobody will ever
		 * receive - and asks the employee for the geo permission to do it. Read the other way round
		 * than the flags above: only an explicit ban stops the tracking, so a server that does not
		 * answer this field yet keeps working exactly as before.
		 * @param {{ cancelled: boolean }} token
		 * @returns {Promise<boolean>}
		 */
		async isGeoFeaturesAvailableByRegion(token)
		{
			const state = await this.readSettingsState(token);

			return state !== NO_RESULT && state?.isGeoFeaturesAvailableByRegion !== false;
		}

		/**
		 * A settings request refused by the network does not reject: it resolves with an unloaded
		 * state, which the wait itself cannot tell from a rollout that is simply off. The outcome
		 * of the stage is written here, where the difference is still visible.
		 *
		 * Both precondition flags come out of this one request, so the answer is kept for the start
		 * procedure that asked for it: read apart they cost a request each and leave two records of
		 * one stage in the journal. The key is the generation, so the cache cannot outlive its own
		 * procedure - the next app return reads the settings anew. Only an answer worth reusing is
		 * kept: an unloaded state is what the retry of the procedure exists to recover from.
		 * @param {{ cancelled: boolean, generation: ?number }} token
		 * @returns {Promise<*|Symbol>}
		 */
		async readSettingsState(token)
		{
			if (this.settingsRead?.generation === token.generation)
			{
				return this.settingsRead.state;
			}

			const state = await this.awaitExternal(
				TelemetryStage.SETTINGS,
				() => getLocationPermissionPopupState(),
				token,
			);

			if (state === NO_RESULT)
			{
				return NO_RESULT;
			}

			this.telemetry.record(
				TelemetryStage.SETTINGS,
				state?.isLoaded === false ? TelemetryOutcome.FAILED : TelemetryOutcome.OK,
				{ generation: token.generation },
			);

			if (state?.isLoaded === false)
			{
				// a request that answered with nothing loaded leaves the flags no more established
				// than a request that never answered at all
				token.hasUnansweredWait = true;
			}
			else
			{
				this.settingsRead = { generation: token.generation, state };
			}

			return state;
		}

		async hasLocationPermission(token)
		{
			if (!Feature.isLocationStatusSupported())
			{
				return false;
			}

			const status = await this.awaitExternal(
				TelemetryStage.PERMISSION_STATUS,
				() => Geo.getLocationStatus(),
				token,
			);

			return status !== NO_RESULT && Geo.isLocationPermissionGranted(status);
		}

		/**
		 * A stage of its own, and not the one of the native permission status: this wait is a server
		 * request for what the employee has already been asked, and the two fail for reasons that
		 * have nothing in common. Under one stage the journal cannot say which of them went silent.
		 * @param {{ cancelled: boolean }} token
		 * @returns {Promise<boolean>}
		 */
		async isLocationPermissionGrantedRemembered(token)
		{
			const ready = await this.awaitExternal(
				TelemetryStage.PERMISSION_REMEMBERED,
				() => Tourist.ready(),
				token,
			);

			if (ready === NO_RESULT)
			{
				return false;
			}

			return !Tourist.firstTime(LOCATION_PERMISSION_GRANTED_REMEMBERED);
		}

		/**
		 * The only place where the subsystem waits for anything outside itself. Every external
		 * wait - native calls, server actions, storage - goes through here, so the bound is
		 * a property of the code shape and not of a list that a new call site can slip past.
		 * @param {string} stage - a TelemetryStage value
		 * @param {function(): Promise} produce
		 * @param {{ cancelled: boolean, reason: ?string }} token
		 * @returns {Promise<*|Symbol>} NO_RESULT when the wait failed, expired or was cancelled
		 */
		async awaitExternal(stage, produce, token)
		{
			if (token.cancelled)
			{
				return NO_RESULT;
			}

			// The journal of the subsystem records the outcome of a wait and the moment it was reached,
			// never how long it took; the measurement below is where that is read off.
			const point = new PerfPoint('StaffTrack Auto CheckIn Wait', stage).start();
			let result = null;
			try
			{
				result = await withDeadline(produce(), this.getExternalWaitTimeout(stage), token);
			}
			catch (error)
			{
				token.hasUnansweredWait = true;
				this.telemetry.record(stage, TelemetryOutcome.FAILED, { generation: token.generation });

				return NO_RESULT;
			}
			finally
			{
				point.end();
			}

			if (result === NO_RESULT)
			{
				// an iteration that waited in vain has established nothing, whatever verdict it goes on
				// to reach: repeating it is the only way to tell the two apart
				token.hasUnansweredWait = true;

				this.telemetry.record(
					stage,
					token.reason === CancelReason.DEADLINE ? TelemetryOutcome.TIMED_OUT : TelemetryOutcome.CANCELLED,
					{ generation: token.generation },
				);
			}

			return result;
		}

		/**
		 * The bound an external wait is measured against, chosen by the stage and not by the call
		 * site: a new place waiting for a fix gets the position bound without being listed anywhere.
		 * A single reading point, so a server refinement over the built-in defaults lands here.
		 * @param {string} stage - a TelemetryStage value
		 * @returns {number} milliseconds
		 */
		getExternalWaitTimeout(stage)
		{
			return stage === TelemetryStage.POSITION ? POSITION_WAIT_TIMEOUT_MS : EXTERNAL_WAIT_TIMEOUT_MS;
		}

		/**
		 * @param {number} ms
		 * @returns {Promise<void>}
		 */
		async delay(ms)
		{
			return new Promise((resolve) => setTimeout(resolve, ms));
		}

		/**
		 * @returns {boolean}
		 */
		isForeground()
		{
			return Application.isBackground?.() !== true;
		}

		/**
		 * @param {?number} [generation] - the generation the token belongs to, the current one by default
		 */
		acquireToken(generation = this.cycleGeneration)
		{
			const token = createCancellationToken(generation);
			token.hasUnansweredWait = false;
			this.pendingTokens.add(token);

			return token;
		}

		releaseToken(token)
		{
			this.pendingTokens.delete(token);
		}

		cancelPendingWaits()
		{
			this.pendingTokens.forEach((token) => token.cancel(CancelReason.STOPPED));
			this.pendingTokens.clear();
		}

		/**
		 * @returns {number} the generation this start procedure owns
		 */
		acquireStartLatch()
		{
			this.cycleGeneration += 1;
			this.isStarting = true;
			this.startToken = this.acquireToken();

			return this.cycleGeneration;
		}

		/**
		 * The latch belongs to the generation, not to the function: a cancelled procedure that
		 * finishes later must not release the latch of the start that replaced it - otherwise
		 * any of the entries raises a second procedure under the same generation.
		 * @param {number} generation
		 * @param {{ cancelled: boolean }} token - the token of this very procedure, not the current one
		 */
		releaseStartLatch(generation, token)
		{
			this.releaseToken(token);

			if (this.cycleGeneration === generation)
			{
				this.isStarting = false;
				this.startToken = null;
			}
		}

		/**
		 * @param {number} generation
		 * @param {{ cancelled: boolean }} token
		 * @returns {boolean}
		 */
		isCurrentStart(generation, token)
		{
			return this.cycleGeneration === generation && !token.cancelled;
		}

		/**
		 * @param {number} generation
		 * @param {{ cancelled: boolean }} token
		 */
		async beginTracking(generation, token)
		{
			this.isRunning = true;

			await this.loadState(token);

			if (!this.isCurrentStart(generation, token))
			{
				this.abandonCycle(generation);

				return;
			}

			if (!this.isPresenceSignalEnabled())
			{
				// once per raise of the cycle and not per fix: the permission cannot change under a cycle,
				// and a journal that said so on every poll would say nothing
				this.telemetry.record(TelemetryStage.PRESENCE_SIGNAL, TelemetryOutcome.SKIPPED, { generation });
			}

			const { lastPollTime } = this.geo.getState();
			if (lastPollTime !== null)
			{
				const pauseMs = Date.now() - lastPollTime;

				if (pauseMs / 1000 > CACHE_TTL_SEC)
				{
					const leaveEvent = this.geo.getAnchorLeaveEvent();
					if (leaveEvent)
					{
						this.dispatchCheckIn(leaveEvent.event, leaveEvent.point);
					}

					this.geo.resetState();
					this.releaseEntryGuard();
					this.markDirty();
					this.saveState();
				}
				else
				{
					this.geo.compensatePause(pauseMs);
					this.markDirty();
				}
			}

			// The repeat of the queue belongs to this cycle, and this is the place a cycle is actually raised:
			// the drain right below is asked for on paths that raise none, and behind those the repeat would
			// keep waking an app with no tracking left in it.
			this.sender.resumeRetry();
			this.sender.flush();

			// The start window is an early substitute for the first poll, not a condition of the start:
			// waited on the token of the procedure, a cold GPS that does not answer within its own bound
			// cancels that token for good, and the poll the fix stood in for is never scheduled at all.
			const burstToken = this.acquireToken(generation);

			try
			{
				await this.initBurst(generation, burstToken);
			}
			finally
			{
				this.releaseToken(burstToken);
			}

			if (!this.isCurrentStart(generation, token))
			{
				this.abandonCycle(generation);

				return;
			}

			this.telemetry.record(TelemetryStage.CYCLE, TelemetryOutcome.OK, { generation });
			this.saveState();
			this.scheduleNext();
		}

		/**
		 * The stop of a cycle that never came up: whatever the way in had already raised is given back,
		 * so a procedure ending without a timer - superseded, cancelled or thrown out of - still leaves
		 * the state a clean start needs. Guarded by the generation the way the stop is: a procedure
		 * that has already been replaced owns nothing to give back.
		 * @param {number} generation
		 */
		abandonCycle(generation)
		{
			if (this.cycleGeneration !== generation)
			{
				return;
			}

			this.isRunning = false;
			this.releaseCycleResources();
		}

		releaseCycleResources()
		{
			this.stopInitBurst();
			this.unsubscribeFromWatch();

			// The repeat of the queue is a timer of this cycle, taken down here because there is nowhere else
			// to take it down from: the timer lives in the sender, while the app being sent away is known to
			// the tracker. The next start drains the queue, and a drain that fails plans the repeat anew.
			this.sender.cancelRetry();

			// The age of a phase is an observation, and a stretch of tracking that is over observed
			// nothing after it. Carried across the pause, it would let the first fix of the next stretch
			// confirm a phase that nobody watched hold for hours.
			this.heldPhase = null;
			this.phaseHeldSince = null;

			if (this.timer !== null)
			{
				clearTimeout(this.timer);
				this.timer = null;
				this.nextPollAt = null;
			}
		}

		/**
		 * Init-burst: a 10-second watch window right after the tracking start.
		 * The first fresh accurate fix immediately actualizes the position (MOVING_POINT);
		 * the classification stays honest: ENTER is confirmed by the stillness window.
		 * The regular polling cycle starts in parallel and does not wait for the window.
		 * @param {number} generation
		 * @param {{ cancelled: boolean }} token
		 */
		async initBurst(generation, token)
		{
			this.isActualized = false;

			if (!this.currentLocation.isRealtimeSupported())
			{
				// degradation: a single fix + the regular polling
				const position = await this.awaitExternal(
					TelemetryStage.POSITION,
					() => this.getPosition(),
					token,
				);

				// the fix feeds the machine and the outbox, so it passes the same generation
				// check as the cycle itself: a cancelled procedure touches neither
				if (position !== NO_RESULT && position && this.isCurrentStart(generation, token))
				{
					// the machine goes first: a LEAVE from the restored stay
					// or a matured stillness window use this same fix
					const point = this.acceptPosition(position);

					if (point && !this.isActualized && this.isAccurate(point))
					{
						this.tryActualize(point);
					}
				}

				return;
			}

			this.isBurstActive = true;
			this.subscribeToWatch();
			this.burstTimer = setTimeout(() => this.finishInitBurst(), INIT_BURST_SEC * 1000);
		}

		finishInitBurst()
		{
			this.burstTimer = null;
			this.isBurstActive = false;

			// the window kept the subscription regardless of the phase; from here on the phase owns it
			this.updateRealtimeMode();
		}

		stopInitBurst()
		{
			if (this.burstTimer !== null)
			{
				clearTimeout(this.burstTimer);
				this.burstTimer = null;
			}

			this.isBurstActive = false;
		}

		subscribeToWatch()
		{
			if (this.isWatchActive || !this.currentLocation.isRealtimeSupported())
			{
				return;
			}

			this.isWatchActive = true;
			// A session raised a moment ago has delivered nothing yet by definition, and judged by that
			// silence it would be dropped and raised again on the next iteration of the cycle, for ever.
			this.lastWatchPointAt = Date.now();
			this.currentLocation.subscribe(this.handleWatchPoint);
		}

		unsubscribeFromWatch()
		{
			if (!this.isWatchActive)
			{
				return;
			}

			this.isWatchActive = false;
			this.lastWatchPointAt = null;
			this.currentLocation.unsubscribe(this.handleWatchPoint);
		}

		/**
		 * Realtime points (init-burst and the transport mode) go into the same
		 * processPoint as the polled ones: there are no two parallel decision paths.
		 * @param {GeoResult} position
		 */
		handleWatchPoint(position)
		{
			if (!this.isRunning)
			{
				return;
			}

			// The only proof the native session is alive. Marked before the fix is judged: a stale or
			// rejected fix says nothing about the coordinates, and everything about the session.
			this.lastWatchPointAt = Date.now();

			const point = this.acceptPosition(position);

			if (point && !this.isActualized && this.isAccurate(point))
			{
				this.tryActualize(point);
			}
		}

		/**
		 * Brings the subsystem to a state a clean start is possible from: every latch is dropped,
		 * every unfinished wait is marked cancelled and the generation changes, so nothing started
		 * before the stop can influence the subsystem afterwards.
		 */
		stopTracking()
		{
			this.cycleGeneration += 1;
			this.cancelPendingWaits();

			this.isRunning = false;
			this.isStarting = false;
			this.isProcessing = false;
			this.startToken = null;
			this.processingToken = null;

			// The stop ends the stretch of tracking this trigger belonged to, and the link has nothing
			// to do with either reason for it - the app went away, or the work day is over. Left raised,
			// the trigger outlives its own stretch and is played by the first procedure of the next one.
			this.hasPendingOnlineTrigger = false;

			// The only place the queue is drained when the app leaves or the day closes. The order is all of
			// it: the tail before the drain (a point released later is missed), the drain before the resources
			// go back (a stop would cancel the send), the state last (the buffer dies with the JS context).
			try
			{
				this.flushTrackTail();
				this.sender.flush();
			}
			finally
			{
				this.releaseCycleResources();
			}

			this.geo.setLastPollTime(Date.now());
			this.markDirty();
			this.saveState();
		}

		/**
		 * @param {{ cancelled: boolean }} token
		 */
		async loadState(token)
		{
			let cached = null;
			try
			{
				// the native storage is read synchronously and can fail on its own, so the read is
				// under the same guard as the parsing of what it returns
				const result = Application.sharedStorage(SHARED_STORAGE_KEY).get(STATE_CACHE_KEY);
				cached = result ? JSON.parse(result) : null;
			}
			catch (error)
			{
				// unreadable or corrupted storage - start with an empty state
				cached = null;
			}

			if (cached)
			{
				// Apart from the state of the machine and read on any snapshot at all: the counter of the day is
				// just as meaningful in one whose machine status did not survive, and a fresh one there would give
				// out a second daily budget.
				this.budget.setState(cached);
			}

			if (cached && cached.status)
			{
				this.geo.setState(cached);

				// The cell of the entry is a function of its coordinate, so the coordinate alone is kept: stored as
				// two fields they could come back torn - a cell with nothing to measure the departure from,
				// released by nothing short of the close of the day.
				this.lastEnterPoint = cached.lastEnterPoint ?? null;
				this.lastEnterCoordKey = this.lastEnterPoint ? buildStayDedupKey(this.lastEnterPoint) : null;
			}

			// Not for the bound: the read of the outbox is synchronous, so nothing here can hang. What the
			// wrapper is for is the other half of the same helper - the guard that keeps a native storage
			// failure from leaving through the start procedure, and the record of the stage that failed.
			// The queue is diagnostics-and-retry, not a condition of tracking: a cycle is worth raising
			// without it.
			await this.awaitExternal(TelemetryStage.STATE_LOAD, () => this.sender.loadOutbox(), token);

			this.dirty = false;
		}

		saveState()
		{
			if (!this.dirty)
			{
				return;
			}

			const state = {
				...this.geo.getState(),
				lastEnterPoint: this.lastEnterPoint,
				// the budget owns no storage key: its pair and its counter ride in this very snapshot
				...this.budget.getState(),
			};

			// Outside the guard on purpose: the guard is there for a native storage that fails, and a
			// state that cannot be serialized at all is a defect of this code, not a failure of the
			// device. Swallowed here it would silence saving for good.
			const serialized = JSON.stringify(state);

			try
			{
				Application.sharedStorage(SHARED_STORAGE_KEY).set(STATE_CACHE_KEY, serialized);
			}
			catch (error)
			{
				// Nobody decides anything by the outcome of this write, and the read side already
				// begins with an empty state when the storage cannot be read. An exception raised here
				// travels into whoever called the stop instead - the work time store subscriber among
				// them, where it would cut the notification of every subscriber standing after it.
				return;
			}

			// Dropped only once the state is actually in the storage: the last write of a stop carries
			// the poll time the next start measures its pause against, and a write given up on silently
			// would have that start read a stale one and take the pause for hours of standing still.
			this.dirty = false;
		}

		markDirty()
		{
			this.dirty = true;
		}

		/**
		 * The leave mark belongs to the closure event, not to the machine state: it is stored
		 * apart, outlives resetState and a JS context restart, and is dropped when a new work
		 * day opens. Kept with the bookkeeping of the entry it would be wiped by the very reset it serves.
		 * @param {?object} params - pull command params of the closure
		 * @returns {string}
		 */
		buildClosureId(params)
		{
			const entityId = params?.entityId ?? null;

			if (entityId != null)
			{
				return `record:${entityId}`;
			}

			const now = new Date();
			const month = String(now.getMonth() + 1).padStart(2, '0');
			const day = String(now.getDate()).padStart(2, '0');

			return `day:${now.getFullYear()}-${month}-${day}`;
		}

		/**
		 * The native storage is read synchronously and can fail on its own, and a mark that cannot be
		 * read says nothing about the point. The two ways of being wrong are not worth the same: a
		 * leave point emitted twice is a duplicate, and duplicates are a cost this subsystem already
		 * carries, while a leave point never emitted leaves the route of the day unfinished for good -
		 * nothing later in the day emits it. So an unreadable mark is read as no mark at all.
		 * @param {string} closureId
		 * @returns {boolean}
		 */
		isLeaveEmitted(closureId)
		{
			try
			{
				return Application.sharedStorage(SHARED_STORAGE_KEY).get(LEAVE_EMITTED_KEY) === closureId;
			}
			catch (error)
			{
				return false;
			}
		}

		/**
		 * The mark is bookkeeping about a point that is already on its way, and the closure goes on
		 * without it: a write that failed must not take with it the state reset and the stop of the
		 * cycle that follow it in the handler.
		 * @param {string} closureId
		 */
		markLeaveEmitted(closureId)
		{
			try
			{
				Application.sharedStorage(SHARED_STORAGE_KEY).set(LEAVE_EMITTED_KEY, closureId);
			}
			catch (error)
			{
				// a repeated closure command is all the failed write leaves unguarded
			}
		}

		clearLeaveEmitted()
		{
			try
			{
				Application.sharedStorage(SHARED_STORAGE_KEY).set(LEAVE_EMITTED_KEY, '');
			}
			catch (error)
			{
				// the resume of the tracking a new work day rides on is what must not be lost here
			}
		}

		/**
		 * @param {?number} [generation] - the cycle generation this iteration belongs to
		 */
		async processPoint(generation = null)
		{
			if (this.isProcessing)
			{
				return;
			}

			if (!this.isWorkdayValidForTracking())
			{
				return;
			}

			this.isProcessing = true;
			const token = this.acquireToken();
			this.processingToken = token;
			const iterationGeneration = generation ?? token.generation;

			try
			{
				// A synchronization measured against the token of the fix cancels that token when it
				// does not fit its bound, and the position wait right below then answers NO_RESULT
				// without ever reaching the GPS - a point lost on every resynchronization of a slow link.
				const syncToken = this.acquireToken(iterationGeneration);

				try
				{
					await this.resyncWorkTimeIfStale(syncToken);
				}
				finally
				{
					this.releaseToken(syncToken);
				}

				if (!this.isWorkdayValidForTracking())
				{
					// the day ended on the server while the app was away, and the synchronization above
					// is how the cycle learned of it: the store subscription brings the tracking down
					this.telemetry.record(TelemetryStage.WORKDAY_STATE, TelemetryOutcome.SKIPPED, {
						generation: iterationGeneration,
					});

					return;
				}

				const position = await this.awaitExternal(
					TelemetryStage.POSITION,
					() => this.getPosition(),
					token,
				);

				if (position === NO_RESULT || !this.isCurrentStart(iterationGeneration, token))
				{
					// a fix that arrived after the deadline carries a stale time and would distort
					// the geometry more than its absence; a fix of a cancelled iteration never
					// reaches the machine or the outbox at all
					return;
				}

				if (position)
				{
					this.acceptPosition(position);
				}
				else
				{
					this.telemetry.record(TelemetryStage.POSITION, TelemetryOutcome.FAILED, {
						generation: iterationGeneration,
					});
				}
			}
			finally
			{
				this.releaseToken(token);

				if (this.processingToken === token)
				{
					this.isProcessing = false;
					this.processingToken = null;
				}
			}
		}

		/**
		 * The single entry point for fixes from all sources (init-burst, watch, polling):
		 * the freshness gate goes BEFORE the machine, so a cached fix from another place
		 * cannot produce a false LEAVE of the restored stay.
		 * @param {GeoResult} position
		 * @returns {?{ lat: number, lon: number, time: number, accuracyMeters: ?number, speed: ?number, bearing: ?number }}
		 * the accepted point, or null when the fix is stale or the work day is over
		 */
		acceptPosition(position)
		{
			// A day spent while still open brings nothing down by itself, so every fix would go on being
			// recorded against a day that is over. One guard and not three doors: two of them read the day
			// BEFORE a wait of up to POSITION_WAIT_TIMEOUT_MS. The native session is left up on purpose.
			if (!this.isWorkdayValidForTracking())
			{
				return null;
			}

			if (!this.isFresh(position))
			{
				// the age of a fix is judged here and nowhere else; a journal silent about it cannot tell
				// a track that is not being built from fixes that are being rejected
				this.telemetry.record(TelemetryStage.FIX_REJECTED, TelemetryOutcome.SKIPPED);

				return null;
			}

			const point = this.buildPoint(position);
			const events = this.geo.processPoint(point);

			for (const { event, point: eventPoint } of events)
			{
				this.dispatchCheckIn(event, eventPoint);
			}

			// Asked here and nowhere else, right behind the machine: the signal is the answer of a fix that
			// confirmed the stay, never of a timer, a stop or a boundary. The source of the fix makes no
			// difference - the start window after a return confirms a stay the way the poll does.
			if (this.geo.didLastFixConfirmStay())
			{
				this.confirmPresenceIfDue(point);
			}

			this.markDirty();
			this.updateRealtimeMode();
			this.reschedulePollIfSooner();

			return point;
		}

		/**
		 * One signal per interval from a confirmed stay, past everything that belongs to the points: the
		 * dispatch, the queue, the budget, the guard of the entry. The moment of the confirmation is
		 * advanced before the send and whatever it settles with: a lost signal is a lost interval, and
		 * a repeat any sooner would claim about the employee what the client did not observe. The send
		 * is not awaited - the cycle has nothing to do with its outcome, and never sees a rejection.
		 * @param {{ time: number }} point - the fix that confirmed the stay, its time by the clock of the device
		 */
		confirmPresenceIfDue(point)
		{
			if (!this.isPresenceSignalEnabled())
			{
				return;
			}

			const { anchorPoint, stayConfirmedAt } = this.geo.getState();

			if (anchorPoint === null)
			{
				return;
			}

			if (stayConfirmedAt === null)
			{
				// the snapshot of a build that kept no confirmation moment: the count starts from this fix
				this.geo.setStayConfirmedAt(point.time);

				return;
			}

			if (point.time - stayConfirmedAt < PRESENCE_SIGNAL_INTERVAL_MS)
			{
				return;
			}

			this.geo.setStayConfirmedAt(point.time);

			// the anchor and not the fix: a lone reading from indoors wanders tens of metres, and the
			// median of the window is what the server measures the geofence against
			void this.presenceSignal.send({ lat: anchorPoint.lat, lon: anchorPoint.lon, time: point.time });
		}

		/**
		 * The stretch accumulated since the last released point, resolved at a boundary its buffer does not
		 * survive: the close of the work day and the stop of the tracking. Without it the guarantee on the
		 * deviation breaks silently on every approach to a stop; the phase change the machine resolves itself.
		 */
		flushTrackTail()
		{
			for (const { event, point } of this.geo.flushTail())
			{
				this.dispatchCheckIn(event, point);
			}
		}

		/**
		 * Immediate position actualization at the session start: one MOVING_POINT per session goes out
		 * without waiting for the accumulation window of the queue, which is the whole of it. In a stay
		 * nothing is sent - the server knows the ENTER, and the LEAVE of the machine is the actualization.
		 * @param {{ lat: number, lon: number, time: number }} point
		 */
		tryActualize(point)
		{
			if (this.geo.getState().status === GeoState.STAY)
			{
				return;
			}

			this.isActualized = true;

			this.dispatchCheckIn(GeoEvent.MOVING_POINT, point, true);

			// the point went out past the simplification stage, so the stage is brought to it: left
			// behind, its anchor would measure the next vertex from a chord that is already stale
			this.geo.resetSimplifier(point);
			this.markDirty();
		}

		/**
		 * The governor of the source, and the phase is its whole criterion: the realtime watch is held for
		 * the entire phase of movement whatever the speed, a stay is served by the rare poll. The source
		 * moves only after PHASE_SWITCH_CONFIRM_SEC - a drifting fix would drop and re-raise the session.
		 */
		updateRealtimeMode()
		{
			const phase = this.geo.getState().status;
			const now = Date.now();

			if (phase !== this.heldPhase)
			{
				this.heldPhase = phase;
				this.phaseHeldSince = now;
			}

			if (this.isBurstActive)
			{
				return;
			}

			const shouldStream = phase !== GeoState.STAY;

			if (shouldStream === this.isWatchActive)
			{
				if (shouldStream && this.hasStreamGoneSilent(now))
				{
					this.reraiseWatch();
				}

				return;
			}

			if ((now - this.phaseHeldSince) / 1000 < PHASE_SWITCH_CONFIRM_SEC)
			{
				return;
			}

			if (shouldStream)
			{
				this.subscribeToWatch();
			}
			else
			{
				this.unsubscribeFromWatch();
			}
		}

		/**
		 * The subscription is held by a flag of this class, dropped by the unsubscribe alone: a native
		 * session that died under a raised flag is a stream that never comes back, because subscribeToWatch
		 * is turned away by that very flag. Silence longer than a live session can produce says it is gone.
		 * @param {number} now
		 * @returns {boolean}
		 */
		hasStreamGoneSilent(now)
		{
			return this.lastWatchPointAt !== null
				&& (now - this.lastWatchPointAt) / 1000 >= WATCH_SILENCE_MAX_SEC;
		}

		/**
		 * The way back that asks nothing of the stream: the subscription is given back to its owner and
		 * taken again, so the count of subscribers goes through zero and the owner raises a native session
		 * anew. Nothing lighter would do - the owner deduplicates a repeated subscribe of the same handler.
		 */
		reraiseWatch()
		{
			this.unsubscribeFromWatch();
			this.subscribeToWatch();
		}

		/**
		 * @param {GeoResult} position
		 * @returns {{ lat: number, lon: number, time: number, accuracyMeters: ?number, speed: ?number, bearing: ?number }}
		 */
		buildPoint(position)
		{
			return {
				lat: position.latitude,
				lon: position.longitude,
				time: position.timestamp ?? Date.now(),
				accuracyMeters: position.accuracyMeters ?? null,
				speed: position.speed ?? null,
				bearing: position.bearing ?? null,
			};
		}

		/**
		 * @param {GeoResult} position
		 * @returns {boolean}
		 */
		isFresh(position)
		{
			if (position.timestamp == null)
			{
				// no native fix time: nothing to judge the freshness by
				return true;
			}

			return (Date.now() - position.timestamp) / 1000 <= FIX_MAX_AGE_SEC;
		}

		/**
		 * @param {{ accuracyMeters: ?number }} point
		 * @returns {boolean}
		 */
		isAccurate(point)
		{
			return point.accuracyMeters != null
				&& point.accuracyMeters <= ACTUALIZE_ACCURACY_LIMIT_METERS;
		}

		// the two fields of the guard of the entry are one record and are released together
		releaseEntryGuard()
		{
			this.lastEnterCoordKey = null;
			this.lastEnterPoint = null;
		}

		/**
		 * The repeated entry into the same stay is cut off by the coordinate of the entry already sent and
		 * not by the kind of the event sent right before it: the point of the approach to the stop is
		 * released ahead of the entry and must not take the guard down. A point past the threshold does.
		 * @param {string} event
		 * @param {{ lat: number, lon: number, time: number, accuracyMeters?: ?number }} point
		 * @param {boolean} [immediate] - sends past the accumulation window, for a point whose whole
		 *     value is in arriving now; the boundaries of an interval are exempted by their own kind
		 */
		dispatchCheckIn(event, point, immediate = false)
		{
			// The single place every released point converges in, and the count of the day is taken here for
			// that reason. Ahead of the cut-off below and not after it: the events of a stay spend nothing
			// anyway, and on the path of a repeated entry this call is literally the first action taken.
			this.budget.onPointReleased(event);

			if (event === GeoEvent.ENTER)
			{
				const coordKey = buildStayDedupKey(point);

				if (this.lastEnterCoordKey === coordKey)
				{
					return;
				}

				this.lastEnterCoordKey = coordKey;
				this.lastEnterPoint = { lat: point.lat, lon: point.lon };
			}

			if (event === GeoEvent.LEAVE)
			{
				// the departure releases the stay: a return to the same place is an entry of its own
				this.releaseEntryGuard();
			}

			if (event === GeoEvent.MOVING_POINT && this.lastEnterPoint !== null)
			{
				// A manual check-in hands the phase back to movement without a departure, so the guard outlives
				// the stay it was raised for. What says the employee actually left is the distance to the entry,
				// and a displacement smaller than the uncertainty of the fix says nothing at all.
				const distanceFromEntry = getDistance(this.lastEnterPoint, point);

				if (distanceFromEntry > THRESHOLDS.LEAVE_DISTANCE_METERS
					&& distanceFromEntry > (point.accuracyMeters ?? 0))
				{
					this.releaseEntryGuard();
				}
			}

			const checkIn = {
				entityType: CheckInTypeEnum.AUTOMATIC.getValue(),
				latitude: roundSentCoord(point.lat),
				longitude: roundSentCoord(point.lon),
				dateCreate: Math.floor(point.time / 1000),
				description: event,
			};

			if (event === GeoEvent.ENTER || event === GeoEvent.LEAVE || immediate)
			{
				// the boundaries the route is cut into intervals at: held back by the accumulation
				// window one would arrive behind the points of the interval it opens or closes
				this.sender.sendNow(checkIn);
			}
			else
			{
				this.sender.send(checkIn);
			}
		}

		/**
		 * The grid is measured from the start of an iteration, not from its end: the waits of one take tens
		 * of seconds, and an interval laid on top would make the real period the sum of both. What is left
		 * of the interval is the next wait, floored at POLL_MIN_GAP_MS, a floor never above the interval.
		 * @param {?number} [startedAt] - when the iteration scheduling this one began; the raise of the
		 * cycle has no previous iteration and waits the whole interval
		 */
		scheduleNext(startedAt = null)
		{
			if (!this.isRunning)
			{
				return;
			}

			const activeGeneration = this.cycleGeneration;
			const interval = this.geo.getPollingInterval();
			const spent = startedAt === null ? 0 : Date.now() - startedAt;
			const delay = Math.max(interval - spent, Math.min(POLL_MIN_GAP_MS, interval));

			this.nextPollAt = Date.now() + delay;
			this.timer = setTimeout(async () => {
				if (activeGeneration !== this.cycleGeneration)
				{
					return;
				}

				const iterationStartedAt = Date.now();

				try
				{
					// The governor of the source is asked by the cycle and not by a fix alone: every other way into
					// it leads through the stream itself, so a session that stopped delivering would close the only
					// door out of its own failure. The cycle has a timer of its own and runs whatever the polls bring.
					this.updateRealtimeMode();

					await this.processPoint(activeGeneration);

					if (activeGeneration !== this.cycleGeneration)
					{
						return;
					}

					this.geo.setLastPollTime(Date.now());
					this.markDirty();
					this.saveState();
				}
				catch (error)
				{
					// an iteration that threw must not take the cycle with it: nothing else schedules
					// the next one, so the subsystem would stay running with no polling behind it
					this.telemetry.record(TelemetryStage.CYCLE, TelemetryOutcome.FAILED, {
						generation: activeGeneration,
					});
				}
				finally
				{
					if (activeGeneration === this.cycleGeneration)
					{
						this.scheduleNext(iterationStartedAt);
					}
				}
			}, delay);
		}

		/**
		 * The rhythm a phase asks for is read when the next poll is scheduled and never afterwards, so a
		 * fix changing it does not shorten a wait already running - a departure under examination is that
		 * case. Only towards a sooner poll, and never from inside an iteration: that is a second cycle.
		 */
		reschedulePollIfSooner()
		{
			if (this.isProcessing || this.timer === null)
			{
				return;
			}

			if (Date.now() + this.geo.getPollingInterval() >= this.nextPollAt)
			{
				return;
			}

			clearTimeout(this.timer);
			this.timer = null;
			this.scheduleNext();
		}

		/**
		 * @returns {Promise<GeoResult|null>}
		 */
		async getPosition()
		{
			return this.currentLocation.getPosition();
		}
	}

	// the bounded wait itself lives in stafftrack/check-in-v3/deadline; it is re-exported here
	// for the callers that already read it off this module
	module.exports = {
		AutoCheckIn,
		withDeadline,
		createCancellationToken,
		NO_RESULT,
		CancelReason,
		SyncVerdict,
		EXTERNAL_WAIT_TIMEOUT_MS,
		POSITION_WAIT_TIMEOUT_MS,
		POLL_MIN_GAP_MS,
		START_ATTEMPTS,
		PHASE_SWITCH_CONFIRM_SEC,
		PRESENCE_SIGNAL_INTERVAL_MS,
	};
});
