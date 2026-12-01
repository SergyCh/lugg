/**
 * @module stafftrack/check-in-v3/map-testing-tool/src/raw-fix-classifier
 */
jn.define('stafftrack/check-in-v3/map-testing-tool/src/raw-fix-classifier', (require, exports, module) => {
	const { GeoStateMachine } = require('stafftrack/check-in-v3/auto-check-in/geo-state-machine');
	const { TelemetryStage, TelemetryOutcome } = require('stafftrack/check-in-v3/auto-check-in/telemetry');
	const { AutoCheckIn } = require('stafftrack/check-in-v3/auto-check-in');
	const { RawFixVerdict } = require('stafftrack/check-in-v3/map-testing-tool/src/raw-fix-verdict');

	/**
	 * The verdict a raw fix of the receiver would have got from the tracker, reached by running the
	 * production checks themselves rather than a copy of them: the freshness gate is the method of the
	 * tracker, and the jump rule is a real GeoStateMachine driven with the real fix.
	 *
	 * Nothing here touches the tracker that is actually running. The machine is one of this tool's own,
	 * built for the session and thrown away with it, and the journal handed to it is a spy of this
	 * module - so no record reaches the telemetry journal, no point reaches the outbox, and the
	 * persisted state of the tracker is never read or written.
	 * @class RawFixClassifier
	 */
	class RawFixClassifier
	{
		/**
		 * Every production check is injected, so the tests drive the class without the tracker and its
		 * portal-side dependencies. `createProduction` is the wiring the tool itself uses.
		 * @param {{
		 *     isFresh: function(object): boolean,
		 *     toPoint: function(object): { lat: number, lon: number, time: number,
		 *         accuracyMeters: ?number, speed: ?number },
		 *     createStateMachine: function(object): { processPoint: function(object): Array },
		 * }} props
		 */
		constructor(props)
		{
			this.isFresh = props.isFresh;
			this.toPoint = props.toPoint;
			this.rejections = [];
			// The machine holds a suspect leg for exactly one fix (its spike gate), and the verdict of the
			// held fix arrives on the NEXT call - as a rejection that names no fix. Mirrored here: the fix
			// is held unfinalized beside the machine's own hold, and the rejection is attributed by the
			// machine's state, not by arrival order. pendingPoint is the very object the machine holds, so
			// identity tells a settled suspect from one still waiting.
			this.pendingFix = null;
			this.pendingPoint = null;
			// Fixes finalized WHILE a suspect is held (a stale reading skipped by the freshness gate never
			// reaches the machine and settles nothing) wait here, so the session keeps the order the
			// receiver spoke in: the held fix goes out first, whatever settled around it.
			this.deferred = [];
			// The coarsening reader is left out on purpose: it multiplies the thresholds of the
			// simplification stage, and the stage decides which accepted fixes become points of the route -
			// never whether a fix is rejected. The verdict is read off the rejection alone.
			this.machine = props.createStateMachine({
				telemetry: {
					record: (stage, outcome) => {
						this.rejections.push({ stage, outcome });
					},
				},
			});
		}

		/**
		 * The production wiring, or null when the tracker is unavailable on this portal (it exports no
		 * class where the work time module is missing). Null rather than a local copy of the rules: a
		 * session classified by a rule of this tool's own would say nothing about the tracker.
		 * @returns {?RawFixClassifier}
		 */
		static createProduction()
		{
			if (!AutoCheckIn)
			{
				return null;
			}

			// Neither method reads `this`, so the prototype answers for an instance - and an instance is
			// exactly what must not be built here: constructing the tracker subscribes it to the work day
			// and would raise a second tracking cycle beside the running one.
			return new RawFixClassifier({
				isFresh: (position) => AutoCheckIn.prototype.isFresh(position),
				toPoint: (position) => AutoCheckIn.prototype.buildPoint(position),
				createStateMachine: (machineProps) => new GeoStateMachine(machineProps),
			});
		}

		/**
		 * The fixes FINALIZED by this reading, in the order they were observed: none while the machine
		 * holds the reading as a spike suspect, the held one plus this one once the next reading settles
		 * the question. A session is closed with flush(), which releases a suspect nobody settled.
		 *
		 * @param {{ latitude: number, longitude: number, timestamp: ?number, accuracyMeters: ?number,
		 *     speed: ?number }} position - a fix as the native receiver handed it over
		 * @returns {Array<{ latitude: number, longitude: number, timeSec: number, accuracyMeters: ?number,
		 *     verdict: string, speed?: number }>}
		 */
		classify(position)
		{
			const point = this.toPoint(position);
			const fix = {
				latitude: point.lat,
				longitude: point.lon,
				timeSec: Math.floor(point.time / 1000),
				accuracyMeters: point.accuracyMeters ?? null,
				verdict: RawFixVerdict.ACCEPTED,
			};

			if (point.speed != null)
			{
				fix.speed = point.speed;
			}

			// The order is the production one: the freshness gate stands BEFORE the machine, so a stale fix
			// never reaches it. Fed through anyway, it would move the reference point of the jump rule and
			// decide the verdict of the fixes that follow. A held suspect stays held: the machine has not
			// seen a next reading either.
			if (!this.isFresh(position))
			{
				fix.verdict = RawFixVerdict.SKIPPED;

				if (this.pendingFix !== null)
				{
					this.deferred.push(fix);

					return [];
				}

				return [fix];
			}

			const heldPoint = this.pendingPoint;
			this.rejections.length = 0;
			// The events the machine returns are dropped on the floor: here they would be a route, and this
			// tool records fixes. Nothing dispatches them, so nothing is queued and nothing is sent.
			this.machine.processPoint(point);

			const dropped = this.#wasDropped();
			const suspectNow = this.machine.spikeSuspect ?? null;
			const out = [];

			// Who a rejection names is read off the machine's hold, not off arrival order. The physical
			// jump bound fires BEFORE the spike screen and returns at once - a suspect survives such a
			// call untouched - so: the suspect settled by this call takes the rejection; a rejection beside
			// a surviving (or absent) suspect names THIS reading.
			const settledPending = this.pendingFix !== null && suspectNow !== heldPoint;
			if (settledPending)
			{
				if (dropped)
				{
					this.pendingFix.verdict = RawFixVerdict.DROPPED;
				}
				out.push(this.pendingFix, ...this.deferred);
				this.pendingFix = null;
				this.pendingPoint = null;
				this.deferred = [];
			}

			if (suspectNow === point)
			{
				this.pendingFix = fix;
				this.pendingPoint = point;

				return out;
			}

			if (dropped && !settledPending)
			{
				fix.verdict = RawFixVerdict.DROPPED;

				// The physical jump bound returns BEFORE the spike screen, so a suspect survives the very
				// call that refused this reading - finalized now, the refusal would come out AHEAD of the
				// fix the machine still holds, and the session would read out of the observed order.
				if (this.pendingFix !== null)
				{
					this.deferred.push(fix);

					return out;
				}
			}

			out.push(fix);

			return out;
		}

		/**
		 * Releases a suspect nobody settled, the way the machine's own boundary rule does: a session that
		 * stops carries no next reading to wait for, and an unproven fix goes out honest.
		 * @returns {Array<object>}
		 */
		flush()
		{
			const held = this.pendingFix;
			const deferred = this.deferred;
			this.pendingFix = null;
			this.pendingPoint = null;
			this.deferred = [];

			return held === null ? deferred : [held, ...deferred];
		}

		/**
		 * @returns {boolean} whether the machine refused the last fix as a displacement no movement
		 * could produce
		 */
		#wasDropped()
		{
			return this.rejections.some(
				(rejection) => rejection.stage === TelemetryStage.FIX_REJECTED
					&& rejection.outcome === TelemetryOutcome.DROPPED,
			);
		}
	}

	module.exports = { RawFixClassifier };
});
