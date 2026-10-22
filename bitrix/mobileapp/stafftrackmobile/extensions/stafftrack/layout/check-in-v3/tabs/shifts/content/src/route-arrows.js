/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-arrows
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-arrows', (require, exports, module) => {
	const { distanceMeters } = require('stafftrack/check-in-v3/geo-distance');
	// The arrow min-leg threshold (TPL-02 #5) and the bearing look-back (TPL-02 #7) are owned by the
	// map-thresholds contract module. ROUTE_ARROW_MIN_LEG_METERS keeps its historical name here as the
	// local default and export (DEFAULT_MIN_LEG_METERS), so the two former definitions of the same 30 m
	// threshold share one source; BEARING_LOOKBACK_METERS is the arc length the approach bearing samples.
	const {
		ROUTE_ARROW_MIN_LEG_METERS,
		BEARING_LOOKBACK_METERS,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/map-thresholds');
	// projectionFraction / interpolatePoint are shared with route-assets (which projects significant
	// markers onto the line) and live in the route-projection module, together with the prepared-track
	// searches (createTrackProjector / createNearestVertexFinder) the arrows use to avoid re-scanning
	// the whole track for every arrow.
	const {
		projectionFraction,
		interpolatePoint,
		createTrackProjector,
		createNearestVertexFinder,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-projection');

	const DEFAULT_MIN_LEG_METERS = ROUTE_ARROW_MIN_LEG_METERS;
	const DEFAULT_GAP_METERS = 150;

	function toRad(deg)
	{
		return (deg * Math.PI) / 180;
	}

	function toDeg(rad)
	{
		return (rad * 180) / Math.PI;
	}

	function headingDegrees(from, to)
	{
		const lat1 = toRad(from[0]);
		const lat2 = toRad(to[0]);
		const dLng = toRad(to[1] - from[1]);
		const y = Math.sin(dLng) * Math.cos(lat2);
		const x = (Math.cos(lat1) * Math.sin(lat2))
			- (Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng));

		return (toDeg(Math.atan2(y, x)) + 360) % 360;
	}

	function toLatLng(point)
	{
		if (Array.isArray(point))
		{
			return [point[0], point[1]];
		}

		return [point.lat, point.lng ?? point.lon];
	}

	function isFinitePoint(point)
	{
		return Number.isFinite(point[0]) && Number.isFinite(point[1]);
	}

	// Seconds the arrival time falls outside the segment's [min, max] vertex-time interval (0 when it is
	// inside). Infinity when either endpoint lacks a time, so a partially timed segment loses to a timed one.
	function segmentTimePenalty(timeA, timeB, arrivalTime)
	{
		if (!Number.isFinite(timeA) || !Number.isFinite(timeB))
		{
			return Infinity;
		}
		const low = Math.min(timeA, timeB);
		const high = Math.max(timeA, timeB);
		if (arrivalTime >= low && arrivalTime <= high)
		{
			return 0;
		}

		return arrivalTime < low ? (low - arrivalTime) : (arrivalTime - high);
	}

	/**
	 * Projects the arrival stop onto the track polyline. With finite times on both the stop and at least
	 * one segment, the segment is chosen by the smallest time penalty first and distance only as the
	 * tie-break, so a track that passes the same place twice keeps the pass whose time matches the
	 * arrival; without usable times every segment scores penalty 0 and the nearest by distance wins.
	 *
	 * The lexicographic (penalty, distance, lowest index) winner is found in two steps instead of one
	 * scan with trigonometry on every segment (PERF-301): the penalty costs no trigonometry, so the
	 * geometry is only worked out for the segments that already share the smallest penalty - usually
	 * the one or two whose time range holds the arrival. Without usable times every segment scores 0,
	 * and the prepared projector resolves the same nearest-by-distance winner without a full scan.
	 * @param {Array<[number, number]>} trackPoints
	 * @param {Array<?number>} trackTimes
	 * @param {[number, number]} arrival
	 * @param {?number} arrivalTime
	 * @param {boolean} timeAware whether the arrival and the track carry a usable time range
	 * @param {function(): { project: function([number, number]): ?object }} getProjector prepared track
	 * @returns {?{ index: number, t: number, point: [number, number] }}
	 */
	function projectArrivalOntoTrack(trackPoints, trackTimes, arrival, arrivalTime, timeAware, getProjector)
	{
		if (!timeAware)
		{
			return getProjector().project(arrival);
		}

		const segmentCount = trackPoints.length - 1;
		const candidates = [];
		let bestPenalty = Infinity;
		for (let j = 0; j < segmentCount; j++)
		{
			const penalty = segmentTimePenalty(trackTimes[j], trackTimes[j + 1], arrivalTime);
			if (penalty < bestPenalty)
			{
				bestPenalty = penalty;
				candidates.length = 0;
				candidates.push(j);
			}
			else if (penalty === bestPenalty)
			{
				candidates.push(j);
			}
		}

		let bestIndex = -1;
		let bestDistance = Infinity;
		let bestT = 0;
		let bestPoint = null;
		for (const j of candidates)
		{
			const t = projectionFraction(arrival, trackPoints[j], trackPoints[j + 1]);
			const point = interpolatePoint(trackPoints[j], trackPoints[j + 1], t);
			const distance = distanceMeters(arrival, point);
			// The scan this replaces took the first segment of the winning penalty group outright and
			// only then improved on distance, so an unmeasurable distance keeps the first one.
			if (bestIndex < 0 || distance < bestDistance)
			{
				bestIndex = j;
				bestDistance = distance;
				bestT = t;
				bestPoint = point;
			}
		}
		if (bestIndex < 0)
		{
			return null;
		}

		return { index: bestIndex, t: bestT, point: bestPoint };
	}

	/**
	 * Heading of the approach arc ending at the projection point: the polyline walked back
	 * lookbackMeters (or to the track start, or up to but not across a gap-bridge edge), then the
	 * great-circle heading from that point to the projection. Smooths out the random heading of a short
	 * GPS-noise edge near a stop. Returns null when no arc is available (the projection sits on the track
	 * start), which suppresses the arrow just as the old k <= 0 guard did.
	 * @param {Array<[number, number]>} trackPoints
	 * @param {Array<number>} edgeLengths
	 * @param {number} segmentIndex
	 * @param {number} t
	 * @param {number} lookbackMeters
	 * @param {number} gapMeters
	 * @returns {?number}
	 */
	function approachBearing(trackPoints, edgeLengths, segmentIndex, t, lookbackMeters, gapMeters)
	{
		const arrival = interpolatePoint(trackPoints[segmentIndex], trackPoints[segmentIndex + 1], t);
		let remaining = lookbackMeters;
		let segment = segmentIndex;
		let along = t * edgeLengths[segment];
		let anchor = trackPoints[segment];
		while (true)
		{
			if (remaining <= along)
			{
				const fraction = edgeLengths[segment] > 0 ? (along - remaining) / edgeLengths[segment] : 0;
				anchor = interpolatePoint(trackPoints[segment], trackPoints[segment + 1], fraction);
				break;
			}
			remaining -= along;
			anchor = trackPoints[segment];
			const previous = segment - 1;
			if (previous < 0 || edgeLengths[previous] > gapMeters)
			{
				break;
			}
			segment = previous;
			along = edgeLengths[segment];
		}
		if (distanceMeters(anchor, arrival) === 0)
		{
			return null;
		}

		return headingDegrees(anchor, arrival);
	}

	/**
	 * Walks strictly backwards along the trajectory from the arrival's short approach edge, over ADJACENT
	 * edges only (arrivalIndex-1, arrivalIndex-2, ...), and returns the first edge at least minLegMeters
	 * long. Stops (returns -1) at the track start or before a gap bridge (edge > gapMeters). Adjacency is
	 * deliberate: the pass has already been chosen by the time-aware projection, so the anchor must not hop
	 * onto another pass of the same place the way a nearest-vertex search would.
	 * @param {Array<number>} edgeLengths
	 * @param {number} arrivalIndex the arrival's approach edge (a short edge - a kink)
	 * @param {number} minLegMeters
	 * @param {number} gapMeters
	 * @returns {number} the straight edge index, or -1 when none is reachable
	 */
	function findStraightApproachSegment(edgeLengths, arrivalIndex, minLegMeters, gapMeters)
	{
		for (let i = arrivalIndex - 1; i >= 0; i--)
		{
			if (edgeLengths[i] > gapMeters)
			{
				return -1;
			}
			if (edgeLengths[i] >= minLegMeters)
			{
				return i;
			}
		}

		return -1;
	}

	/**
	 * On the team map each arrow is greyed once its arrival leg is older than the freshness
	 * threshold, by the same clock as the route points and line. The per-arrow `stale` flag
	 * rides on the arrow so the engine's `arrows` layer paints it grey (icon-color case on `stale`).
	 * It stays false for an individual route and isolation (no stale clock passed).
	 *
	 * The optional shiftedTrack is the deck-of-cards fan-out polyline (same length/order
	 * as track). When present, the arrow is anchored to the SHIFTED arrival vertex `shiftedTrack[k]`
	 * (k = nearest track vertex to the arrival marker) and its bearing is taken along the shifted
	 * neighbour vertices, so the arrow head lands on the shifted line. Without it, the arrow is anchored
	 * to the arrival stop PROJECTED onto the nearest track segment (so it sits on the line at any zoom)
	 * and its bearing is the heading of the approach arc: the polyline walked back BEARING_LOOKBACK_METERS
	 * from the projection (or to the track start / up to a gap bridge), which smooths out the random
	 * heading of a short GPS-noise edge near a stop. When that approach edge is itself a short kink (below
	 * ROUTE_ARROW_MIN_LEG_METERS), the anchor is instead backed off onto the nearest straight segment
	 * reached without crossing a gap and points along it, so the head sits on the straight run rather than
	 * overhanging the bend; it falls back to the arc when no such segment is reachable. When both the
	 * arrival stop and the track vertices
	 * carry a `time`, the projection segment is chosen among the ones whose time range matches the arrival
	 * time, so a track passing the same place twice does not borrow the other pass's segment; without
	 * times it falls back to the nearest segment by distance.
	 * @param {Array<{ lat: number, lon: number, time?: ?number } | [number, number]>} track
	 * @param {Array<{ lat: number, lng: number, time?: ?number } | [number, number]>} significantPoints
	 * @param {{
	 *   minLegMeters?: number,
	 *   gapMeters?: number,
	 *   stale?: ({ enabled?: boolean, nowSec?: ?number, thresholdSec?: ?number } | null),
	 *   shiftedTrack?: ?Array<{ lat: number, lon: number }>,
	 * }} [options]
	 * @returns {Array<{ lat: number, lng: number, bearing: number, stale: boolean }>}
	 */
	function buildDirectionArrows(
		track,
		significantPoints,
		{
			minLegMeters = DEFAULT_MIN_LEG_METERS,
			gapMeters = DEFAULT_GAP_METERS,
			stale = null,
			shiftedTrack = null,
		} = {},
	)
	{
		if (!Array.isArray(track) || !Array.isArray(significantPoints) || significantPoints.length < 2)
		{
			return [];
		}

		// Filter track and its shifted twin in lockstep so a dropped non-finite vertex does not
		// misalign the shifted-vertex lookup (shiftedTrack is aligned to the ORIGINAL track). Vertex
		// times ride along in the same lockstep so the projection can pick a time-consistent segment.
		const rawShifted = (Array.isArray(shiftedTrack) && shiftedTrack.length === track.length)
			? shiftedTrack.map(toLatLng)
			: null;
		const trackPoints = [];
		const trackTimes = [];
		const shiftedPoints = rawShifted ? [] : null;
		track.forEach((rawPoint, i) => {
			const point = toLatLng(rawPoint);
			if (isFinitePoint(point))
			{
				trackPoints.push(point);
				trackTimes.push(Array.isArray(rawPoint) ? null : rawPoint.time);
				if (shiftedPoints)
				{
					shiftedPoints.push(rawShifted[i]);
				}
			}
		});
		if (trackPoints.length < 2)
		{
			return [];
		}

		const edgeLengths = [];
		for (let j = 0; j < trackPoints.length - 1; j++)
		{
			edgeLengths.push(distanceMeters(trackPoints[j], trackPoints[j + 1]));
		}

		// Track-wide facts, resolved once per call instead of once per arrow (PERF-301). The prepared
		// searches are built on first use, so a call that emits no arrow does not pay for them.
		const hasTimedSegment = trackTimes.some((time, i) => i < trackPoints.length - 1
			&& Number.isFinite(time)
			&& Number.isFinite(trackTimes[i + 1]));
		let arrivalProjector = null;
		const getArrivalProjector = () => {
			if (arrivalProjector === null)
			{
				// No gap limit: projectArrivalOntoTrack weighs every segment and the caller drops an
				// arrival reached across a gap bridge afterwards.
				arrivalProjector = createTrackProjector(trackPoints);
			}

			return arrivalProjector;
		};
		let vertexFinder = null;
		const getVertexFinder = () => {
			if (vertexFinder === null)
			{
				vertexFinder = createNearestVertexFinder(trackPoints);
			}

			return vertexFinder;
		};

		const {
			enabled: staleEnabled = false,
			nowSec = null,
			thresholdSec = null,
		} = stale || {};
		// Same strict-threshold clock as the route points/line (route-assets isStalePoint), so an
		// arrow greys together with its arrival point.
		const isStaleArrival = (time) => (
			staleEnabled
			&& Number.isFinite(time)
			&& Number.isFinite(nowSec)
			&& Number.isFinite(thresholdSec)
			&& (nowSec - time) > thresholdSec
		);

		// Keep the arrival time paired with its coordinates so the finite-point filter cannot shift
		// a leg's stale flag onto the wrong point.
		const points = significantPoints
			.map((point) => ({
				coords: toLatLng(point),
				time: Array.isArray(point) ? null : point.time,
			}))
			.filter((point) => isFinitePoint(point.coords));

		const arrows = [];

		for (let i = 1; i < points.length; i++)
		{
			const prev = points[i - 1].coords;
			const cur = points[i].coords;
			const arrivalTime = points[i].time;

			if (distanceMeters(prev, cur) < minLegMeters)
			{
				continue;
			}

			if (shiftedPoints)
			{
				// Fan-out: the arrival pin is moved by shiftPointToLane (arrival point + the shift vector
				// of its nearest track vertex), so the arrow must ride the SAME vector to stay on the pin.
				// Anchoring to the bare shifted vertex shiftedPoints[k] drifts the arrow off the pin
				// whenever the arrival is not exactly on a track vertex. Bearing runs along the shifted
				// arrival segment so the head still sits on the shifted line.
				const k = getVertexFinder().find(cur);
				if (k <= 0)
				{
					continue;
				}

				if (distanceMeters(trackPoints[k - 1], trackPoints[k]) > gapMeters)
				{
					continue;
				}

				arrows.push({
					lat: cur[0] + (shiftedPoints[k][0] - trackPoints[k][0]),
					lng: cur[1] + (shiftedPoints[k][1] - trackPoints[k][1]),
					bearing: headingDegrees(shiftedPoints[k - 1], shiftedPoints[k]),
					stale: isStaleArrival(arrivalTime),
				});

				continue;
			}

			// Single route / opened trajectory: anchor the arrow on the arrival stop projected onto the
			// nearest track segment (time-consistent when times are present), so it lies on the line at
			// any zoom, and take the bearing from the approach arc instead of a single, possibly noisy,
			// GPS edge near the stop.
			const projection = projectArrivalOntoTrack(
				trackPoints,
				trackTimes,
				cur,
				arrivalTime,
				Number.isFinite(arrivalTime) && hasTimedSegment,
				getArrivalProjector,
			);
			if (projection === null)
			{
				continue;
			}

			// The projection segment is the arrival's approach edge; a segment longer than gapMeters is a
			// dashed bridge (GPS jump), so the arrival is reached through a gap and gets no arrow.
			if (edgeLengths[projection.index] > gapMeters)
			{
				continue;
			}

			// On a long approach edge keep the projection point as the anchor, with the bearing from the
			// approach arc. On a SHORT approach edge - a kink where the arrow head would overhang the bend -
			// back the anchor off onto the nearest straight segment reached without crossing a gap, pointing
			// along it. Falls back to the approach arc when no straight run is reachable.
			let anchor = projection.point;
			let bearing;
			if (edgeLengths[projection.index] >= ROUTE_ARROW_MIN_LEG_METERS)
			{
				bearing = approachBearing(
					trackPoints,
					edgeLengths,
					projection.index,
					projection.t,
					BEARING_LOOKBACK_METERS,
					gapMeters,
				);
			}
			else
			{
				const straight = findStraightApproachSegment(
					edgeLengths,
					projection.index,
					ROUTE_ARROW_MIN_LEG_METERS,
					gapMeters,
				);
				if (straight >= 0)
				{
					anchor = trackPoints[straight + 1];
					bearing = headingDegrees(trackPoints[straight], trackPoints[straight + 1]);
				}
				else
				{
					bearing = approachBearing(
						trackPoints,
						edgeLengths,
						projection.index,
						projection.t,
						BEARING_LOOKBACK_METERS,
						gapMeters,
					);
				}
			}
			if (bearing === null)
			{
				continue;
			}

			arrows.push({
				lat: anchor[0],
				lng: anchor[1],
				bearing,
				stale: isStaleArrival(arrivalTime),
			});
		}

		return arrows;
	}

	module.exports = {
		buildDirectionArrows,
		DEFAULT_MIN_LEG_METERS,
		DEFAULT_GAP_METERS,
	};
});
