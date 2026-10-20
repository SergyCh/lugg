/**
 * @module stafftrack/check-in-v3/auto-check-in/geo-state-machine
 */
jn.define('stafftrack/check-in-v3/auto-check-in/geo-state-machine', (require, exports, module) => {

	const { Geo } = require('utils/geo');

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

	function getBearing(p1, p2)
	{
		const toRad = Math.PI / 180;
		const lat1 = p1.lat * toRad;
		const lat2 = p2.lat * toRad;
		const deltaLon = (p2.lon - p1.lon) * toRad;
		const y = Math.sin(deltaLon) * Math.cos(lat2);
		const x = (Math.cos(lat1) * Math.sin(lat2)) - (Math.sin(lat1) * Math.cos(lat2) * Math.cos(deltaLon));

		return ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360;
	}

	function getAngleDiff(a, b)
	{
		const diff = Math.abs(a - b) % 360;

		return diff > 180 ? 360 - diff : diff;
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
		GPS_JUMP_SPEED_MS: 200 / 3.6,
		LEAVE_DISTANCE_METERS: 20,
		LEAVE_SPEED_MS: 15 / 3.6,
		BUFFER_SIZE: 10,
		LEAVE_CONFIRM_COUNT: 3,
		MOVING_POINT_INTERVAL_SEC: 60,
		POLL_MOVING_MS: 30_000,
		POLL_STAY_MS: 60_000,
		ACCURACY_TRUST_SINGLE_METERS: 15,
		STAY_STILL_RADIUS_METERS: 25,
		STAY_CONFIRM_SEC: 60,
		TURN_ANGLE_DEG: 30,
		TURN_DEBOUNCE_SEC: 15,
		BEARING_MIN_BASE_METERS: 15,
		STILL_GAP_MAX_SEC: 300,
		NOT_ON_FOOT_SPEED_MS: 3,
	});

	/**
	 * @class GeoStateMachine
	 */
	class GeoStateMachine
	{
		constructor()
		{
			this.state = this.#buildDefaultState();
			this.lastObservedSpeed = null;
		}

		getState()
		{
			return this.state;
		}

		setState(state)
		{
			this.state = { ...this.#buildDefaultState(), ...state };
		}

		resetState()
		{
			const { lastSentPoint } = this.state;
			this.state = this.#buildDefaultState();
			this.state.lastSentPoint = lastSentPoint;
			this.lastObservedSpeed = null;
		}

		/**
		 * Speed of the last accepted point: native fix speed when present (0 is valid),
		 * otherwise derived from consecutive points. Read by the consumer
		 * for the "not on foot" criterion (THRESHOLDS.NOT_ON_FOOT_SPEED_MS).
		 * @returns {number|null} meters per second, null before the first point
		 */
		getLastObservedSpeed()
		{
			return this.lastObservedSpeed;
		}

		/**
		 * @param {{ lat: number, lon: number, time: number, accuracyMeters?: ?number, speed?: ?number, bearing?: ?number }} currentPoint
		 * @returns {Array<{ event: string, point: { lat: number, lon: number, time: number } }>}
		 */
		processPoint(currentPoint)
		{
			this.#validateBufferByPosition(currentPoint);

			if (this.#shouldRejectAsGpsJump(currentPoint))
			{
				return [];
			}

			this.lastObservedSpeed = currentPoint.speed != null
				? currentPoint.speed
				: this.#getDerivedSpeed(currentPoint);

			const previousPoint = this.state.lastReceivedPoint;
			this.state.lastReceivedPoint = currentPoint;

			if (this.state.status === GeoState.STAY)
			{
				return this.#processStayPoint(currentPoint);
			}

			return this.#processMovingPoint(currentPoint, previousPoint);
		}

		getPollingInterval()
		{
			return this.state.status === GeoState.STAY
				? THRESHOLDS.POLL_STAY_MS
				: THRESHOLDS.POLL_MOVING_MS;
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
		 * Compensates an observation pause on the fields decisions are actually taken by: the
		 * moment the stillness started and the time of the last sent point. Without it the first
		 * point after a return confirms a stay that never happened - the gap between now and the
		 * stillness start covers the confirmation window on its own, although the employee walked.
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

			if (this.state.lastSentPoint)
			{
				this.state.lastSentPoint = {
					...this.state.lastSentPoint,
					time: Math.min(this.state.lastSentPoint.time + pauseMs, Date.now()),
				};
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

		updateLastSentPoint(point)
		{
			this.state.lastSentPoint = { lat: point.lat, lon: point.lon, time: point.time };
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
				buffer: [],
				anchorPoint: null,
				lastSentPoint: null,
				lastReceivedPoint: null,
				leaveConfirmCount: 0,
				leaveStartPoint: null,
				lastPollTime: null,
				stillRef: null,
				stillSince: null,
				stayObservedUntil: null,
				bearingRef: null,
				lastBearing: null,
			};
		}

		#validateBufferByPosition(currentPoint)
		{
			if (this.state.status === GeoState.STAY || this.state.buffer.length === 0)
			{
				return;
			}

			const median = calculateMedian(this.state.buffer);
			const dist = getDistance(median, currentPoint);

			if (dist > THRESHOLDS.LEAVE_DISTANCE_METERS)
			{
				this.state.buffer = [];
			}
		}

		#shouldRejectAsGpsJump(currentPoint)
		{
			if (this.state.status === GeoState.STAY || this.state.buffer.length === 0)
			{
				return false;
			}

			const lastPoint = this.state.buffer[this.state.buffer.length - 1];
			const timeDiffSec = (currentPoint.time - lastPoint.time) / 1000;

			if (timeDiffSec > 0)
			{
				const speed = getDistance(lastPoint, currentPoint) / timeDiffSec;

				if (speed > THRESHOLDS.GPS_JUMP_SPEED_MS)
				{
					return true;
				}
			}

			return false;
		}

		#getDerivedSpeed(currentPoint)
		{
			const refPoint = this.state.lastReceivedPoint;

			if (!refPoint)
			{
				return 0;
			}

			const timeDiffSec = (currentPoint.time - refPoint.time) / 1000;

			if (timeDiffSec <= 0)
			{
				return 0;
			}

			return getDistance(refPoint, currentPoint) / timeDiffSec;
		}

		#isTrustedSinglePoint(point)
		{
			return point.accuracyMeters != null && point.accuracyMeters <= THRESHOLDS.ACCURACY_TRUST_SINGLE_METERS;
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
				// the employee is where the app left them: the stay is under observation again
				this.state.stayObservedUntil = null;

				if (this.state.leaveConfirmCount > 0)
				{
					this.state.leaveConfirmCount = 0;
					this.state.leaveStartPoint = null;
				}

				return [];
			}

			if (this.#isTrustedSinglePoint(currentPoint))
			{
				// single-point LEAVE: coordinate and time of the CURRENT point, unless the stay went
				// unobserved meanwhile
				const leavePoint = this.#resolveStayLeavePoint(this.#toPlainPoint(currentPoint));
				this.#resetToMoving();

				return [{ event: GeoEvent.LEAVE, point: leavePoint }];
			}

			this.state.leaveConfirmCount++;

			if (this.state.leaveConfirmCount === 1)
			{
				this.state.leaveStartPoint = this.#toPlainPoint(currentPoint);
			}

			if (this.state.leaveConfirmCount >= THRESHOLDS.LEAVE_CONFIRM_COUNT)
			{
				// windowed LEAVE: the first "moved away" point (legacy semantics), under the same
				// reservation about a stay nobody watched
				const leavePoint = this.#resolveStayLeavePoint(this.state.leaveStartPoint);
				this.#resetToMoving();

				return [{ event: GeoEvent.LEAVE, point: leavePoint }];
			}

			return [];
		}

		/**
		 * @param {?{ lat: number, lon: number, time: number }} observedPoint - where the departure was seen
		 * @returns {?{ lat: number, lon: number, time: number }}
		 */
		#resolveStayLeavePoint(observedPoint)
		{
			if (this.state.stayObservedUntil === null || !this.state.anchorPoint)
			{
				return observedPoint;
			}

			// the departure happened somewhere inside the hole in the observation: all that is known
			// of it is the place and the moment the stay was last seen intact, and a point taken from
			// the other end of the hole would stretch the stay over the whole way and put its end at
			// an address the employee reached long after leaving
			return {
				lat: this.state.anchorPoint.lat,
				lon: this.state.anchorPoint.lon,
				time: this.state.stayObservedUntil,
			};
		}

		#processMovingPoint(currentPoint, previousPoint)
		{
			this.state.buffer.push(this.#toPlainPoint(currentPoint));

			if (this.state.buffer.length > THRESHOLDS.BUFFER_SIZE)
			{
				this.state.buffer.shift();
			}

			// observation gap (session death, GPS outage): stillness continuity
			// is not proven, the window must not mature across the hole
			if (previousPoint && (currentPoint.time - previousPoint.time) / 1000 > THRESHOLDS.STILL_GAP_MAX_SEC)
			{
				this.#resetStillWindow();
			}

			const enterEvent = this.#checkStillWindow(currentPoint);

			if (enterEvent)
			{
				return [enterEvent];
			}

			const events = [];
			const movingEvent = this.#checkMovingPoint(currentPoint);

			if (movingEvent)
			{
				events.push(movingEvent);
			}

			return events;
		}

		/**
		 * Stillness window: ENTER = radius + TIME; works at any point rate (1 Hz and 30/60 s).
		 * @returns {?{ event: string, point: { lat: number, lon: number, time: number } }}
		 */
		#checkStillWindow(currentPoint)
		{
			const stillRadius = Math.max(THRESHOLDS.STAY_STILL_RADIUS_METERS, currentPoint.accuracyMeters ?? 0);

			if (this.state.stillRef === null || getDistance(currentPoint, this.state.stillRef) > stillRadius)
			{
				// movement: the window starts over
				this.state.stillRef = this.#toPlainPoint(currentPoint);
				this.state.stillSince = currentPoint.time;

				return null;
			}

			if ((currentPoint.time - this.state.stillSince) / 1000 < THRESHOLDS.STAY_CONFIRM_SEC)
			{
				return null;
			}

			// window points only: with the 30 s polling the buffer holds pre-stop route points
			const stillSince = this.state.stillSince;
			const windowPoints = this.state.buffer.filter((point) => point.time >= stillSince);
			const median = windowPoints.length > 0 ? calculateMedian(windowPoints) : this.#toPlainPoint(this.state.stillRef);

			this.state.status = GeoState.STAY;
			this.state.anchorPoint = { lat: median.lat, lon: median.lon };
			this.state.buffer = [];
			this.state.leaveConfirmCount = 0;
			this.state.leaveStartPoint = null;
			this.#resetStillWindow();
			this.#resetBearing();

			// ENTER is dated by the stop moment, not by the confirmation
			return { event: GeoEvent.ENTER, point: { lat: median.lat, lon: median.lon, time: stillSince } };
		}

		#checkMovingPoint(currentPoint)
		{
			const bearing = this.#resolveBearing(currentPoint);
			const sinceLastSentSec = this.state.lastSentPoint
				? (currentPoint.time - this.state.lastSentPoint.time) / 1000
				: Number.POSITIVE_INFINITY;

			const isTurn = bearing !== null
				&& this.state.lastBearing !== null
				&& getAngleDiff(bearing, this.state.lastBearing) >= THRESHOLDS.TURN_ANGLE_DEG
				&& sinceLastSentSec >= THRESHOLDS.TURN_DEBOUNCE_SEC;

			let movingEvent = null;

			if (isTurn || sinceLastSentSec >= THRESHOLDS.MOVING_POINT_INTERVAL_SEC)
			{
				// turn: the point goes out immediately; otherwise once a minute;
				// lastSentPoint is updated, so the minute countdown restarts
				this.updateLastSentPoint(currentPoint);
				movingEvent = { event: GeoEvent.MOVING_POINT, point: this.#toPlainPoint(currentPoint) };
			}

			if (this.state.bearingRef === null)
			{
				// seeding the reference point: derived bearing cannot start without it
				this.state.bearingRef = this.#toBearingRefPoint(currentPoint);
			}

			if (bearing !== null)
			{
				this.state.lastBearing = bearing;
				this.state.bearingRef = this.#toBearingRefPoint(currentPoint);
			}

			return movingEvent;
		}

		/**
		 * Native bearing has priority (Doppler-based at speed); when absent,
		 * a derived bearing from the reference point is used.
		 * @returns {?number} degrees, null when direction cannot be trusted
		 */
		#resolveBearing(currentPoint)
		{
			if (currentPoint.bearing != null)
			{
				return currentPoint.bearing;
			}

			return this.#deriveBearing(this.state.bearingRef, currentPoint);
		}

		#deriveBearing(refPoint, currentPoint)
		{
			if (refPoint === null)
			{
				return null;
			}

			const worstAccuracy = Math.max(refPoint.accuracyMeters ?? 0, currentPoint.accuracyMeters ?? 0);
			const minBase = Math.max(THRESHOLDS.BEARING_MIN_BASE_METERS, 2 * worstAccuracy);

			if (getDistance(refPoint, currentPoint) < minBase)
			{
				return null;
			}

			return getBearing(refPoint, currentPoint);
		}

		#toBearingRefPoint(point)
		{
			return {
				lat: point.lat,
				lon: point.lon,
				time: point.time,
				accuracyMeters: point.accuracyMeters ?? null,
			};
		}

		#resetToMoving()
		{
			this.state.status = GeoState.MOVING;
			this.state.anchorPoint = null;
			this.state.stayObservedUntil = null;
			this.state.buffer = [];
			this.state.leaveConfirmCount = 0;
			this.state.leaveStartPoint = null;
			this.#resetStillWindow();
			this.#resetBearing();
		}

		#resetStillWindow()
		{
			this.state.stillRef = null;
			this.state.stillSince = null;
		}

		#resetBearing()
		{
			this.state.bearingRef = null;
			this.state.lastBearing = null;
		}
	}

	module.exports = { GeoStateMachine, GeoState, GeoEvent, THRESHOLDS };
});
