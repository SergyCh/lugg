/**
 * @module stafftrack/check-in-v3/auto-check-in
 */
jn.define('stafftrack/check-in-v3/auto-check-in', (require, exports, module) => {
	const { Feature } = require('feature');
	const { Tourist } = require('tourist');
	const { CheckInSender } = require('stafftrack/check-in-v3/auto-check-in/check-in-sender');
	const { GeoStateMachine, GeoEvent, GeoState, THRESHOLDS } = require('stafftrack/check-in-v3/auto-check-in/geo-state-machine');
	const { SHARED_STORAGE_KEY } = require('stafftrack/check-in-v3/auto-check-in/const');
	const {
		TrackingTelemetry,
		TelemetryStage,
		TelemetryOutcome,
	} = require('stafftrack/check-in-v3/auto-check-in/telemetry');
	const { CurrentLocation } = require('stafftrack/check-in-v3/current-location');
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
	const store = require('statemanager/redux/store');

	let selectIsWorkTimeOpened;
	let selectIsExpired;
	let fetchWorkTimeStatus;
	let subscribeToPullEvent;
	try
	{
		({
			selectIsOpened: selectIsWorkTimeOpened,
			selectIsExpired,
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

	const COORD_PRECISION = 4;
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
	const ACTUALIZE_FLUSH_DELAY_SEC = 3;
	const FIX_MAX_AGE_SEC = 60;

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

	// A stop that arrives once the conditions have already been checked ends the attempts without any
	// stage of them having failed. Told apart from a stage verdict, so the journal does not report a
	// stop as preconditions that never passed.
	const START_CANCELLED = Symbol('check-in-v3:start-cancelled');

	function roundCoord(value)
	{
		const factor = 10 ** COORD_PRECISION;

		return Math.round(value * factor) / factor;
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
			this.geo = new GeoStateMachine();
			this.currentLocation = CurrentLocation.getInstance();
			this.timer = null;
			this.burstTimer = null;
			this.actualizeFlushTimer = null;
			this.isRunning = false;
			this.isStarting = false;
			this.isProcessing = false;
			this.isBurstActive = false;
			this.isWatchActive = false;
			this.isActualized = false;
			this.previousObservedSpeed = null;
			this.dirty = false;
			this.cycleGeneration = 0;
			this.startToken = null;
			this.processingToken = null;
			this.pendingTokens = new Set();
			this.hasPendingOnlineTrigger = false;
			this.settingsRead = null;
			this.lastWorkTimeSyncAt = 0;
			this.lastSentEvent = null;
			this.lastSentCoordKey = null;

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

		handleManualCheckIn()
		{
			if (this.geo.getState().status === GeoState.STAY)
			{
				this.geo.resetState();

				// prevent MOVING_POINT after cache reset
				const { lastSentPoint } = this.geo.getState();
				if (lastSentPoint)
				{
					this.geo.updateLastSentPoint({ ...lastSentPoint, time: Date.now() });
				}

				this.lastSentEvent = null;
				this.lastSentCoordKey = null;
				this.markDirty();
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

			this.geo.resetState();
			this.lastSentEvent = null;
			this.lastSentCoordKey = null;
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

			let isWorkTimeStateActionable = true;

			if (shouldSyncWorkTimeStatus)
			{
				isWorkTimeStateActionable = await this.syncWorkTimeStatus(token);
			}

			if (!this.isWorkdayValidForTracking())
			{
				// The store does not change between the attempts of one procedure - unless the
				// synchronization that feeds it is what went unanswered.
				return { stage: TelemetryStage.WORKDAY_STATE, isFinal: !token.hasUnansweredWait };
			}

			if (isWorkTimeStateActionable)
			{
				return null;
			}

			// The store says the day is open and nothing that reached the server confirmed it: the ask
			// was refused by it, expired against its bound, or was cancelled outright. A closure that
			// happens while the app is away reaches the store by notification, and a notification that
			// was lost reads exactly like a day still running - the GPS is not turned on for that. A
			// resume needs no confirmation, the store transition it rides is one; and a single ask that
			// went unanswered is not yet a server out of reach, which is what the attempts tell apart.
			return { stage: TelemetryStage.WORKTIME_SYNC, isFinal: false };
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
		 * @returns {Promise<boolean>} whether the stored state of the work day may be acted upon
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
				return true;
			}

			if (action === NO_RESULT || !isRequestRefusedOffline(action))
			{
				return false;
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

			return true;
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
					this.lastSentEvent = null;
					this.lastSentCoordKey = null;
					this.markDirty();
					this.saveState();
				}
				else
				{
					this.geo.compensatePause(pauseMs);
					this.markDirty();
				}
			}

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
			this.clearActualizeFlushTimer();
			this.unsubscribeFromWatch();

			if (this.timer !== null)
			{
				clearTimeout(this.timer);
				this.timer = null;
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

			const lastKnownSpeed = this.geo.getLastObservedSpeed();

			if (lastKnownSpeed == null || lastKnownSpeed < THRESHOLDS.NOT_ON_FOOT_SPEED_MS)
			{
				// on foot or standing: back to the regular 30/60 s polling
				this.unsubscribeFromWatch();
			}
			// not on foot: the watch subscription stays (transport mode)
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

		clearActualizeFlushTimer()
		{
			if (this.actualizeFlushTimer !== null)
			{
				clearTimeout(this.actualizeFlushTimer);
				this.actualizeFlushTimer = null;
			}
		}

		subscribeToWatch()
		{
			if (this.isWatchActive || !this.currentLocation.isRealtimeSupported())
			{
				return;
			}

			this.isWatchActive = true;
			this.currentLocation.subscribe(this.handleWatchPoint);
		}

		unsubscribeFromWatch()
		{
			if (!this.isWatchActive)
			{
				return;
			}

			this.isWatchActive = false;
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
			this.releaseCycleResources();

			this.isRunning = false;
			this.isStarting = false;
			this.isProcessing = false;
			this.startToken = null;
			this.processingToken = null;

			// The stop ends the stretch of tracking this trigger belonged to, and the link has nothing
			// to do with either reason for it - the app went away, or the work day is over. Left raised,
			// the trigger outlives its own stretch and is played by the first procedure of the next one.
			this.hasPendingOnlineTrigger = false;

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

			if (cached && cached.status)
			{
				this.geo.setState(cached);
				this.lastSentEvent = cached.lastSentEvent || null;
				this.lastSentCoordKey = cached.lastSentCoordKey || null;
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
				lastSentEvent: this.lastSentEvent,
				lastSentCoordKey: this.lastSentCoordKey,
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
		 * day opens. Kept next to the sent-event bookkeeping it would be wiped by the very
		 * reset that runs three lines below the guard it serves.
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
		 * the accepted point, or null when the fix is stale
		 */
		acceptPosition(position)
		{
			if (!this.isFresh(position))
			{
				return null;
			}

			const point = this.buildPoint(position);
			const events = this.geo.processPoint(point);

			for (const { event, point: eventPoint } of events)
			{
				this.dispatchCheckIn(event, eventPoint);
			}

			this.markDirty();
			this.updateRealtimeMode();

			return point;
		}

		/**
		 * Immediate position actualization at the session start: one MOVING_POINT
		 * is enqueued and flushed by the first machine event or by a short timer.
		 * In a stay the server already knows the ENTER, so nothing is sent:
		 * the LEAVE emitted by the machine itself is the actualization then.
		 * @param {{ lat: number, lon: number, time: number }} point
		 */
		tryActualize(point)
		{
			if (this.geo.getState().status === GeoState.STAY)
			{
				return;
			}

			this.isActualized = true;

			// lastSentPoint is updated inside (the machine minute countdown starts
			// from the actualization), the flush is deferred to batch it
			// with the machine events of the first fixes
			this.dispatchCheckIn(GeoEvent.MOVING_POINT, point, { deferFlush: true });
			this.markDirty();

			this.actualizeFlushTimer = setTimeout(() => {
				this.actualizeFlushTimer = null;
				this.sender.flush();
			}, ACTUALIZE_FLUSH_DELAY_SEC * 1000);
		}

		/**
		 * The "not on foot" governor: the observed speed (native, or derived
		 * from consecutive points) at or above NOT_ON_FOOT_SPEED_MS for two
		 * consecutive points enables the realtime watch; a drop below the threshold
		 * or a stay disables it. During the init-burst the subscription
		 * is managed by the burst window itself.
		 */
		updateRealtimeMode()
		{
			const observedSpeed = this.geo.getLastObservedSpeed();
			const wasNotOnFoot = this.previousObservedSpeed != null
				&& this.previousObservedSpeed >= THRESHOLDS.NOT_ON_FOOT_SPEED_MS;
			this.previousObservedSpeed = observedSpeed;

			if (this.isBurstActive)
			{
				return;
			}

			const isNotOnFoot = observedSpeed != null && observedSpeed >= THRESHOLDS.NOT_ON_FOOT_SPEED_MS;
			const isStay = this.geo.getState().status === GeoState.STAY;

			if (isStay || !isNotOnFoot)
			{
				this.unsubscribeFromWatch();
			}
			else if (wasNotOnFoot)
			{
				this.subscribeToWatch();
			}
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
				&& point.accuracyMeters <= THRESHOLDS.ACCURACY_TRUST_SINGLE_METERS;
		}

		dispatchCheckIn(event, point, { deferFlush = false } = {})
		{
			const coordKey = `${roundCoord(point.lat)}:${roundCoord(point.lon)}`;

			if (
				event === GeoEvent.ENTER
				&& this.lastSentEvent === GeoEvent.ENTER
				&& this.lastSentCoordKey === coordKey
			)
			{
				return;
			}

			this.lastSentEvent = event;
			this.lastSentCoordKey = coordKey;
			if (event === GeoEvent.MOVING_POINT)
			{
				this.geo.updateLastSentPoint(point);
			}

			const checkIn = {
				entityType: CheckInTypeEnum.AUTOMATIC.getValue(),
				latitude: roundCoord(point.lat),
				longitude: roundCoord(point.lon),
				dateCreate: Math.floor(point.time / 1000),
				description: event,
			};

			if (deferFlush)
			{
				this.sender.enqueue(checkIn);
			}
			else
			{
				this.sender.send(checkIn);
			}
		}

		scheduleNext()
		{
			if (!this.isRunning)
			{
				return;
			}

			const activeGeneration = this.cycleGeneration;
			const interval = this.geo.getPollingInterval();

			this.timer = setTimeout(async () => {
				if (activeGeneration !== this.cycleGeneration)
				{
					return;
				}

				try
				{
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
						this.scheduleNext();
					}
				}
			}, interval);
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
		EXTERNAL_WAIT_TIMEOUT_MS,
		POSITION_WAIT_TIMEOUT_MS,
		START_ATTEMPTS,
	};
});
