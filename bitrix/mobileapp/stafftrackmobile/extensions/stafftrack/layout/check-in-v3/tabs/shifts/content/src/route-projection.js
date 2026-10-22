/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-projection
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-projection', (require, exports, module) => {
	const { distanceMeters } = require('stafftrack/check-in-v3/geo-distance');

	const toRad = (deg) => (deg * Math.PI) / 180;

	// Mirrors geo-distance EARTH_RADIUS_M: the chunk bound below is compared against distances produced
	// by distanceMeters, so it has to live on the same sphere to stay a lower bound of them.
	const EARTH_RADIUS_M = 6_371_000;
	// The bound and the distance come from two different formula paths, so the bound is shaved by 1e-9
	// (a nanometre per metre) to stay below the true distance even where the two would round to the
	// same value. Without it a chunk holding a segment that TIES with the running best could be
	// dropped, and the tie is resolved by the lower segment index.
	const BOUND_SLACK = 1 - 1e-9;
	const MIN_CHUNK_ITEMS = 8;

	const haversineTerm = (deg) => Math.sin(toRad(deg) / 2) ** 2;

	/**
	 * Bounding boxes over runs of consecutive polyline items - segments when vertexSpan is 1, vertices
	 * when it is 0 - plus a great-circle lower bound from a query point to a whole run. It lets a
	 * nearest-item search drop a run without touching its items and WITHOUT changing the winner: the
	 * bound never exceeds the true distance to any point of the run, so a run is dropped only when
	 * every item in it is strictly farther than the running best.
	 * @param {Array<[number, number]>} points polyline vertices
	 * @param {number} itemCount number of items (segments or vertices)
	 * @param {number} vertexSpan 1 for segments (item j spans vertices j..j+1), 0 for vertices
	 * @param {?Array<boolean>} isUsable per-item filter, null when every item counts
	 */
	function buildChunkIndex(points, itemCount, vertexSpan, isUsable)
	{
		const size = Math.max(MIN_CHUNK_ITEMS, Math.ceil(Math.sqrt(Math.max(itemCount, 0))));
		const count = itemCount > 0 ? Math.ceil(itemCount / size) : 0;
		const latMin = [];
		const latMax = [];
		const lngMin = [];
		const lngMax = [];
		const cosLatMin = [];
		const usable = [];
		for (let c = 0; c < count; c++)
		{
			const from = c * size;
			const to = Math.min(from + size, itemCount);
			let loLat = Infinity;
			let hiLat = -Infinity;
			let loLng = Infinity;
			let hiLng = -Infinity;
			let hasItem = false;
			for (let i = from; i < to; i++)
			{
				if (isUsable !== null && !isUsable[i])
				{
					continue;
				}
				hasItem = true;
				for (let v = i; v <= i + vertexSpan; v++)
				{
					const point = points[v];
					loLat = Math.min(loLat, point[0]);
					hiLat = Math.max(hiLat, point[0]);
					loLng = Math.min(loLng, point[1]);
					hiLng = Math.max(hiLng, point[1]);
				}
			}
			latMin.push(loLat);
			latMax.push(hiLat);
			lngMin.push(loLng);
			lngMax.push(hiLng);
			// cos is decreasing in |lat|, so the box corner farthest from the equator gives the smallest
			// cos factor the haversine of any point in the box can carry.
			cosLatMin.push(Math.cos(toRad(Math.max(Math.abs(loLat), Math.abs(hiLat)))));
			usable.push(hasItem);
		}

		// hav(sigma) = hav(dLat) + cos(lat1) cos(lat2) hav(dLng): replacing both angular gaps by the
		// box-to-point gaps and cos(lat2) by the box minimum can only lower it. A NaN anywhere yields a
		// NaN bound, which compares false against the running best and simply leaves the run scanned.
		const boundMeters = (c, lat, lng, cosLat) => {
			if (!(cosLat >= 0))
			{
				return 0;
			}
			const dLat = Math.max(0, latMin[c] - lat, lat - latMax[c]);
			const dLng = Math.max(0, lngMin[c] - lng, lng - lngMax[c]);
			if (dLng > 180)
			{
				// The box wraps the antimeridian: the plain longitude gap overstates the separation.
				return 0;
			}
			const h = haversineTerm(dLat) + (cosLat * cosLatMin[c] * haversineTerm(dLng));

			return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h))) * BOUND_SLACK;
		};

		return { size, count, usable, boundMeters, bounds: new Array(count).fill(Infinity) };
	}

	/**
	 * Visits the chunks nearest-first and hands the ones that can still hold a winner to `scanChunk`,
	 * which scans them and returns the running best distance in meters.
	 * @param {object} index result of buildChunkIndex
	 * @param {[number, number]} point the query point
	 * @param {function(number): number} scanChunk
	 */
	function scanNearestChunks(index, point, scanChunk)
	{
		const { count, usable, bounds } = index;
		if (count === 0)
		{
			return;
		}
		const cosLat = Math.cos(toRad(point[0]));
		let nearest = -1;
		let nearestBound = Infinity;
		for (let c = 0; c < count; c++)
		{
			if (!usable[c])
			{
				continue;
			}
			const bound = index.boundMeters(c, point[0], point[1], cosLat);
			bounds[c] = bound;
			if (bound < nearestBound)
			{
				nearestBound = bound;
				nearest = c;
			}
		}
		if (nearest < 0)
		{
			return;
		}
		let best = scanChunk(nearest);
		for (let c = 0; c < count; c++)
		{
			if (c === nearest || !usable[c] || bounds[c] > best)
			{
				continue;
			}
			best = scanChunk(c);
		}
	}

	// Fraction (0..1) of the point's closest projection along segment a->b, in a local equirectangular
	// frame anchored at a (the same projection route-fanout uses for its lateral geometry). The metric
	// distance itself is measured with the shared haversine on the interpolated point, not from here.
	function projectionFraction(point, a, b)
	{
		const cos0 = Math.cos(toRad(a[0]));
		const ax = toRad(a[1]) * cos0;
		const ay = toRad(a[0]);
		const bx = toRad(b[1]) * cos0;
		const by = toRad(b[0]);
		const px = toRad(point[1]) * cos0;
		const py = toRad(point[0]);
		const abx = bx - ax;
		const aby = by - ay;
		const ab2 = (abx * abx) + (aby * aby);
		if (ab2 === 0)
		{
			return 0;
		}
		const t = (((px - ax) * abx) + ((py - ay) * aby)) / ab2;

		return Math.max(0, Math.min(1, t));
	}

	function interpolatePoint(a, b, t)
	{
		return [a[0] + (t * (b[0] - a[0])), a[1] + (t * (b[1] - a[1]))];
	}

	/**
	 * Binds a track to its per-segment gap test and chunk index so a whole render's worth of points can
	 * be projected against one prepared track (PERF-301): the render used to rebuild both for every
	 * significant point, which made the projection cost O(points x track) with two haversines per
	 * segment. The returned `project` gives the same {index, t, point} as a plain ascending scan - same
	 * winner, same tie-break on the lower segment index, same numbers.
	 * @param {Array<[number, number]>} trackPoints track vertices as [lat, lng]
	 * @param {{ gapMeters?: number }} [options]
	 * @returns {{ project: function([number, number]): ?{ index: number, t: number, point: [number, number] } }}
	 */
	function createTrackProjector(trackPoints, { gapMeters = Infinity } = {})
	{
		const points = Array.isArray(trackPoints) ? trackPoints : [];
		const segmentCount = points.length - 1;
		// The gap-bridge test is the one per-segment haversine that does not depend on the projected
		// point, so it is spent once per track instead of once per track and point - and not at all
		// when there is no gap limit to apply.
		let solid = null;
		if (gapMeters !== Infinity)
		{
			solid = [];
			for (let j = 0; j < segmentCount; j++)
			{
				solid.push(!(distanceMeters(points[j], points[j + 1]) > gapMeters));
			}
		}
		const index = buildChunkIndex(points, Math.max(segmentCount, 0), 1, solid);

		const project = (point) => {
			if (segmentCount < 1)
			{
				return null;
			}

			let bestIndex = -1;
			let bestDistance = Infinity;
			let bestT = 0;
			let bestPoint = null;
			const scanChunk = (c) => {
				const from = c * index.size;
				const to = Math.min(from + index.size, segmentCount);
				for (let j = from; j < to; j++)
				{
					if (solid !== null && !solid[j])
					{
						continue;
					}
					const a = points[j];
					const b = points[j + 1];
					const t = projectionFraction(point, a, b);
					const projected = interpolatePoint(a, b, t);
					const distance = distanceMeters(point, projected);
					// Chunks are visited nearest-first, so the lower index has to win a tie explicitly -
					// the ascending scan this replaces got that for free.
					if (distance < bestDistance || (distance === bestDistance && j < bestIndex))
					{
						bestDistance = distance;
						bestIndex = j;
						bestT = t;
						bestPoint = projected;
					}
				}

				return bestDistance;
			};
			scanNearestChunks(index, point, scanChunk);
			if (bestIndex < 0)
			{
				return null;
			}

			return { index: bestIndex, t: bestT, point: bestPoint };
		};

		return { project };
	}

	/**
	 * Nearest track VERTEX to a point (argmin over vertices, lowest index on a tie), prepared once per
	 * track. Same result as a plain ascending scan; -1 on an empty track.
	 * @param {Array<[number, number]>} trackPoints track vertices as [lat, lng]
	 * @returns {{ find: function([number, number]): number }}
	 */
	function createNearestVertexFinder(trackPoints)
	{
		const points = Array.isArray(trackPoints) ? trackPoints : [];
		const index = buildChunkIndex(points, points.length, 0, null);

		const find = (point) => {
			let best = -1;
			let bestDistance = Infinity;
			const scanChunk = (c) => {
				const from = c * index.size;
				const to = Math.min(from + index.size, points.length);
				for (let i = from; i < to; i++)
				{
					const distance = distanceMeters(points[i], point);
					if (distance < bestDistance || (distance === bestDistance && i < best))
					{
						bestDistance = distance;
						best = i;
					}
				}

				return bestDistance;
			};
			scanNearestChunks(index, point, scanChunk);

			return best;
		};

		return { find };
	}

	/**
	 * Nearest point on the track polyline to `point`, by great-circle distance (argmin over segments).
	 * Unlike the arrow's projectArrivalOntoTrack this is NOT time-aware: a plain significant marker has no
	 * approach direction to disambiguate a double pass, so the spatially closest solid segment wins.
	 * Segments longer than gapMeters are dashed bridges (GPS jumps), not drawn line, so they are skipped:
	 * a marker lands on the nearest SOLID segment, never on a gap bridge. Returns null when the track has
	 * no qualifying segment (fewer than two vertices, or every segment is a gap bridge).
	 * One-shot form of createTrackProjector: use the projector when the same track takes several points.
	 * @param {Array<[number, number]>} trackPoints track vertices as [lat, lng]
	 * @param {[number, number]} point the [lat, lng] to project
	 * @param {{ gapMeters?: number }} [options]
	 * @returns {?{ index: number, t: number, point: [number, number] }}
	 */
	function projectPointOntoTrack(trackPoints, point, options = {})
	{
		return createTrackProjector(trackPoints, options).project(point);
	}

	module.exports = {
		projectionFraction,
		interpolatePoint,
		projectPointOntoTrack,
		createTrackProjector,
		createNearestVertexFinder,
	};
});
