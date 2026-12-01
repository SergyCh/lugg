/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-heading
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-heading', (require, exports, module) => {
	const { distanceMeters, initialBearingDegrees } = require('stafftrack/check-in-v3/geo-distance');

	// The big arrows that stand BESIDE the route and say which way the day ran.
	//
	// This module only says WHERE an arrow could stand and which way it would point. Which of them are
	// actually drawn is decided by the map (location check-in-map.js), because that is the only place that
	// knows the camera - and "does this stretch of line need an arrow" is a question about the screen, not
	// about the ground. So what is produced here is a dense ladder of CANDIDATES along the whole drawn
	// route, in order, and the map keeps roughly one per screenful of line.
	//
	// The earlier rule put exactly one arrow in the middle of each drawn segment, and segments are cut only
	// where the connection dropped. So the number of arrows was governed by how many times the GPS failed:
	// a day with no gaps got a single arrow for the whole route, while a short dashed hop between two
	// visible points always got one of its own. Both are the wrong question.
	const CANDIDATE_STEP_METERS = 50;
	// A ceiling on how many candidates a single day may produce. Past this the ladder is thinned instead:
	// a very long day gets coarser candidates rather than a point every fifty metres of it. They are
	// features of one symbol layer and cost the map far less than the dom nodes they used to be, but the
	// whole ladder still rides the bridge on every delivery and is walked again on every camera move.
	const MAX_CANDIDATES = 120;

	// How far a neighbouring edge may lean off the bearing an arrow is drawn at and still count as part of
	// the same straight stretch. Measured against the ARROW's own bearing, never against the edge before
	// it: a run of edges each a few degrees off the last is an arc, and an arrow laid along its first edge
	// crosses the line it is meant to stand beside.
	const STRAIGHT_TOLERANCE_DEG = 20;

	const usablePoints = (segment) => (Array.isArray(segment?.points) ? segment.points : []);

	// The drawn route is [lat, lng] pairs; the shared bearing takes the { lat, lon } point the tracker
	// carries. Restating the pair here is the whole of the difference - a second copy of the formula
	// would be a second chance to disagree about north.
	const asPoint = (pair) => ({ lat: pair[0], lon: pair[1] });

	// Shortest turn between two bearings, in degrees, 0..180.
	function angleBetween(a, b)
	{
		const delta = Math.abs(a - b) % 360;

		return delta > 180 ? 360 - delta : delta;
	}

	/**
	 * A ground length at this latitude restated in Web Mercator metres - what one metre of the projection
	 * measures at the equator.
	 *
	 * The map draws in that projection, where a screen pixel covers 78271.51696 * cos(latitude) / 2^zoom
	 * metres of ground: the further from the equator, the less ground a pixel holds. Dividing by the same
	 * cosine cancels the latitude out of that, so a length in these units turns into pixels by the zoom
	 * alone - the SAME stretch measures longer here the further north it lies, which is exactly how much
	 * more of the screen it takes up there. (The per-pixel figure is the 512 px world of MapLibre GL,
	 * worldSize = 512 * 2^zoom - the heading layer's thresholds divide the same number.)
	 * @param {number} groundMeters
	 * @param {number} lat
	 * @returns {number}
	 */
	function toMercatorMeters(groundMeters, lat)
	{
		return groundMeters / Math.cos((lat * Math.PI) / 180);
	}

	/**
	 * Every edge of a drawn segment measured and aimed once, so that the walk below and the straight runs
	 * it measures read the same numbers instead of computing them again per candidate.
	 * @param {Array<[number, number]>} points
	 * @returns {{points: Array, lengths: Array<number>, bearings: Array<number>, total: number}}
	 */
	function measureSegment(points)
	{
		const lengths = [];
		const bearings = [];
		let total = 0;

		for (let i = 1; i < points.length; i++)
		{
			const length = distanceMeters(points[i - 1], points[i]);
			lengths.push(length);
			bearings.push(initialBearingDegrees(asPoint(points[i - 1]), asPoint(points[i])));
			total += length;
		}

		return {
			points, lengths, bearings, total,
		};
	}

	/**
	 * The straight stretch of drawn line a candidate stands on, in metres of ground: the edge its bearing
	 * was read off, plus every neighbour on either side that carries on in the same direction.
	 *
	 * This is what the map decides by whether to draw the arrow at all. An arrow is a fixed number of
	 * pixels long whatever the zoom, so on a day seen whole it spans ground the person never walked in one
	 * direction - and an arrow reaching across a bend says the day ran a way it did not. Which of the two
	 * lengths is longer is a question about the zoom and belongs to the renderer; the measure is all this
	 * side can answer.
	 *
	 * An edge of no length is stepped over rather than ending the run: the median of a smoothing window
	 * can leave two neighbouring vertices on one point, and such an edge reads as due north whatever the
	 * way was - it has no direction to disagree with and no length to add.
	 * @param {{lengths: Array<number>, bearings: Array<number>}} measured
	 * @param {number} edgeIndex the edge the candidate's bearing came from
	 * @returns {number}
	 */
	function straightRunMeters(measured, edgeIndex)
	{
		const { lengths, bearings } = measured;
		const bearing = bearings[edgeIndex];
		let total = lengths[edgeIndex];

		const walk = (step) => {
			for (let i = edgeIndex + step; i >= 0 && i < lengths.length; i += step)
			{
				if (lengths[i] === 0)
				{
					continue;
				}

				if (!Number.isFinite(bearings[i]) || angleBetween(bearings[i], bearing) > STRAIGHT_TOLERANCE_DEG)
				{
					return;
				}

				total += lengths[i];
			}
		};

		walk(-1);
		walk(1);

		return total;
	}

	/**
	 * Candidate positions for the direction arrow, walked along the drawn route at a steady interval.
	 *
	 * Walking by LENGTH rather than by vertex matters on a real track: vertices bunch up wherever the
	 * person slowed down, so every Nth vertex would crowd the arrows exactly where nothing is happening.
	 *
	 * Gap bridges take part like any other stretch. An arrow on a bridge claims only the direction of
	 * travel, and that is known - he was at one end and then at the other - unlike the path, which is not.
	 *
	 * Each candidate also carries the room it has - the straight stretch it stands on, in the Mercator
	 * metres the map's own thresholds are held in (straightRunMeters, toMercatorMeters). It is measured on
	 * the SAME edge the bearing came from, so the rule that reads it cuts the arrow that overshoots and
	 * not another one.
	 *
	 * @param {Array<{ gap: boolean, points: Array<[number, number]> }>} segments as drawn, so on the team
	 *   map these are already the fanned-out coordinates and the arrows land beside the drawn line.
	 * @param {{ stepMeters?: number, maxCandidates?: number }} [options]
	 * @returns {Array<{ lat: number, lng: number, bearing: number, straightMercatorMeters: number }>} in
	 *   route order
	 */
	function buildHeadingCandidates(segments, { stepMeters, maxCandidates = MAX_CANDIDATES } = {})
	{
		if (!Array.isArray(segments))
		{
			return [];
		}

		const drawn = segments
			.filter((segment) => usablePoints(segment).length >= 2)
			.map((segment) => measureSegment(usablePoints(segment)));
		const totalLength = drawn.reduce((sum, segment) => sum + segment.total, 0);
		if (totalLength <= 0)
		{
			return [];
		}

		const requested = Number.isFinite(stepMeters) && stepMeters > 0 ? stepMeters : CANDIDATE_STEP_METERS;
		const cap = Number.isFinite(maxCandidates) && maxCandidates > 0 ? maxCandidates : MAX_CANDIDATES;
		const step = Math.max(requested, totalLength / cap);

		const candidates = [];
		// The walk is continuous ACROSS segments: restarting the count at every gap would bunch arrows
		// around the bridges, which is the crowding the old rule suffered from in the first place.
		let sinceLast = step / 2;

		drawn.forEach((segment) => {
			const points = segment.points;
			for (let i = 1; i < points.length; i++)
			{
				const from = points[i - 1];
				const to = points[i];
				const edge = segment.lengths[i - 1];
				if (edge <= 0)
				{
					continue;
				}

				let walked = 0;
				while (sinceLast + (edge - walked) >= step)
				{
					walked += step - sinceLast;
					sinceLast = 0;

					const along = walked / edge;
					const bearing = segment.bearings[i - 1];
					if (Number.isFinite(bearing))
					{
						const lat = from[0] + ((to[0] - from[0]) * along);
						candidates.push({
							lat,
							lng: from[1] + ((to[1] - from[1]) * along),
							bearing,
							straightMercatorMeters: toMercatorMeters(straightRunMeters(segment, i - 1), lat),
						});
					}
				}
				sinceLast += edge - walked;
			}
		});

		return candidates;
	}

	module.exports = {
		buildHeadingCandidates,
		CANDIDATE_STEP_METERS,
		MAX_CANDIDATES,
	};
});
