/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-segmenter
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-segmenter', (require, exports, module) => {
	// distanceMeters lives in the leaf geo-distance extension (the single source of the point-to-point
	// metre); re-exported below so consumers still importing it from route-segmenter keep working.
	const { distanceMeters } = require('stafftrack/check-in-v3/geo-distance');

	const DEFAULT_GAP_THRESHOLD_SEC = 300;
	const DEFAULT_GAP_DISTANCE_METERS = 150;

	/**
	 * Splits a time-ordered route into solid (gap:false) and dashed-bridge
	 * (gap:true) segments.
	 *
	 * A dashed bridge marks a GEO-DATA gap WHILE MOVING. The server computes this
	 * gap per track point (CheckInProvider.buildTrack) and ships it as `gapBefore`;
	 * when a point carries that boolean it is authoritative, so the line breaks
	 * exactly where the timeline rail does. Only when a point has no `gapBefore`
	 * signal at all (legacy snapshots) does this fall back to its own heuristic: a
	 * bridge opens between two consecutive points when BOTH the time interval
	 * exceeds the threshold AND the person actually moved (distance beyond the
	 * threshold). The heuristic keeps the same key distinction:
	 *   - a stop (STAY) has a large time interval but ~0 movement -> solid;
	 *   - lost signal while moving (between transit points OR between events, e.g.
	 *     a manual check-in at A then another at B) has a large interval AND a
	 *     real displacement -> dashed (matches the prototype).
	 *
	 * @param {Array<{ ts: number, coords: [number, number], gapBefore?: boolean }>} orderedPoints
	 *        Points ordered by ascending time. `ts` is unix seconds. `gapBefore`, when
	 *        present, is the server's authoritative leading-gap flag for that point.
	 * @param {number} [gapThresholdSec=300] Interval STRICTLY greater than this
	 *        (5 min) is a candidate gap.
	 * @param {number} [gapDistanceMeters=150] Displacement STRICTLY greater than
	 *        this is required for the candidate to be a moving gap (filters out
	 *        stationary stops / GPS jitter).
	 * @returns {Array<{ gap: boolean, points: Array<[number, number]> }>}
	 */
	function buildRouteSegments(
		orderedPoints,
		gapThresholdSec = DEFAULT_GAP_THRESHOLD_SEC,
		gapDistanceMeters = DEFAULT_GAP_DISTANCE_METERS,
	)
	{
		if (!Array.isArray(orderedPoints) || orderedPoints.length === 0)
		{
			return [];
		}

		if (orderedPoints.length === 1)
		{
			return [{ gap: false, points: [orderedPoints[0].coords] }];
		}

		const segments = [];
		let current = { gap: false, points: [orderedPoints[0].coords] };

		for (let i = 1; i < orderedPoints.length; i++)
		{
			const prev = orderedPoints[i - 1];
			const next = orderedPoints[i];
			// The server-computed gapBefore wins when present (keeps the line in step with the timeline
			// rail); the time+distance heuristic is only the fallback for points carrying no signal.
			const hasGapSignal = typeof next.gapBefore === 'boolean';
			const isGap = hasGapSignal
				? next.gapBefore
				: (next.ts - prev.ts) > gapThresholdSec && distanceMeters(prev.coords, next.coords) > gapDistanceMeters;

			if (isGap)
			{
				segments.push(current, { gap: true, points: [prev.coords, next.coords] });
				current = { gap: false, points: [next.coords] };
			}
			else
			{
				current.points.push(next.coords);
			}
		}

		segments.push(current);

		return segments;
	}

	module.exports = {
		buildRouteSegments,
		distanceMeters,
		DEFAULT_GAP_THRESHOLD_SEC,
		DEFAULT_GAP_DISTANCE_METERS,
	};
});
