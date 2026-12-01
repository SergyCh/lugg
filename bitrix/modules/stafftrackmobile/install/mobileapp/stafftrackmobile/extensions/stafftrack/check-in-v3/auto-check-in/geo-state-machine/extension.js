/**
 * @module stafftrack/check-in-v3/auto-check-in/geo-state-machine
 */
jn.define('stafftrack/check-in-v3/auto-check-in/geo-state-machine', (require, exports, module) => {

	const { Geo } = require('utils/geo');
	const { TrackSimplifier } = require('stafftrack/check-in-v3/auto-check-in/track-simplifier');
	const { TelemetryStage, TelemetryOutcome } = require('stafftrack/check-in-v3/auto-check-in/telemetry');

	function getDistance(p1, p2)
	{
		return Geo.getHaversineDistanceInMeters(p1.lat, p1.lon, p2.lat, p2.lon);
	}

	function calculateMedian(points)
	{
		const lats = points.map((p) => p.lat).sort((a, b) => a - b);
		const lons = points.map((p) => p.lon).sort((a, b) => a - b);
		const mid = Math.floor(points.length / 2);
		const isOdd = points.length % 2 === 1;

		return {
			lat: isOdd ? lats[mid] : (lats[mid - 1] + lats[mid]) / 2,
			lon: isOdd ? lons[mid] : (lons[mid - 1] + lons[mid]) / 2,
		};
	}

	/**
	 * The radius stillness is judged by, following the accuracy the receiver declares because it has to
	 * sit through the noise of that receiver, and bounded from above all the same. One radius and not
	 * two: measured by different numbers, entry and departure disagree and a long stay comes out cut in
	 * several.
	 * @param {{ accuracyMeters?: ?number }} point
	 * @returns {number} meters
	 */
	function stillRadiusMeters(point)
	{
		return Math.max(
			THRESHOLDS.STAY_STILL_RADIUS_METERS,
			Math.min(
				THRESHOLDS.STILL_RADIUS_MAX_METERS,
				THRESHOLDS.STILL_RADIUS_ACCURACY_FACTOR * (point.accuracyMeters ?? 0),
			),
		);
	}

	const GeoState = Object.freeze({
		STAY: 'STAY',
		MOVING: 'MOVING',
	});

	const GeoEvent = Object.freeze({
		ENTER: 'ENTER',
		LEAVE: 'LEAVE',
		MOVING_POINT: 'MOVING_POINT',
	});

	const THRESHOLDS = Object.freeze({
		// A filter of a physically impossible displacement and not a ceiling of speed: the reference point
		// moves with the rejected fixes too, so a lower threshold would reject not an outlier but a whole
		// leg travelled at a steady speed above it.
		GPS_JUMP_SPEED_MS: 200 / 3.6,
		// Speed is a derivative, and the shorter the interval the smaller the displacement it takes to
		// pass the threshold: at 0.2 s the 55 m/s fit into 11 m, which is the ordinary noise of a
		// receiver. Doubled fixes do occur, while the regular interval of the source is a second.
		GPS_JUMP_MIN_INTERVAL_SEC: 1,
		// The excursion gate under the physical bound above: a receiver throws ONE fix tens of metres
		// aside and comes back on the next reading - 10.4 m/s on the walk the defect was filed on, five
		// times under GPS_JUMP_SPEED_MS - and on a sparse stream the deviation rule of the stage draws
		// the tooth as a corner. No bare speed may cut it (a bicycle is honestly faster than the spike
		// of a walk), so the criterion is the pattern: the leg out anomalous against the pace of its own
		// window, the leg back returning, and an ordinary leg once the excursion is removed. Recognizing
		// the pattern needs the NEXT fix, so a suspect is held for exactly one fix and a suspicion never
		// rejects by itself - the hold is its whole price, and the outbox window absorbs it.
		//
		// The floor is what the pattern cannot vouch below: a dead end entered at a run - a leg out
		// faster than the walk around it, a leg back that covers it, a detour the direct way never
		// took - matches every rule of the verdict on a way actually walked, and no point of it was
		// ever removed before this gate existed. What tells the manoeuvre from the tooth is length
		// alone. An honest way is handed over in steps - a fix every 10 m of it
		// (WATCH_DISTANCE_FILTER_METERS of check-in-v3/current-location), a vertex from 20 m of
		// deviation (DEVIATION_BASE_METERS of the stage) - so one leg holds at most two steps of the
		// coarser grid: one delivery does get coalesced (doubled fixes and missed beats are ordinary
		// on the stream), three do not vanish together. Twice the corridor plus half a delivery step
		// of wobble; deliberately just over the 40 m band the rest of the mechanics absorbs anyway
		// (DEVIATION_COARSE_CAP_METERS of the stage, FOLD_BAND_METERS of the map) - below the floor
		// the excursion is at worst the noise every reader is already built to carry, above it the
		// leg was not travelled in one piece. The excursion of the field day measures 72.6 m.
		SPIKE_EXCURSION_MIN_METERS: 45,
		// The ceiling of a leg the pattern may be read from, on either side of the suspect: tied to
		// TIME_CEILING_SEC of the stage - longer than that a leg is a stretch of the route, not an
		// outlier, and a "return" after it proves nothing about what was not observed in between.
		SPIKE_LEG_MAX_SEC: 60,
		// How far over the pace of the window a leg falls under suspicion. An honest change of pace
		// between two neighbouring legs - a car pulling out of a jam - stays under threefold, the
		// excursion measured on the field day was sevenfold; a suspicion costs one fix of delay and not
		// a rejection, so the ratio errs on the low side.
		SPIKE_PACE_RATIO: 3,
		// The walking pace, and the slowest window the gate consents to judge by. A window slower than a
		// walk is not moving, and a drift near a stop carries no pace an excursion could be anomalous
		// AGAINST: measured on it, the first honest leg out of a pause reads as the anomaly. Below the
		// floor the gate is silent rather than inventive; at the floor and above, the bar starts at
		// 4.2 m/s - over anything on foot, under every excursion the tooth of the defect is drawn by.
		SPIKE_PACE_FLOOR_MS: 1.4,
		// The leg back has to cover at least half the leg out: an anomalous leg that ends in a stop is a
		// vehicle braking, and it keeps its point.
		SPIKE_RETURN_MIN_FRACTION: 0.5,
		// Out-and-back against the direct way. The sharpest honest corner is under two (a right angle
		// makes 1.4), the excursion of the field day measured sixteen: the way through it is a detour
		// the trajectory never took.
		SPIKE_DETOUR_MIN_RATIO: 3,
		// The window of the median and the legs it arms on. A median of five survives one polluted leg;
		// under three legs the gate is silent - a machine fresh from a restore must not reject on a
		// context it does not have, and the excursion of a walk arrives with the window long armed.
		SPIKE_PACE_SAMPLE: 5,
		SPIKE_PACE_MIN_LEGS: 3,
		LEAVE_DISTANCE_METERS: 20,
		LEAVE_SPEED_MS: 15 / 3.6,
		// Derived from the behaviour it replaces: the interval of the stay phase is POLL_STAY_MS, so the
		// third point of a run used to arrive two intervals after the first one. The observed time of the
		// confirmation does not change, and it no longer depends on the rate of the source.
		LEAVE_CONFIRM_SEC: 120,
		// A receiver declares about one and a half sigma of its error, so four times it is about six: a
		// fix that far out is not the noise of a standing employee. Must stay strictly wider than the
		// three sigma of the stillness radius: it overrides a window, so it must never fire on drift.
		UNAMBIGUOUS_ACCURACY_FACTOR: 4,
		POLL_MOVING_MS: 30_000,
		POLL_STAY_MS: 60_000,
		// The rhythm of a stay with a departure under examination, bounded by the window that settles it.
		// The fixes of the examination are the whole resolution the first stretch of the drive is drawn
		// at, and it can be redrawn from nothing else: an examination of 46 s is fifteen fixes here.
		POLL_LEAVE_CONFIRM_MS: 3000,
		STAY_STILL_RADIUS_METERS: 25,
		// The declared accuracy is about one and a half sigma, so twice it is about three: below that a
		// fix of the noise alone leaves the radius often enough that the window of a standing employee
		// never matures.
		STILL_RADIUS_ACCURACY_FACTOR: 2,
		// Derived from STAY_CONFIRM_SEC below: 60 s x 1 m/s, a metre a second being well under a walking
		// pace. Wider than this the radius would call stillness a displacement only movement produces.
		// Recomputed together with STAY_CONFIRM_SEC, or the window stops telling a walk from a stop.
		STILL_RADIUS_MAX_METERS: 60,
		// How long the employee may go unread inside the radius before the stillness window starts over.
		// Two seconds is a second reading in a row at the full rate and one look of the movement poll
		// grid; one reading more files a walking shift under a 40 m receiver as a stay for a quarter of it.
		STILL_STRAY_SEC: 2,
		STAY_CONFIRM_SEC: 60,
		// The guarantee the route carries where the geometry has nothing to say: a leg straight enough to
		// release no vertex still gets a point this often. Never slacker than the time ceiling of the
		// stage, or it never comes due; kept here because the countdown has to live in the persisted state.
		MOVING_POINT_MAX_GAP_SEC: 60,
		// Derived from STAY_CONFIRM_SEC and the rate of the source: the window holds about 60 points at
		// the full rate of 1 Hz and this is a twofold margin. Recomputed whenever either of them changes,
		// or an emergency memory bound becomes the rule the points of the median are chosen by.
		STILL_SAMPLE_MAX: 120,
		// The same bound and for the same reason as STILL_SAMPLE_MAX, over the other window: an
		// examination never outlives LEAVE_CONFIRM_SEC, so it holds about 120 fixes at the full rate and
		// this is a twofold margin. Recomputed together with the confirmation window.
		LEAVE_SAMPLE_MAX: 240,
		STILL_GAP_MAX_SEC: 300,
	});

	/**
	 * @class GeoStateMachine
	 */
	class GeoStateMachine
	{
		/**
		 * The stage of trajectory simplification is a co-author, not a subsystem of its own: the machine
		 * only knows the shape of its calls. Both members of props are optional - without the journal the
		 * machine works silently, and without the reader of the daily budget the coarsening is 1.
		 * @param {{
		 *     telemetry: ?{ record: function(string, string): void },
		 *     getCoarsening: ?function(): number,
		 * }} [props]
		 */
		constructor(props = {})
		{
			this.telemetry = props.telemetry ?? null;
			this.getCoarsening = props.getCoarsening ?? null;
			this.simplifier = new TrackSimplifier({ telemetry: this.telemetry });
			this.state = this.#buildDefaultState();
			this.stillSample = [];
			// The fixes of the maturing stillness window, waiting for it to be settled one way or the
			// other. Not the sample above: that one may forget its oldest element, which costs the
			// coordinate of one ENTER, while forgetting one of these costs a stretch of the route.
			this.heldFixes = [];
			// The way covered while the question of a departure is open. The two holds never share a fix -
			// the stillness window matures in the phase of movement and this one runs inside a stay - so a
			// fix waits for one answer or the other and never for both.
			this.leaveSample = [];
			// How long it has been since the employee was last read inside the radius of the current
			// window, dropped by every fix that finds them there again. Volatile like the holds and for
			// the same reason: it is counted over their fixes and means nothing without them.
			this.strayRunMs = 0;
			// The fix held while the question of an excursion is open - the next fix settles it one way
			// or the other, so the hold is never deeper than one. Volatile like the holds above: at a
			// boundary it goes out with the tail, and a restore starts without it.
			this.spikeSuspect = null;
			// The pace of the recent legs between accepted fixes, the context an excursion is anomalous
			// against. Volatile and wiped at every change of phase: the pace of the approach says
			// nothing about the leg that leaves a stay, and an unarmed gate rejects nothing.
			this.paceSample = [];
			// The fix handed to the current processPoint() and whether it found the employee at the anchor
			// of a stay - the answer of didLastFixConfirmStay(). Volatile like the holds: the verdict is
			// about one call, and a restored context has not seen the fix it would be about.
			this.entryFix = null;
			this.lastFixConfirmedStay = false;
		}

		getState()
		{
			return this.state;
		}

		setState(state)
		{
			this.state = { ...this.#buildDefaultState(), ...state };
			this.#resetSimplifier();
		}

		resetState()
		{
			this.state = this.#buildDefaultState();
			this.#resetSimplifier();
		}

		/**
		 * A point sent past the stage (the immediate actualization at the start of a session) leaves its
		 * anchor behind the point actually sent, and the next vertex would then be measured from a chord
		 * that starts where the employee no longer is.
		 * @param {{ lat: number, lon: number, time: number, accuracyMeters?: ?number }} point
		 */
		resetSimplifier(point)
		{
			this.#markRoutePoint(point);
			this.#resetSimplifier(point);
		}

		/**
		 * The countdown of the guarantee measures the hole in the ROUTE, so it moves with every point the
		 * route gets and not with the releases of the geometry alone: without the departure that ends a
		 * stay, a leg would be charged for the silence of that stay and come out of it already overdue.
		 * @param {{ time: number }} point
		 */
		#markRoutePoint(point)
		{
			this.state.lastReleasedPointTime = point.time;
		}

		/**
		 * The tail accumulated since the last released point, at a boundary the buffer of the stage does
		 * not survive: the close of the work day and the stop of the tracking. The fixes held back by a
		 * window that never got its answer go out with it - there is no answer left to wait for.
		 * @returns {Array<{ event: string, point: { lat: number, lon: number, time: number } }>}
		 */
		flushTail()
		{
			return [
				...this.#releaseSpikeSuspect(),
				...this.#releaseHeldFixes(),
				...this.#toMovingPointEvents(this.simplifier.flush()),
			];
		}

		/**
		 * @param {{ lat: number, lon: number, time: number, accuracyMeters?: ?number, speed?: ?number, bearing?: ?number }} currentPoint
		 * @returns {Array<{ event: string, point: { lat: number, lon: number, time: number } }>}
		 */
		processPoint(currentPoint)
		{
			// the verdict of the previous call goes before the fix is judged: a fix refused below or held
			// for the next one confirms nothing, and must not be answered for by the one before it
			this.entryFix = currentPoint;
			this.lastFixConfirmedStay = false;

			const isGpsJump = this.#shouldRejectAsGpsJump(currentPoint);

			// The reference point of the check moves with every fix that reached the machine, the rejected
			// ones included: measured against a position the receiver has already left, a single outlier
			// would block the acceptance of everything after it.
			this.state.jumpRefPoint = this.#toPlainPoint(currentPoint);

			if (isGpsJump)
			{
				// the reference point above is the only field an outlier is allowed to touch: it reaches
				// neither the stay, nor the buffer of the simplification stage
				this.telemetry?.record(TelemetryStage.FIX_REJECTED, TelemetryOutcome.DROPPED);

				return [];
			}

			return this.#screenForSpike(currentPoint);
		}

		/**
		 * The delayed half of the credibility check, for the excursions the physical bound above is blind
		 * to: a spike is only recognizable by the fix AFTER it, so a suspect leg waits here for exactly
		 * one fix. An admitted fix is dated by its own time, so nothing downstream can tell the hold ever
		 * happened - the decisions merely arrive one fix later on the legs already under suspicion.
		 * @returns {Array<{ event: string, point: { lat: number, lon: number, time: number } }>}
		 */
		#screenForSpike(currentPoint)
		{
			const suspect = this.spikeSuspect;
			this.spikeSuspect = null;

			if (suspect === null)
			{
				return this.#admitOrHold(currentPoint);
			}

			if (this.#isConfirmedSpike(suspect, currentPoint))
			{
				// the journal entry is the one of the bound above: both are displacements no movement
				// produced, told apart by the pattern and not by the consequence
				this.telemetry?.record(TelemetryStage.FIX_REJECTED, TelemetryOutcome.DROPPED);

				// the reference of the suspicion never moved, so the returning fix is measured against
				// the last accepted one, the way it would be had the excursion never arrived
				return this.#admitOrHold(currentPoint);
			}

			// the excursion did not come back: the leg was honest and goes out first, in the order it
			// was observed in
			return [...this.#admitPoint(suspect), ...this.#admitOrHold(currentPoint)];
		}

		#admitOrHold(currentPoint)
		{
			if (this.#isSpikeSuspect(currentPoint))
			{
				this.spikeSuspect = currentPoint;

				return [];
			}

			return this.#admitPoint(currentPoint);
		}

		/**
		 * The fix is credible and enters the machine: everything below the credibility checks - the stay,
		 * the windows, the stage - starts here and nowhere else.
		 * @returns {Array<{ event: string, point: { lat: number, lon: number, time: number } }>}
		 */
		#admitPoint(currentPoint)
		{
			this.#samplePace(currentPoint);

			const previousPoint = this.state.lastReceivedPoint;
			this.state.lastReceivedPoint = currentPoint;

			if (this.state.status === GeoState.STAY)
			{
				return this.#processStayPoint(currentPoint);
			}

			return this.#processMovingPoint(currentPoint, previousPoint);
		}

		/**
		 * A suspicion nobody is left to settle goes out as an honest fix: a boundary carries no next
		 * reading to wait for, and dropping an unproven fix would cut the freshest point of the day.
		 * @returns {Array<{ event: string, point: { lat: number, lon: number, time: number } }>}
		 */
		#releaseSpikeSuspect()
		{
			const suspect = this.spikeSuspect;
			this.spikeSuspect = null;

			return suspect === null ? [] : this.#admitPoint(suspect);
		}

		/**
		 * The rhythm the cycle is asked to look on. A stay is built to be watched rarely, but a departure
		 * under examination is the one state of it where the rhythm decides something: on the rhythm of
		 * standing the answer costs kilometres of unwritten route.
		 * @returns {number} milliseconds
		 */
		getPollingInterval()
		{
			if (this.state.status !== GeoState.STAY)
			{
				return THRESHOLDS.POLL_MOVING_MS;
			}

			return this.state.leaveStartPoint === null
				? THRESHOLDS.POLL_STAY_MS
				: THRESHOLDS.POLL_LEAVE_CONFIRM_MS;
		}

		getAnchorLeaveEvent()
		{
			if (this.state.status === GeoState.STAY && this.state.anchorPoint)
			{
				return {
					event: GeoEvent.LEAVE,
					point: {
						lat: this.state.anchorPoint.lat,
						lon: this.state.anchorPoint.lon,
						time: this.state.lastPollTime,
					},
				};
			}

			return null;
		}

		setLastPollTime(time)
		{
			this.state.lastPollTime = time;
		}

		/**
		 * The moment the stay was last confirmed to the server, advanced by the tracker at every attempt
		 * to send the confirmation. Set by the machine itself at the entry into a stay - the same moment
		 * ENTER is dated by - and dropped with the stay, so the tracker never has to reset it.
		 * @param {number} time - milliseconds, the clock of the device
		 */
		setStayConfirmedAt(time)
		{
			this.state.stayConfirmedAt = time;
		}

		/**
		 * Whether the fix handed to the last processPoint() confirmed the stay: admitted into one and
		 * found at its anchor, with no departure under examination. A fix that closed the stillness
		 * window created the stay and did not confirm it; a rejected, held or moving fix confirms
		 * nothing either. Kept out of the persisted state: a restored context has no such fix.
		 * @returns {boolean}
		 */
		didLastFixConfirmStay()
		{
			return this.lastFixConfirmedStay;
		}

		/**
		 * Compensates an observation pause on the field a decision is actually taken by: the moment the
		 * stillness started. Without it the first point after a return confirms a stay that never
		 * happened - the gap between now and the stillness start covers the confirmation window on its
		 * own, although the employee walked.
		 *
		 * A pause longer than the confirmation window is not compensated but invalidated: the
		 * stillness continuity across the hole is not proven, so the phase starts over.
		 * @param {number} pauseMs
		 */
		compensatePause(pauseMs)
		{
			if (pauseMs <= 0)
			{
				return;
			}

			if (this.state.lastReleasedPointTime !== null)
			{
				// The countdown of the guarantee measures observation and not wall clock: a stretch nobody
				// watched owes the route nothing, and a countdown left where it was comes back from a night
				// in the background already overdue, spending its point wherever the app is reopened.
				this.state.lastReleasedPointTime += pauseMs;
			}

			if (this.state.status === GeoState.STAY)
			{
				this.#markStayUnobserved(pauseMs);

				return;
			}

			if (this.state.stillSince === null)
			{
				return;
			}

			if (pauseMs / 1000 > THRESHOLDS.STAY_CONFIRM_SEC)
			{
				this.#resetStillWindow();

				return;
			}

			this.state.stillSince += pauseMs;
		}

		/**
		 * A hole in the observation says nothing about what happened inside it, and the binding of a
		 * stay to its anchor is exactly the claim it cannot support. The stay itself is not broken
		 * here: the employee may well still be standing where the app left them, and a stay split at
		 * every backgrounding of the app would be a route of the machine's own invention. What the
		 * mark changes is the departure, once a fix shows there was one - the point of it is dated and
		 * placed by the last moment the stay was seen intact, and not by the fix that found the
		 * employee somewhere else entirely.
		 * @param {number} pauseMs
		 */
		#markStayUnobserved(pauseMs)
		{
			if (pauseMs / 1000 <= THRESHOLDS.STILL_GAP_MAX_SEC)
			{
				return;
			}

			this.state.stayObservedUntil = this.state.lastPollTime ?? (Date.now() - pauseMs);
		}

		#buildDefaultState()
		{
			return {
				status: GeoState.MOVING,
				anchorPoint: null,
				lastReceivedPoint: null,
				jumpRefPoint: null,
				leaveStartPoint: null,
				lastPollTime: null,
				lastReleasedPointTime: null,
				stillRef: null,
				stillSince: null,
				stayObservedUntil: null,
				stayConfirmedAt: null,
			};
		}

		/**
		 * The stay is the one phase the check is not applied in: there the point that moved away is the
		 * useful signal, and cutting it off would start deciding the way out of the stay. The reference
		 * point is still kept up to date there, so the check is correct again the moment the phase ends.
		 */
		#shouldRejectAsGpsJump(currentPoint)
		{
			if (this.state.status === GeoState.STAY || this.state.jumpRefPoint === null)
			{
				return false;
			}

			const timeDiffSec = (currentPoint.time - this.state.jumpRefPoint.time) / 1000;

			if (timeDiffSec < THRESHOLDS.GPS_JUMP_MIN_INTERVAL_SEC)
			{
				return false;
			}

			return getDistance(this.state.jumpRefPoint, currentPoint) / timeDiffSec > THRESHOLDS.GPS_JUMP_SPEED_MS;
		}

		/**
		 * Whether the leg to this fix is worth holding for one fix: anomalously fast against the pace of
		 * its own window, prompt enough to be an outlier rather than a stretch of the route, and long
		 * enough to ever come out of the stage as a vertex. Applied in the phase of movement alone, like
		 * the physical bound above and for the same reason: in a stay the fix that moved away IS the
		 * signal. A suspicion is not a verdict - the fix is refused nothing yet.
		 */
		#isSpikeSuspect(currentPoint)
		{
			if (this.state.status === GeoState.STAY || this.state.lastReceivedPoint === null)
			{
				return false;
			}

			const paceBar = this.#suspectPaceBar();

			if (paceBar === null)
			{
				return false;
			}

			const from = this.state.lastReceivedPoint;
			const legSec = (currentPoint.time - from.time) / 1000;

			// the lower bound is the one of the jump filter: below it the derivative is noise
			if (legSec < THRESHOLDS.GPS_JUMP_MIN_INTERVAL_SEC || legSec > THRESHOLDS.SPIKE_LEG_MAX_SEC)
			{
				return false;
			}

			const legMeters = getDistance(from, currentPoint);

			if (legMeters <= THRESHOLDS.SPIKE_EXCURSION_MIN_METERS)
			{
				return false;
			}

			return legMeters / legSec > paceBar;
		}

		/**
		 * The verdict over a held fix, read from the fix that followed it: the excursion is confirmed
		 * when the way back covers it, the way through it is a detour the trajectory never took, and the
		 * leg that remains once it is removed is one the window would never have suspected. All three, or
		 * the suspect was honest: a vehicle that accelerated and carried on fails the return, one that
		 * accelerated and braked fails it too, and a real corner at speed fails the detour.
		 * The declared accuracy is deliberately not consulted: a coarse declaration makes the excursion
		 * more likely to be noise, not less, and the stage would still trust the fix as a vertex.
		 */
		#isConfirmedSpike(suspect, currentPoint)
		{
			const from = this.state.lastReceivedPoint;

			if (from === null)
			{
				return false;
			}

			const returnSec = (currentPoint.time - suspect.time) / 1000;

			// the way back is bounded like the way out: what happened past the ceiling of a leg was not
			// observed, and an unproven suspect is an honest fix
			if (returnSec < THRESHOLDS.GPS_JUMP_MIN_INTERVAL_SEC || returnSec > THRESHOLDS.SPIKE_LEG_MAX_SEC)
			{
				return false;
			}

			const out = getDistance(from, suspect);
			const back = getDistance(suspect, currentPoint);
			const direct = getDistance(from, currentPoint);

			if (back < THRESHOLDS.SPIKE_RETURN_MIN_FRACTION * out)
			{
				return false;
			}

			if (out + back < THRESHOLDS.SPIKE_DETOUR_MIN_RATIO * direct)
			{
				return false;
			}

			const paceBar = this.#suspectPaceBar();
			const directSec = (currentPoint.time - from.time) / 1000;

			return paceBar !== null && direct / directSec <= paceBar;
		}

		/**
		 * The pace a leg has to clear to fall under suspicion, built over the median of the window: the
		 * median survives the excursion itself sitting in the sample, which an average would not. Null
		 * while the window holds fewer legs than a judgement may rest on - and null again when the legs
		 * it holds are slower than a walk: that window is not moving, and it is the pace of a MOVEMENT
		 * an excursion is anomalous against.
		 * @returns {?number} meters per second
		 */
		#suspectPaceBar()
		{
			if (this.paceSample.length < THRESHOLDS.SPIKE_PACE_MIN_LEGS)
			{
				return null;
			}

			const paces = [...this.paceSample].sort((a, b) => a - b);
			const mid = Math.floor(paces.length / 2);
			const median = paces.length % 2 === 1 ? paces[mid] : (paces[mid - 1] + paces[mid]) / 2;

			if (median < THRESHOLDS.SPIKE_PACE_FLOOR_MS)
			{
				return null;
			}

			return THRESHOLDS.SPIKE_PACE_RATIO * median;
		}

		/**
		 * The context of the suspicion, fed by every admitted fix. A leg over a hole in the observation
		 * empties the window the way it resets the stillness one: the pace on the far side of the hole
		 * says nothing about the legs on this side. A leg under the interval of the jump filter is not
		 * a measurement at all.
		 */
		#samplePace(currentPoint)
		{
			const from = this.state.lastReceivedPoint;

			if (from === null)
			{
				return;
			}

			const legSec = (currentPoint.time - from.time) / 1000;

			if (legSec > THRESHOLDS.STILL_GAP_MAX_SEC)
			{
				this.paceSample = [];

				return;
			}

			if (legSec < THRESHOLDS.GPS_JUMP_MIN_INTERVAL_SEC)
			{
				return;
			}

			this.paceSample.push(getDistance(from, currentPoint) / legSec);

			if (this.paceSample.length > THRESHOLDS.SPIKE_PACE_SAMPLE)
			{
				this.paceSample.shift();
			}
		}

		#toPlainPoint(point)
		{
			return { lat: point.lat, lon: point.lon, time: point.time };
		}

		#processStayPoint(currentPoint)
		{
			const distToAnchor = getDistance(currentPoint, this.state.anchorPoint);
			const movedByDistance = distToAnchor > THRESHOLDS.LEAVE_DISTANCE_METERS
				&& distToAnchor > (currentPoint.accuracyMeters ?? 0);
			const movedBySpeed = currentPoint.speed != null && currentPoint.speed > THRESHOLDS.LEAVE_SPEED_MS;

			if (!movedByDistance && !movedBySpeed)
			{
				// the employee is where the app left them: the stay is under observation again, and the
				// stillness restored inside the confirmation time takes the departure back with it - and
				// with it the way the examination had drawn, which was the noise of the receiver all along
				this.state.stayObservedUntil = null;
				this.state.leaveStartPoint = null;
				this.leaveSample = [];

				// the verdict is about the fix of this call alone: a suspect admitted late confirms nothing
				if (currentPoint === this.entryFix)
				{
					this.lastFixConfirmedStay = true;
				}

				return [];
			}

			if (this.state.leaveStartPoint === null)
			{
				this.state.leaveStartPoint = this.#toPlainPoint(currentPoint);
			}

			this.#sampleExaminedFix(currentPoint);

			// Whichever of the two rules below ends the stay, the departure is dated by the FIRST fix that
			// showed the employee away from the anchor: the fix that settles the question is already tens
			// of meters up the road, and a stay ended there stretches the visit over the drive.
			const departurePoint = this.state.leaveStartPoint;
			const isBeyondDoubt = this.#isDisplacementBeyondDoubt(currentPoint, distToAnchor);
			const isConfirmedInTime = (currentPoint.time - departurePoint.time) / 1000
				>= THRESHOLDS.LEAVE_CONFIRM_SEC;

			if (isBeyondDoubt || isConfirmedInTime)
			{
				// under the same reservation about a stay nobody watched
				const leavePoint = this.#resolveStayLeavePoint(departurePoint);
				const examined = this.leaveSample;

				this.#markRoutePoint(leavePoint);
				// The way of the examination is drawn now that the answer is known; held back until then,
				// it would have been the drift of a standing employee had the stay held. The stage is
				// anchored at the departure, because that is where the route continues from.
				this.#resetToMoving(leavePoint);

				return [
					{ event: GeoEvent.LEAVE, point: leavePoint },
					...this.#handOverToStage(examined),
				];
			}

			return [];
		}

		/**
		 * The way covered under examination, kept until the question is settled. Bounded and left out of
		 * the persisted state like the sample of the stillness window; the oldest element leaves first,
		 * standing next to the anchor the LEAVE records anyway.
		 */
		#sampleExaminedFix(point)
		{
			this.leaveSample.push(point);

			if (this.leaveSample.length > THRESHOLDS.LEAVE_SAMPLE_MAX)
			{
				this.leaveSample.shift();
			}
		}

		/**
		 * The single claim a lone fix is allowed to carry: a displacement no declared error could invent.
		 * It overrides both windows, and nothing below it ends a stay on one reading. Never fires inside
		 * the still radius - a reading the entry into a stay still calls stillness must not end it.
		 * @param {{ accuracyMeters?: ?number }} point
		 * @param {number} displacementMeters - from the anchor of a stay, or from the start of a window
		 * @returns {boolean}
		 */
		#isDisplacementBeyondDoubt(point, displacementMeters)
		{
			return point.accuracyMeters != null
				&& displacementMeters > Math.max(
					THRESHOLDS.UNAMBIGUOUS_ACCURACY_FACTOR * point.accuracyMeters,
					stillRadiusMeters(point),
				);
		}

		/**
		 * @param {?{ lat: number, lon: number, time: number }} observedPoint - the fix the departure was
		 *     seen by, which dates it
		 * @returns {?{ lat: number, lon: number, time: number }}
		 */
		#resolveStayLeavePoint(observedPoint)
		{
			if (!this.state.anchorPoint)
			{
				return observedPoint;
			}

			// The place is the anchor - the median of the whole stillness window - and never the revealing
			// fix, the one reading most likely to be an outlier. The moment is that fix, or the last one
			// the stay was seen intact by when a hole in the observation hid the departure.
			return {
				lat: this.state.anchorPoint.lat,
				lon: this.state.anchorPoint.lon,
				time: this.state.stayObservedUntil ?? observedPoint.time,
			};
		}

		/**
		 * A fix inside the still radius is one nobody can yet tell a stop from a pause of a walk by, and
		 * the stage must not decide about it while the question is open: its time ceiling would release a
		 * point of MOVEMENT dated inside the stay about to be recorded, which on the server cuts a visit.
		 */
		#processMovingPoint(currentPoint, previousPoint)
		{
			// observation gap (session death, GPS outage): stillness continuity
			// is not proven, the window must not mature across the hole
			if (previousPoint && (currentPoint.time - previousPoint.time) / 1000 > THRESHOLDS.STILL_GAP_MAX_SEC)
			{
				this.#resetStillWindow();
			}

			if (this.#hasLeftTheStillRadius(currentPoint))
			{
				this.strayRunMs += previousPoint === null ? 0 : currentPoint.time - previousPoint.time;

				if (this.#isWaitingOutTheNoise(currentPoint))
				{
					// One reading past the radius waits with the rest of the window instead of restarting
					// it, and waits outside #checkStillWindow as well: the fix that confirms a stay has to
					// be one the radius holds, or a stray of a walk would file the employee as standing.
					this.heldFixes.push(currentPoint);

					return this.#releaseHeldFixesOnOverflow();
				}

				// the employee moved on: the window was a pause of a walk, and what was held for it is a
				// stretch of the route after all
				const movedOn = this.#releaseHeldFixes();

				this.#startStillWindow(currentPoint);

				return [...movedOn, ...this.#checkMovingPoint(currentPoint)];
			}

			this.strayRunMs = 0;
			this.heldFixes.push(currentPoint);

			// the order is fixed: the stay event first, then the geometry of the track point
			const stayEvents = this.#checkStillWindow(currentPoint);

			if (stayEvents.length > 0)
			{
				return stayEvents;
			}

			return this.#releaseHeldFixesOnOverflow();
		}

		/**
		 * The radius follows the accuracy the receiver declares, because it has to sit through the noise
		 * of that receiver; what a fix past it means is decided by STILL_STRAY_SEC, not here.
		 * @returns {boolean} whether the fix reads as another spot than the one the window started on
		 */
		#hasLeftTheStillRadius(currentPoint)
		{
			if (this.state.stillRef === null)
			{
				return true;
			}

			return getDistance(currentPoint, this.state.stillRef) > stillRadiusMeters(currentPoint);
		}

		/**
		 * Whether the fix past the radius is still one of the window rather than the movement that ends
		 * it. The run is measured in TIME and not in fixes: the source runs anywhere between the full rate
		 * and the poll grid, so a count of fixes would mean two seconds at one end and a minute at the other.
		 * @returns {boolean}
		 */
		#isWaitingOutTheNoise(currentPoint)
		{
			if (this.state.stillRef === null)
			{
				return false;
			}

			if (this.#isDisplacementBeyondDoubt(currentPoint, getDistance(currentPoint, this.state.stillRef)))
			{
				return false;
			}

			return this.strayRunMs / 1000 < THRESHOLDS.STILL_STRAY_SEC;
		}

		/**
		 * The fix the window starts on goes to the stage straight away, unlike the ones that follow it: it
		 * proved a movement and dates the window, so a point released for it stands on the boundary of the
		 * stay rather than inside it. Held back, it would cost every stretch of a walk a poll of delay.
		 */
		#startStillWindow(currentPoint)
		{
			this.state.stillRef = this.#toPlainPoint(currentPoint);
			this.state.stillSince = currentPoint.time;
			this.stillSample = [this.#toPlainPoint(currentPoint)];
			this.heldFixes = [];
			this.strayRunMs = 0;
		}

		/**
		 * Stillness window: ENTER = radius + TIME; works at any point rate (1 Hz and 30/60 s).
		 *
		 * Called for a fix that stayed inside the radius, so the window is running by construction.
		 * @returns {Array<{ event: string, point: { lat: number, lon: number, time: number } }>} the tail
		 * of the track followed by ENTER, or nothing while the window has not matured
		 */
		#checkStillWindow(currentPoint)
		{
			this.#sampleStillPoint(currentPoint);

			if ((currentPoint.time - this.state.stillSince) / 1000 < THRESHOLDS.STAY_CONFIRM_SEC)
			{
				return [];
			}

			const stillSince = this.state.stillSince;

			// The tail goes into the queue before the stay event, and it is bounded by the moment the
			// stillness started: the buffer of the stage does not survive the change of phase, and the
			// bound keeps an emergency release of an overlong hold from dating a point inside the stay.
			const tailEvents = this.#toMovingPointEvents(this.simplifier.flushBefore(stillSince));

			// window points only: a compensated pause moves the start of the window past
			// the fixes that were observed before it
			const windowPoints = this.stillSample.filter((point) => point.time >= stillSince);
			const median = windowPoints.length > 0 ? calculateMedian(windowPoints) : this.#toPlainPoint(this.state.stillRef);

			this.state.status = GeoState.STAY;
			this.state.anchorPoint = { lat: median.lat, lon: median.lon };
			// the entry counts as the first confirmation, whether or not the tracker lets the ENTER out
			this.state.stayConfirmedAt = stillSince;
			this.state.leaveStartPoint = null;
			this.#resetStillWindow();

			// What the bounded release left in the buffer is the window itself. Kept, a window fix would
			// come out as the vertex of the leg that follows the departure - a point of movement dated
			// inside the stay - so the stage starts over on the first fix accepted afterwards.
			this.#resetSimplifier();

			// ENTER is dated by the stop moment, not by the confirmation
			return [
				...tailEvents,
				{ event: GeoEvent.ENTER, point: { lat: median.lat, lon: median.lon, time: stillSince } },
			];
		}

		/**
		 * @returns {Array<{ event: string, point: { lat: number, lon: number, time: number } }>}
		 */
		#releaseHeldFixes()
		{
			const held = this.heldFixes;
			this.heldFixes = [];

			return this.#handOverToStage(held);
		}

		/**
		 * A stretch handed over to the stage fix by fix, in the order it was observed in. Every rule of
		 * the stage measures the time of a fix and not the moment it was handed over, so the points come
		 * out dated exactly as they would without the hold - only later, which is the whole price of it.
		 * @param {Array<{ lat: number, lon: number, time: number }>} fixes
		 * @returns {Array<{ event: string, point: { lat: number, lon: number, time: number } }>}
		 */
		#handOverToStage(fixes)
		{
			return fixes.flatMap((fix) => this.#checkMovingPoint(fix));
		}

		/**
		 * The hold is bounded by the window it waits for, STILL_SAMPLE_MAX being the twofold margin over
		 * the sixty fixes a window matures within. Reaching it means the two have drifted apart, and a
		 * point dated inside a stay costs less than unbounded growth in memory.
		 * @returns {Array<{ event: string, point: { lat: number, lon: number, time: number } }>}
		 */
		#releaseHeldFixesOnOverflow()
		{
			return this.heldFixes.length > THRESHOLDS.STILL_SAMPLE_MAX ? this.#releaseHeldFixes() : [];
		}

		/**
		 * No longer the place where the point of a movement is decided upon: the geometric rule lives in
		 * the stage of simplification, and this is the hand-over. A released point is a fix of the past -
		 * the vertex of a turn, released after the fact - so it carries its own time of fixation.
		 * @returns {Array<{ event: string, point: { lat: number, lon: number, time: number } }>}
		 */
		#checkMovingPoint(currentPoint)
		{
			// The countdown of the guarantee needs an origin, and the first fix of a leg is the only one
			// there is: nothing has been released yet, and the route owes nothing before the leg started.
			this.state.lastReleasedPointTime ??= currentPoint.time;

			const released = this.simplifier.accept(currentPoint, this.#resolveCoarsening());

			if (released.length === 0 && this.#isPeriodicPointDue(currentPoint))
			{
				// The stage has nothing to say about this stretch, so the guarantee takes what it has
				// accumulated. The release goes through the stage and not around it: its anchor has to
				// move with the point, or the next chord would start where the employee no longer is.
				return this.#toMovingPointEvents(this.simplifier.flush());
			}

			return this.#toMovingPointEvents(released);
		}

		/**
		 * @param {{ time: number }} currentPoint
		 * @returns {boolean} whether the route has gone without a point for longer than it is guaranteed
		 */
		#isPeriodicPointDue(currentPoint)
		{
			return (currentPoint.time - this.state.lastReleasedPointTime) / 1000
				>= THRESHOLDS.MOVING_POINT_MAX_GAP_SEC;
		}

		/**
		 * The multiplier of the thresholds of the stage. The daily budget it is computed from belongs to
		 * the tracker, which closes a reader over it and hands that in; an absent reader means the
		 * thresholds are used as they are, and that is how the machine runs on its own.
		 * @returns {number}
		 */
		#resolveCoarsening()
		{
			return this.getCoarsening?.() ?? 1;
		}

		/**
		 * The single place a point of movement leaves the machine by, whichever rule released it. The
		 * countdown of the guarantee is moved here for that reason: it measures the gap between the points
		 * the route actually got, and a release that bypassed it would leave the next one a span late.
		 * @param {Array<{ lat: number, lon: number, time: number }>} released
		 * @returns {Array<{ event: string, point: { lat: number, lon: number, time: number } }>}
		 */
		#toMovingPointEvents(released)
		{
			if (released.length > 0)
			{
				this.#markRoutePoint(released[released.length - 1]);
			}

			return released.map((point) => ({ event: GeoEvent.MOVING_POINT, point: this.#toPlainPoint(point) }));
		}

		/**
		 * The sample the median of the stillness window is taken from. Kept out of the persisted state
		 * like the buffer of the stage: at the full rate it would be rewritten into the storage on every
		 * fix. The oldest element leaves first, costing at most the coordinate of one ENTER (see stillRef).
		 */
		#sampleStillPoint(point)
		{
			this.stillSample.push(this.#toPlainPoint(point));

			if (this.stillSample.length > THRESHOLDS.STILL_SAMPLE_MAX)
			{
				this.stillSample.shift();
			}
		}

		/**
		 * @param {?TrackPoint} [newAnchor] where the leg that follows the stay sets off from
		 */
		#resetToMoving(newAnchor = null)
		{
			this.state.status = GeoState.MOVING;
			this.state.anchorPoint = null;
			this.state.stayObservedUntil = null;
			this.state.stayConfirmedAt = null;
			this.state.leaveStartPoint = null;
			this.#resetStillWindow();
			this.#resetSimplifier(newAnchor);
		}

		#resetStillWindow()
		{
			this.state.stillRef = null;
			this.state.stillSince = null;
			this.stillSample = [];
			this.strayRunMs = 0;
		}

		/**
		 * The anchor of the stage is never restored: it is set by the first fix accepted after this call,
		 * a coordinate of the persisted state having been observed before the hole the context died in.
		 * Both holds and the stray run go with the buffer, being the part of it not handed over yet.
		 * @param {?TrackPoint} [newAnchor]
		 */
		#resetSimplifier(newAnchor = null)
		{
			this.heldFixes = [];
			this.leaveSample = [];
			this.strayRunMs = 0;
			// The gate goes with them: an unsettled suspect belongs to the stretch being dropped, and
			// the pace of one phase is no context for the next - after a stay of an hour the first legs
			// of a drive would be judged by the walk that led in.
			this.spikeSuspect = null;
			this.paceSample = [];
			this.simplifier.reset(newAnchor);
		}
	}

	module.exports = { GeoStateMachine, GeoState, GeoEvent, THRESHOLDS };
});
