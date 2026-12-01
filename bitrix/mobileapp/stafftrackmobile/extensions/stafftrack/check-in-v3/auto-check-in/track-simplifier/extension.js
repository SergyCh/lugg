/**
 * @module stafftrack/check-in-v3/auto-check-in/track-simplifier
 */
jn.define('stafftrack/check-in-v3/auto-check-in/track-simplifier', (require, exports, module) => {
	const {
		crossTrackDistanceMeters,
		pointDistanceMeters,
		initialBearingDegrees,
	} = require('stafftrack/check-in-v3/geo-distance');
	const { TelemetryStage, TelemetryOutcome } = require('stafftrack/check-in-v3/auto-check-in/telemetry');

	// The time of a point is an epoch in milliseconds, every threshold below is in seconds, so each
	// comparison of time goes through this divisor explicitly.
	const SECOND = 1000;

	const THRESHOLDS = Object.freeze({
		// The deviation the released polyline is held within, one number for every fix: a correction by the
		// declared accuracy, capped at this very value to keep the guarantee, is identically this value and
		// changes nothing. The coarsening multiplies it, and the cap below is what keeps that affordable.
		DEVIATION_BASE_METERS: 20,
		// How wide the coarsened corridor is ever allowed to get: unbounded it reaches 80 m at the ceiling of
		// the multiplier. Over walk-day-12h on 3 seeds a cap here leaves 0.10 of the corners past the guarantee
		// against 0.12 uncapped; fifty is no cap at all there - a capless multiplier of 2.57 gives 51 m.
		DEVIATION_COARSE_CAP_METERS: 40,
		// Sharper than this a bend is a corner, and a corner costs a pair of points instead of one. Neither
		// this angle nor the exit distance below follows the coarsening: a budget asking for a sharper
		// corner would stop paying for the second point exactly on the long days.
		TURN_TRIGGER_DEG: 35,
		// How far past the corner the second point of the pair stands. A compromise struck on the count of
		// points and not on the drawing: over the route recorded on a device, 0 to 10 m draw the corners
		// better but cost 142 points an hour against the 130 of fifteen.
		TURN_EXIT_METERS: 15,
		// Only a corner the receiver vouched for is worth a pair - the wobble of a coarse fix passes the angle
		// test as readily, and every such reading would cost two points instead of one. Neither limit follows
		// the coarsening: multiplied, they would trust noise the more the longer the day runs.
		// Two limits, because the ten metres are a car's accuracy: the receivers of a walk declare 15 to 22 m,
		// so at a walking pace no fix passes them and the corner is always drawn the cut way. A slow fix is
		// vouched within the wider one - a correction for that, not a lighter distrust of the wobble, which is
		// paid for in points on a straight walk as readily as on a corner.
		TURN_PAIR_ACCURACY_LIMIT_METERS: 10,
		TURN_PAIR_WALKING_ACCURACY_LIMIT_METERS: 20,
		// Where a walked leg ends and a ridden one begins - well clear of a walking 1.4 m/s and of a cycling 5.
		// A car crawling in traffic is a pedestrian by this measure and keeps its corners on the wider limit:
		// the phase of movement, which would answer that properly, is not something this stage is told.
		TURN_PAIR_WALKING_SPEED_MS: 2.5,
		DISTANCE_CEILING_METERS: 500,
		// The floor between two releases, and the real cap on emission - the daily budget bounds nothing this
		// tight. It follows the coarsening, and that direction is the safe one: a longer interval strengthens
		// the very insurance against an avalanche it exists to be, and pays with a corner, because a vertex
		// held back is buried (see #releaseTurn). Coarsened it has to stay below TIME_CEILING_SEC, and nothing
		// bounds its product with MAX_COARSENING of the budget module - hence the tripwire the suite keeps at
		// today's ratio of 3, a value and not a boundary anyone measured.
		MIN_INTERVAL_SEC: 5,
		// Past this displacement the interval bounds how often the stage DECIDES - it is measured to the
		// fix at hand, not to the vertex - and stops burying a corner found soon after the previous point.
		// A hundred and not zero: below it the interval is all that keeps a crawling leg's points apart.
		MIN_INTERVAL_SCOPE_METERS: 100,
		// A minute and not the five it used to be: on a straight walk this ceiling alone dates a point, and at
		// a walking 1.35 m/s five minutes draw 405 m of route as one leg against the 81 m of a minute.
		TIME_CEILING_SEC: 60,
		// Derived from the time ceiling and the rate of the source (60 s x 1 Hz x a twofold margin), and
		// recomputed whenever either of them changes: left behind, a count of fixes would quietly become
		// the criterion a point is placed by - which the geometry of this stage exists to replace.
		BUFFER_MAX_ITEMS: 120,
		VERTEX_ACCURACY_LIMIT_METERS: 50,
	});

	/**
	 * A fix the receiver did not vouch for takes part in the buffer and in the ceilings, but is never
	 * RELEASED and never opens a stretch: both make the fix the anchor every later leg is measured from.
	 * A fix carrying no accuracy at all is trusted - that is what the source reports when it has nothing
	 * to report.
	 *
	 * @param {TrackPoint} point
	 * @returns {boolean}
	 */
	const isVertexEligible = (point) => {
		const accuracy = point.accuracyMeters ?? null;

		return accuracy === null || accuracy <= THRESHOLDS.VERTEX_ACCURACY_LIMIT_METERS;
	};

	/**
	 * The accuracy the receiver has to have declared for the corner at `point` to be worth a pair. It asks
	 * the speed of the fix because the phase of movement is not something this stage is told, and anything
	 * that is not a speed - absent, null, negative - is answered with the narrow limit, so a source that
	 * could not measure leaves the corner as coarsely drawn as it is today and not in a state nobody
	 * measured. The negative has to be refused here and not merely survived: the other reader of the field
	 * compares upwards (LEAVE_SPEED_MS of the state machine), where it drops out by itself, and this one
	 * compares downwards, where it would drop in.
	 * Zero stays walked: it is the measured speed of somebody standing still and not a way of declining to
	 * answer, and refusing it would refuse the very pace the wider limit exists for.
	 *
	 * @param {TrackPoint} point
	 * @returns {number} meters
	 */
	const pairAccuracyLimitFor = (point) => {
		const speed = point.speed ?? null;
		const isWalked = speed !== null && speed >= 0 && speed <= THRESHOLDS.TURN_PAIR_WALKING_SPEED_MS;

		return isWalked
			? THRESHOLDS.TURN_PAIR_WALKING_ACCURACY_LIMIT_METERS
			: THRESHOLDS.TURN_PAIR_ACCURACY_LIMIT_METERS;
	};

	/**
	 * How sharply the path turns at `vertex`, as the difference of the bearings of the two chords meeting
	 * there. Which way it turns is not what the rule decides by, only how far from straight it is, so the
	 * difference is brought into [0, 180].
	 *
	 * @param {TrackPoint} from
	 * @param {TrackPoint} vertex
	 * @param {TrackPoint} to
	 * @returns {number} degrees in [0, 180]
	 */
	const turnDegrees = (from, vertex, to) => {
		const delta = initialBearingDegrees(vertex, to) - initialBearingDegrees(from, vertex);

		return Math.abs(((delta + 540) % 360) - 180);
	};

	/**
	 * Geometric rule of placing a track point: fixes go in, the fixes worth sending come out. It never
	 * reads the clock - the only time it has is the `time` of an incoming point, which makes a synthetic
	 * track reproducible. A released vertex carries its own time of fixation, not the time of decision.
	 * @class TrackSimplifier
	 */
	class TrackSimplifier
	{
		/**
		 * @param {TrackSimplifierProps} [props]
		 */
		constructor(props = {})
		{
			this.telemetry = props.telemetry ?? null;
			this.anchor = null;
			this.buffer = [];
			// The displacement from the anchor, not the length of the polyline through the buffer: a polyline
			// over noisy fixes grows with the count of them, so a standing employee would push the ceiling of
			// distance on the noise of the receiver alone.
			this.travelled = 0;
			// The multiplier of the call in progress: the stage is handed it as an argument of accept(), and the
			// minimum interval is asked in two methods that argument never reaches.
			this.coarseningNow = 1;
		}

		/**
		 * @param {TrackPoint} point
		 * @param {number} [coarsening] multiplier of the ceiling of distance, of the deviation corridor - which
		 *     DEVIATION_COARSE_CAP_METERS bounds - and of the minimum interval; 1 while there is no daily budget
		 * @returns {Array<TrackPoint>} the points worth sending, chronologically
		 */
		accept(point, coarsening = 1)
		{
			this.coarseningNow = coarsening;

			if (this.anchor === null)
			{
				// Only a fix the receiver vouched for opens a stretch: the anchor is what the displacement
				// of the ceiling, the far end of the chord of the deviation rule and the incoming chord of
				// a turn are all measured from, so a stretch begun on a fix standing hundreds of metres
				// from the employee buys points off the daily budget for a leg nobody walked. The stage
				// waits for one the way #releaseAt waits at every way out.
				if (isVertexEligible(point))
				{
					this.anchor = point;
				}

				return [];
			}

			if (point.time < this.anchor.time)
			{
				return this.#restartOn(point);
			}

			this.buffer.push(point);
			this.travelled = pointDistanceMeters(this.anchor, point);

			const last = this.buffer.length - 1;
			const vertex = this.#findVertex(point);
			const deviationLimit = Math.min(
				THRESHOLDS.DEVIATION_BASE_METERS * coarsening,
				THRESHOLDS.DEVIATION_COARSE_CAP_METERS,
			);

			if (vertex !== null && vertex.deviation > deviationLimit)
			{
				const released = this.#releaseTurn(vertex.index, point);

				if (released.length > 0)
				{
					return released;
				}

				// The turn did not hold the minimum interval, so the decision passes on to the ceilings
				// below. Locked up together with it, the distance ceiling would stay exceeded for as long
				// as the interval takes to pass - on a transport leg, by hundreds of meters.
			}

			const isPastCeiling = this.travelled >= THRESHOLDS.DISTANCE_CEILING_METERS * coarsening
				|| (point.time - this.anchor.time) / SECOND >= THRESHOLDS.TIME_CEILING_SEC;

			if (isPastCeiling)
			{
				const released = this.#releaseAt(last);

				if (released.length > 0)
				{
					return released;
				}

				// A ceiling with nothing to release - the receiver vouched for no fix in the buffer, or the
				// minimum interval is not held yet - passes the decision on to the bound below, the way the
				// turn passes it here. Returned as it is, the bound would be unreachable on the very stream
				// it exists for: under a receiver that vouches for nothing the ceiling of distance is true
				// at every fix, and the buffer would grow with no bound at all.
			}

			if (this.buffer.length >= THRESHOLDS.BUFFER_MAX_ITEMS)
			{
				this.telemetry?.record(TelemetryStage.BUFFER_OVERFLOW, TelemetryOutcome.FAILED);

				const released = this.#releaseAt(last, true);

				if (released.length === 0)
				{
					// The buffer holds nothing the receiver vouched for, so the bound has no point to
					// release and still owes the memory it exists for. The anchor stays where it is: the
					// stretch is not resolved, it is only no longer remembered.
					this.buffer = [];
					this.travelled = 0;
				}

				return released;
			}

			return [];
		}

		/**
		 * The way out of a clock that has been set back: from a fix dated before the anchor on, every
		 * difference the stage measures against that anchor is negative - the ceiling of time never comes
		 * and the minimum interval is never held - so the stretch would go on accumulating with nothing
		 * left to end it. It is a boundary like any other: the tail goes out the way it does at the close
		 * of a day, and the fix that carries the step opens the next stretch under the rule of the anchor.
		 *
		 * @param {TrackPoint} point the fix dated before the anchor
		 * @returns {Array<TrackPoint>} the tail of the stretch that ends here
		 */
		#restartOn(point)
		{
			const tail = this.flush();

			this.reset(isVertexEligible(point) ? point : null);

			return tail;
		}

		/**
		 * Releases the accumulated tail, otherwise the guarantee of the deviation breaks silently on the
		 * approach to every stop. The minimum interval does not apply - a boundary must not be left
		 * unresolved. For boundaries with no event of their own: the close of the day, the stop of tracking.
		 *
		 * @returns {Array<TrackPoint>} nothing when the buffer is empty or holds no fix the receiver
		 *     vouched for
		 */
		flush()
		{
			if (this.buffer.length === 0)
			{
				return [];
			}

			return this.#releaseAt(this.buffer.length - 1, true);
		}

		/**
		 * The same release bounded in time, for a boundary that carries an event of its own dated earlier
		 * than the fixes still coming in: the entry into a stay is dated by the start of the stillness, so
		 * a fresher fix released here would date a point of movement inside the stay it precedes.
		 *
		 * @param {number} time the released point is the last one fixed strictly before it
		 * @returns {Array<TrackPoint>} nothing when the buffer holds no fix from before that moment the
		 *     receiver vouched for
		 */
		flushBefore(time)
		{
			for (let index = this.buffer.length - 1; index >= 0; index--)
			{
				if (this.buffer[index].time < time)
				{
					return this.#releaseAt(index, true);
				}
			}

			return [];
		}

		/**
		 * Brings the stage to a consistent state around a point sent past it or around a change of
		 * phase. The anchor is never restored from the storage: an empty one is set by the first
		 * accepted fix.
		 *
		 * @param {?TrackPoint} [newAnchor]
		 */
		reset(newAnchor = null)
		{
			this.anchor = newAnchor ?? null;
			this.buffer = [];
			this.travelled = 0;
		}

		/**
		 * The buffered point that departs the most from the chord "anchor -> candidate". A tie goes to
		 * the earliest of them: the track is released chronologically.
		 *
		 * @param {TrackPoint} candidate the fix just accepted
		 * @returns {?{ index: number, point: TrackPoint, deviation: number }} null when the buffer holds
		 *     no fix eligible for the role of a vertex
		 */
		#findVertex(candidate)
		{
			let index = -1;
			let deviation = -1;

			for (let i = 0; i < this.buffer.length; i++)
			{
				if (!isVertexEligible(this.buffer[i]))
				{
					continue;
				}

				const departure = crossTrackDistanceMeters(this.anchor, candidate, this.buffer[i]);

				if (departure > deviation)
				{
					deviation = departure;
					index = i;
				}
			}

			return index < 0 ? null : { index, point: this.buffer[index], deviation };
		}

		/**
		 * The release of a vertex the deviation rule has just found: a gentle bend costs one point, a corner
		 * two - the vertex and the first fix at least TURN_EXIT_METERS past it. One point cannot draw a
		 * corner: the outgoing leg opens BEFORE the real one, and a lower threshold does not reach that.
		 *
		 * @param {number} index the vertex in the buffer
		 * @param {TrackPoint} candidate the fix just accepted, which the turn is measured against
		 * @returns {Array<TrackPoint>} the points released, or nothing when the accumulation continues
		 */
		#releaseTurn(index, candidate)
		{
			const vertex = this.buffer[index];
			const last = this.buffer.length - 1;

			// Past MIN_INTERVAL_SCOPE_METERS the interval is asked of the fix at hand and not of the vertex,
			// so a vertex found inside the interval still goes out with its own time. The releases below
			// waive the interval: it has been asked here once, and asking the vertex would bury it.
			const intervalTime = this.travelled < THRESHOLDS.MIN_INTERVAL_SCOPE_METERS
				? vertex.time
				: candidate.time;

			if ((intervalTime - this.anchor.time) / SECOND < (THRESHOLDS.MIN_INTERVAL_SEC * this.coarseningNow))
			{
				return [];
			}

			// A vertex with nothing buffered past it has no way out to release: the deviation rule cannot
			// appoint one - a fix departs from a chord of its own by zero - but the walk below would run
			// past the end of the buffer if it ever did.
			const isCorner = index < last
				&& (vertex.accuracyMeters ?? 0) <= pairAccuracyLimitFor(vertex)
				&& turnDegrees(this.anchor, vertex, candidate) > THRESHOLDS.TURN_TRIGGER_DEG;

			if (!isCorner)
			{
				return this.#releaseAt(index, true);
			}

			const exit = this.#findWayOut(index, THRESHOLDS.TURN_EXIT_METERS);

			if (exit === null)
			{
				// nothing past the bend can be released, so the corner is placed the way every other
				// vertex is - and the anchor lands on the vertex, exactly where it would without the pair
				return this.#releaseAt(index, true);
			}

			// The minimum interval is not applied between the two: it is the second point that puts the
			// outgoing leg on the street, and held back it would leave the corner drawn the cut way. The pair
			// as a whole is still bounded by the interval, through the vertex above.
			return [vertex, ...this.#releaseAt(exit, true)];
		}

		/**
		 * The fix a released corner is closed by: the first one past the vertex that the receiver vouched
		 * for and stands at least `exitMeters` away. With nothing that far left in the buffer, the freshest
		 * fix it vouched for closes the corner - which is still a corner closed past the bend.
		 *
		 * @param {number} vertexIndex the bend, in the buffer
		 * @param {number} exitMeters
		 * @returns {?number} index in the buffer, or null when there is nothing releasable past the bend
		 */
		#findWayOut(vertexIndex, exitMeters)
		{
			const vertex = this.buffer[vertexIndex];
			let nearest = null;

			for (let index = vertexIndex + 1; index < this.buffer.length; index++)
			{
				if (!isVertexEligible(this.buffer[index]))
				{
					continue;
				}

				if (pointDistanceMeters(vertex, this.buffer[index]) >= exitMeters)
				{
					return index;
				}

				nearest = index;
			}

			return nearest;
		}

		/**
		 * The one place a point leaves the stage by, and so the one place eligibility is asked at: the index
		 * names a place to release AT, not the fix to release - the walk falls back to the freshest fix
		 * before it the receiver vouched for, or a refused fix takes the anchor through the next ceiling.
		 *
		 * @param {number} index the place in the buffer, at or before which the release lands
		 * @param {boolean} [ignoreMinInterval]
		 * @returns {Array<TrackPoint>} the released point, or nothing when the accumulation continues
		 */
		#releaseAt(index, ignoreMinInterval = false)
		{
			const at = this.#releasableAt(index);

			if (at === null)
			{
				return [];
			}

			const released = this.buffer[at];

			if (!ignoreMinInterval
				&& (released.time - this.anchor.time) / SECOND < (THRESHOLDS.MIN_INTERVAL_SEC * this.coarseningNow))
			{
				return [];
			}

			this.anchor = released;
			this.buffer = this.buffer.slice(at + 1);
			this.travelled = this.buffer.length > 0
				? pointDistanceMeters(this.anchor, this.buffer[this.buffer.length - 1])
				: 0;

			return [released];
		}

		/**
		 * @param {number} index
		 * @returns {?number} the buffered fix at or before `index` the receiver vouched for, or null when
		 *     it vouched for none of them
		 */
		#releasableAt(index)
		{
			for (let at = index; at >= 0; at--)
			{
				if (isVertexEligible(this.buffer[at]))
				{
					return at;
				}
			}

			return null;
		}
	}

	module.exports = { TrackSimplifier, THRESHOLDS };
});
