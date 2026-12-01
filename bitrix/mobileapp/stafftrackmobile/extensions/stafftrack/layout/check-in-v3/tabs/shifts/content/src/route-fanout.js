/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-fanout
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-fanout', (require, exports, module) => {
	// Only the point-to-point haversine metre is unified here (applyRunLengthFilter, decimateByDistance,
	// shiftPointToLane). The lateral-shift geometry below (project / unproject / pointToSegmentDistanceMeters
	// / segmentDistanceMeters / edgeBearing, all anchored to lat0) is an equirectangular projection, not a
	// point-to-point metre, so it stays local to route-fanout.
	const { distanceMeters } = require('stafftrack/check-in-v3/geo-distance');
	// SHARED_DISTANCE_METERS (TPL-02 #3) and MIN_SHARED_RUN_METERS (TPL-02 #4) come from the map-thresholds
	// contract module and are re-exported below. The geometry knobs below (PARALLEL_TOLERANCE_RAD,
	// STACK_STEP_METERS, FEATHER_METERS, DETECT_STEP_METERS, MAX_FANOUT_TRACK_POINTS) are spreading /
	// detection / DoS parameters, not "same place / short leg" thresholds, so they stay private here.
	const { SHARED_DISTANCE_METERS, MIN_SHARED_RUN_METERS } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/map-thresholds');
	const PARALLEL_TOLERANCE_RAD = (25 * Math.PI) / 180;
	const EARTH_RADIUS_M = 6_371_000;

	// Lateral deck-of-cards step per lane, in metres. The geometric pre-offset works in real
	// coordinates, so the step is zoom-dependent; this value is calibrated on the live check (isolated
	// on one line for easy tuning).
	const STACK_STEP_METERS = 6;
	// Length (metres, along the run) over which the lane shift feathers from 0 up to the full step at
	// each end of a shared run, so the shifted line rejoins the exact diverging geometry without a
	// kink. Kept below MIN_SHARED_RUN_METERS / 2 so even a minimal run reaches the full step mid-way.
	const FEATHER_METERS = 10;

	// The shared-edge detection is O(N^2) across the edges that survive the box gates (tracksWithinRange
	// and its per-edge twin in scanEdge). The server returns a whole day of points with
	// no cap and a subordinate can inflate a day with many auto check-ins, so an unbounded track could
	// freeze the manager's main JS thread on open (client-side DoS). Two bounds keep it in check: a lane
	// above MAX_FANOUT_TRACK_POINTS vertices drops out of the detection and is drawn at exact geometry,
	// so the scan the other lanes pay for is bounded by their own size (no deck-of-cards shift for that
	// lane, only the overlap disambiguation is lost, never route correctness); and each OTHER track a lane
	// is tested against is decimated to ~DETECT_STEP_METERS first, so a dense minute-by-minute track costs
	// a bounded number of comparisons. The step stays far below SHARED_DISTANCE_METERS (25 m), so the
	// shared-corridor detection is unchanged. A lane's own track is never decimated: its shifted
	// polyline must stay vertex-for-vertex with the original.
	//
	// The cap is sized on what a day of the tracker really emits and not on its daily budget: the budget
	// slows the stream down, it does not cut it off, so the worst day - the coarsening pinned at its
	// ceiling for twelve hours - reaches 8843 points and clears any cap derived from the budget. Set
	// below that emission, an honest dense day loses its fan-out (and stops disambiguating the colleagues
	// who walked with it) - and the guard exists for a track no honest day produces.
	const MAX_FANOUT_TRACK_POINTS = 9000;
	// Whole-pass bound on the O(N^2) scan, over the per-lane cap. A unit is one pair walked, plus
	// FULL_TEST_WORK_UNITS more when that pair reached the distance and bearing tests; spent, NO lane is
	// fanned out and the team is drawn at exact geometry. 25e6 units keep the two configurations this
	// branch accepted and let the scan peak near 88 ms in the scale of this branch - desktop only, never
	// measured on a phone, and the linear work is outside the count.
	const MAX_FANOUT_DETECTION_WORK = 25_000_000;
	// What one full distance/bearing test costs in units of one box-rejected pair. Not constant over the
	// family it was measured on - 18 at a share of full tests of 1.0, up to 31 near 0.17 - and this is the
	// conservative end: under-charging is what let a perpendicular pair of 3465-point lanes cost 1268 ms.
	// It lowers the middle of the distribution, not the peak above, which the box-rejected regime sets.
	const FULL_TEST_WORK_UNITS = 32;
	const DETECT_STEP_METERS = 6;
	// Floor for the cosine the box gates divide by, so a track near a pole cannot blow the longitude
	// margin up to Infinity: below it the margin already spans the globe and every pair passes the gate.
	const MIN_GATE_COSINE = 1e-6;

	const toRad = (deg) => (deg * Math.PI) / 180;
	const toDeg = (rad) => (rad * 180) / Math.PI;

	const project = (point, lat0) => ({
		x: toRad(point.lon) * Math.cos(toRad(lat0)) * EARTH_RADIUS_M,
		y: toRad(point.lat) * EARTH_RADIUS_M,
	});

	const unproject = (xy, lat0) => ({
		lat: toDeg(xy.y / EARTH_RADIUS_M),
		lon: toDeg(xy.x / (Math.cos(toRad(lat0)) * EARTH_RADIUS_M)),
	});

	const isFinitePoint = (point) => point != null
		&& Number.isFinite(point.lat)
		&& Number.isFinite(point.lon);

	// Detection frame of one track: longitude in radians, northing in metres and the vertex cosine, all
	// in typed arrays, so the pairwise scan below works on numbers only - no Math.cos and no short-lived
	// {x, y} per compared pair of edges. A vertex x is still built as `lonRad * cos(lat0) * EARTH_RADIUS_M`
	// with lat0 taken from the reference vertex of the edge it is measured against, exactly as projecting
	// each point per call did, so the detection decides on the same numbers. The track box and the per-edge
	// boxes (same units) feed the gates below; minCosLat sets their longitude margin.
	const buildDetectionFrame = (track) => {
		const count = track.length;
		const edgeCount = Math.max(count - 1, 0);
		const lonRad = new Float64Array(count);
		const northing = new Float64Array(count);
		const cosLat = new Float64Array(count);
		const edgeMinLonRad = new Float64Array(edgeCount);
		const edgeMaxLonRad = new Float64Array(edgeCount);
		const edgeMinNorthing = new Float64Array(edgeCount);
		const edgeMaxNorthing = new Float64Array(edgeCount);
		let minLonRad = Infinity;
		let maxLonRad = -Infinity;
		let minNorthing = Infinity;
		let maxNorthing = -Infinity;
		let minCosLat = 1;

		for (let i = 0; i < count; i++)
		{
			const latRad = toRad(track[i].lat);
			lonRad[i] = toRad(track[i].lon);
			northing[i] = latRad * EARTH_RADIUS_M;
			cosLat[i] = Math.cos(latRad);
			minLonRad = Math.min(minLonRad, lonRad[i]);
			maxLonRad = Math.max(maxLonRad, lonRad[i]);
			minNorthing = Math.min(minNorthing, northing[i]);
			maxNorthing = Math.max(maxNorthing, northing[i]);
			minCosLat = Math.min(minCosLat, cosLat[i]);
		}

		for (let e = 0; e < edgeCount; e++)
		{
			edgeMinLonRad[e] = Math.min(lonRad[e], lonRad[e + 1]);
			edgeMaxLonRad[e] = Math.max(lonRad[e], lonRad[e + 1]);
			edgeMinNorthing[e] = Math.min(northing[e], northing[e + 1]);
			edgeMaxNorthing[e] = Math.max(northing[e], northing[e + 1]);
		}

		return {
			count,
			lonRad,
			northing,
			cosLat,
			edgeMinLonRad,
			edgeMaxLonRad,
			edgeMinNorthing,
			edgeMaxNorthing,
			minLonRad,
			maxLonRad,
			minNorthing,
			maxNorthing,
			minCosLat,
		};
	};

	// Two tracks can only hold a shared run if their boxes still overlap once grown by
	// SHARED_DISTANCE_METERS. Northing is a metre and frame-independent; longitude is grown by the margin
	// taken at the smallest cosine in the team, which is the widest that distance can get in longitude
	// anywhere on these tracks - so a pair the gate drops could never have passed the distance test. A
	// team spread across the city skips the scan track by track this way (scanEdge applies the same
	// test edge by edge, which is what keeps a long shared corridor from being scanned end to end).
	const tracksWithinRange = (own, other, lonMarginRad) => (
		own.minNorthing - SHARED_DISTANCE_METERS <= other.maxNorthing
		&& own.maxNorthing + SHARED_DISTANCE_METERS >= other.minNorthing
		&& own.minLonRad - lonMarginRad <= other.maxLonRad
		&& own.maxLonRad + lonMarginRad >= other.minLonRad
	);

	// Distance from vertex `p` of `point` to edge `s` of `segment`, in the local frame anchored to the
	// latitude the caller passes (the first vertex of the edge, as the per-point projection used).
	const pointToSegmentDistanceMeters = (point, p, segment, s, cosLat0) => {
		const px = (point.lonRad[p] * cosLat0) * EARTH_RADIUS_M;
		const py = point.northing[p];
		const ax = (segment.lonRad[s] * cosLat0) * EARTH_RADIUS_M;
		const ay = segment.northing[s];
		const abx = ((segment.lonRad[s + 1] * cosLat0) * EARTH_RADIUS_M) - ax;
		const aby = segment.northing[s + 1] - ay;
		const ab2 = (abx * abx) + (aby * aby);
		let t = ab2 > 0 ? (((px - ax) * abx) + ((py - ay) * aby)) / ab2 : 0;
		t = Math.max(0, Math.min(1, t));
		const cx = ax + (t * abx);
		const cy = ay + (t * aby);

		return Math.sqrt(((px - cx) ** 2) + ((py - cy) ** 2));
	};

	const segmentDistanceMeters = (own, e, other, f) => Math.min(
		pointToSegmentDistanceMeters(own, e, other, f, other.cosLat[f]),
		pointToSegmentDistanceMeters(own, e + 1, other, f, other.cosLat[f]),
		pointToSegmentDistanceMeters(other, f, own, e, own.cosLat[e]),
		pointToSegmentDistanceMeters(other, f + 1, own, e, own.cosLat[e]),
	);

	const edgeBearing = (frame, e, cosLat0) => Math.atan2(
		frame.northing[e + 1] - frame.northing[e],
		((frame.lonRad[e + 1] * cosLat0) * EARTH_RADIUS_M) - ((frame.lonRad[e] * cosLat0) * EARTH_RADIUS_M),
	);

	const isParallel = (own, e, other, f) => {
		const cosLat0 = own.cosLat[e];
		let diff = Math.abs(edgeBearing(own, e, cosLat0) - edgeBearing(other, f, cosLat0)) % (2 * Math.PI);
		if (diff > Math.PI)
		{
			diff = (2 * Math.PI) - diff;
		}

		return Math.min(diff, Math.PI - diff) <= PARALLEL_TOLERANCE_RAD;
	};

	// Returns the work this edge cost the scan, negated when the edge turned out to be shared. One number
	// instead of a flag and an out-parameter keeps the counting out of the hot inner loop: a pair the box
	// rejects pays nothing, because the pairs walked are charged once per other track.
	const scanEdge = (own, edge, others, lonMarginRad) => {
		// This edge's box, grown by the shared distance: an edge outside it cannot be within that distance,
		// so it is skipped before any projection or square root (same reasoning as tracksWithinRange).
		const minNorthing = own.edgeMinNorthing[edge] - SHARED_DISTANCE_METERS;
		const maxNorthing = own.edgeMaxNorthing[edge] + SHARED_DISTANCE_METERS;
		const minLonRad = own.edgeMinLonRad[edge] - lonMarginRad;
		const maxLonRad = own.edgeMaxLonRad[edge] + lonMarginRad;
		let units = 0;

		for (let o = 0; o < others.length; o++)
		{
			const other = others[o];
			const otherEdges = other.count - 1;
			for (let f = 0; f < otherEdges; f++)
			{
				if (
					other.edgeMinNorthing[f] > maxNorthing
					|| other.edgeMaxNorthing[f] < minNorthing
					|| other.edgeMinLonRad[f] > maxLonRad
					|| other.edgeMaxLonRad[f] < minLonRad
				)
				{
					continue;
				}

				units += FULL_TEST_WORK_UNITS;
				if (
					segmentDistanceMeters(own, edge, other, f) <= SHARED_DISTANCE_METERS
					&& isParallel(own, edge, other, f)
				)
				{
					return -(units + f + 1);
				}
			}

			units += otherEdges;
		}

		return units;
	};

	const applyRunLengthFilter = (shared, track) => {
		let runStart = -1;
		for (let e = 0; e <= shared.length; e++)
		{
			const inRun = e < shared.length && shared[e];
			if (inRun && runStart === -1)
			{
				runStart = e;
			}
			else if (!inRun && runStart !== -1)
			{
				let runLength = 0;
				for (let k = runStart; k < e; k++)
				{
					runLength += distanceMeters([track[k].lat, track[k].lon], [track[k + 1].lat, track[k + 1].lon]);
				}
				if (runLength < MIN_SHARED_RUN_METERS)
				{
					for (let k = runStart; k < e; k++)
					{
						shared[k] = false;
					}
				}
				runStart = -1;
			}
		}
	};

	// Feather factor (0..1) per vertex: 0 for vertices outside every shared run, and inside a run it
	// ramps up from 0 at each run boundary to 1 once the vertex is FEATHER_METERS (arc length) away
	// from both ends. This is the taper that keeps the shifted line joined to the exact geometry.
	const buildFeather = (shared, edgeLen, vertexCount) => {
		const feather = new Array(vertexCount).fill(0);
		let runStartVertex = -1;

		const closeRun = (startV, endV) => {
			// vertices startV..endV inclusive; edges startV..endV-1 are shared.
			let runLength = 0;
			for (let e = startV; e < endV; e++)
			{
				runLength += edgeLen[e];
			}

			// A single-edge run (two vertices, both run boundaries) has no interior vertex to carry a
			// plateau, so the arc-length ramp leaves both ends at 0 and the whole edge stays unshifted:
			// the divergence would then depend on how densely the line happens to be sampled, not on the
			// lane. Offset both vertices by the step the run length allows (the full step once the run is
			// at least 2 * FEATHER_METERS) so a lone long edge fans out the same as a densely sampled one.
			// This trades the feathered seam on this edge for a visible, density-independent divergence,
			// which is the intended behaviour for a run that is a single sparse edge.
			if (endV - startV === 1)
			{
				const level = Math.max(0, Math.min(1, runLength / (2 * FEATHER_METERS)));
				feather[startV] = level;
				feather[endV] = level;

				return;
			}

			let fromStart = 0;
			for (let v = startV; v <= endV; v++)
			{
				if (v > startV)
				{
					fromStart += edgeLen[v - 1];
				}
				const toEnd = runLength - fromStart;
				feather[v] = Math.max(0, Math.min(1, fromStart / FEATHER_METERS, toEnd / FEATHER_METERS));
			}
		};

		const edgeCount = vertexCount - 1;
		for (let e = 0; e <= edgeCount; e++)
		{
			const inRun = e < edgeCount && shared[e];
			if (inRun && runStartVertex === -1)
			{
				runStartVertex = e;
			}
			else if (!inRun && runStartVertex !== -1)
			{
				closeRun(runStartVertex, e);
				runStartVertex = -1;
			}
		}

		return feather;
	};

	// Builds the shifted polyline for one lane: every vertex inside a shared run is moved along the
	// averaged unit normal of its adjacent edges by `lane * STACK_STEP_METERS * feather`, feathered to
	// 0 at the run boundaries. The averaged unit normal (magnitude <= 1 at a bend, never a miter blow-
	// up) plus the feather keep the offset geometry from self-intersecting on curves. The shift sign is
	// the same for every lane (single side -> a growing deck of cards). Vertices with zero shift keep
	// their exact original coordinates, so diverging stretches and lane 0 are unchanged.
	const buildShiftedTrack = (track, shared, lane) => {
		if (lane === 0 || track.length < 2)
		{
			return track.map((point) => ({ lat: point.lat, lon: point.lon }));
		}

		const lat0 = track[0].lat;
		const projected = track.map((point) => project(point, lat0));
		const edgeCount = track.length - 1;

		const edgeLen = new Array(edgeCount).fill(0);
		const dir = new Array(edgeCount);
		for (let e = 0; e < edgeCount; e++)
		{
			const dx = projected[e + 1].x - projected[e].x;
			const dy = projected[e + 1].y - projected[e].y;
			const len = Math.hypot(dx, dy);
			edgeLen[e] = len;
			dir[e] = len > 0 ? { x: dx / len, y: dy / len } : { x: 0, y: 0 };
		}

		const feather = buildFeather(shared, edgeLen, track.length);

		// Unit normal of an edge direction, one consistent side for every lane and vertex.
		const edgeNormal = (edge) => ({ x: -dir[edge].y, y: dir[edge].x });
		const normalAt = (v) => {
			let nx = 0;
			let ny = 0;
			if (v > 0)
			{
				const n = edgeNormal(v - 1);
				nx += n.x;
				ny += n.y;
			}
			if (v < edgeCount)
			{
				const n = edgeNormal(v);
				nx += n.x;
				ny += n.y;
			}
			const len = Math.hypot(nx, ny);

			return len > 0 ? { x: nx / len, y: ny / len } : { x: 0, y: 0 };
		};

		const step = lane * STACK_STEP_METERS;

		return track.map((point, v) => {
			const shiftMeters = step * feather[v];
			if (shiftMeters === 0)
			{
				return { lat: point.lat, lon: point.lon };
			}

			const normal = normalAt(v);

			return unproject(
				{
					x: projected[v].x + (normal.x * shiftMeters),
					y: projected[v].y + (normal.y * shiftMeters),
				},
				lat0,
			);
		});
	};

	// Keeps the first and last vertex and drops interior vertices closer than stepMeters to the last kept
	// one, preserving the shape at ~stepMeters resolution. Used only to thin the OTHER tracks fed to the
	// detection, so it never affects a lane's own shifted polyline.
	const decimateByDistance = (track, stepMeters) => {
		if (!Array.isArray(track) || track.length <= 2)
		{
			return Array.isArray(track) ? track : [];
		}

		const out = [track[0]];
		let last = track[0];
		for (let i = 1; i < track.length - 1; i++)
		{
			if (distanceMeters([last.lat, last.lon], [track[i].lat, track[i].lon]) >= stepMeters)
			{
				out.push(track[i]);
				last = track[i];
			}
		}
		out.push(track[track.length - 1]);

		return out;
	};

	/**
	 * Deck-of-cards fan-out for a set of team routes (geometric pre-offset).
	 *
	 * Detection is unchanged from the native-offset version: edge by edge it decides whether an edge
	 * belongs to a shared near-parallel run with another route (segment distance <= SHARED_DISTANCE_METERS
	 * AND near-parallel within PARALLEL_TOLERANCE_RAD), stitches consecutive shared edges into runs and
	 * drops runs shorter than MIN_SHARED_RUN_METERS. The near-parallel gate rejects star crossings so
	 * their middle route gets no stub. The OUTPUT is a SHIFTED POLYLINE with real coordinates, not a
	 * per-edge pixel offset mask, so the caller draws one
	 * seamless line (no native line-offset, no seam) and lands the START / markers / arrows on the same
	 * shifted vector.
	 *
	 * @param {Array<{ lane: number, track: Array<{ lat: number, lon: number }> }>} entries
	 *        lane is the employee's fixed team index (same basis as the palette colour); non-finite
	 *        vertices are dropped and tracks left with fewer than two finite points are ignored.
	 * @returns {Map<number, Array<{ lat: number, lon: number }>>} lane -> shifted track. Non-finite input
	 *        vertices are dropped first, so the shifted track is vertex-for-vertex with the surviving
	 *        finite input vertices (order preserved): a vertex inside a shared run is offset by
	 *        `lane * STACK_STEP_METERS`, feathered to 0 at the boundaries of a multi-vertex run; a
	 *        single-edge run has no interior vertex, so it is offset by the step its length allows (no
	 *        feathered seam) to still fan out. Every other vertex and lane 0 keep their exact coordinates,
	 *        as does every vertex of a lane above MAX_FANOUT_TRACK_POINTS (that lane alone skips fan-out)
	 *        and every lane at all once the detection pass spends MAX_FANOUT_DETECTION_WORK.
	 */
	const computeFanout = (entries) => computeFanoutReport(entries).shiftedByLane;

	/**
	 * @typedef {object} FanoutReport
	 * @property {Map<number, Array<{ lat: number, lon: number }>>} shiftedByLane what computeFanout hands
	 *           back: lane -> shifted track.
	 * @property {?('lane-cap'|'budget')} degraded which of the two thresholds the pass ran into, or null
	 *           when it ran whole. 'budget' outranks 'lane-cap': it leaves the WHOLE team at exact
	 *           geometry, while a capped lane only takes itself out of the detection.
	 * @property {Array<number>} flatLanes lanes handed back at exact geometry although they took part in a
	 *           team of two or more - the ones the vertex cap left out, or every one of them once the
	 *           budget ran out.
	 * @property {Array<number>} sanitizedLanes lanes that had non-finite vertices dropped. Their shifted
	 *           track is no longer vertex-for-vertex with the track it was built from, so the caller draws
	 *           them at exact geometry too (route-assets) - the one of the three that nothing says aloud.
	 */

	/**
	 * The fan-out and what it had to give up to finish. Two thresholds and one sanitising pass end in
	 * lanes lying on one another, and none of the three is visible in what is drawn: two colleagues
	 * walking the same street and two colleagues the detection gave up on look exactly alike, to the user
	 * and to support both. So the pass says what it did, and the caller carries it out to where it can be
	 * read (extension.js, the perf point of the team redraw).
	 *
	 * @param {Array<{ lane: number, track: Array<{ lat: number, lon: number }> }>} entries see computeFanout
	 * @returns {FanoutReport}
	 */
	const computeFanoutReport = (entries) => {
		const result = new Map();
		// Sanitise first: drop non-finite vertices from every track before detection and the shifted-line
		// build. A NaN lat/lon otherwise never satisfies `dist < bestDist` in shiftPointToLane, leaving
		// `best` at 0, and leaks straight into the shifted line and the markers/arrows anchored to it.
		// Tracks left with fewer than two finite vertices are ignored, and the vertex-cap guard below
		// counts the surviving finite vertices.
		const sanitizedLanes = [];
		const valid = (Array.isArray(entries) ? entries : [])
			.filter((entry) => entry && Array.isArray(entry.track))
			.map((entry) => {
				const track = entry.track.filter(isFinitePoint);
				if (track.length !== entry.track.length)
				{
					sanitizedLanes.push(entry.lane);
				}

				return { lane: entry.lane, track };
			})
			.filter((entry) => entry.track.length >= 2);

		// DoS guard, lane by lane: a track past the vertex cap degrades to exact geometry (drawn straight,
		// no shift) and stays out of the detection on BOTH sides, so what the remaining lanes scan is
		// bounded by their own size; they still fan out among themselves. Scanning the capped lane as an
		// other track would keep it geometrically cleaner, but it puts the very input the cap exists to
		// bound back in the O(N^2) loop: measured on three lanes (9928 + 3400 + 3438 points) it costs
		// 135 ms against 60 ms, and 219 ms once the capped day is twice as long, while the excluding
		// variant stays at 60 ms. The price of excluding it is local: a colleague who shared a street with
		// the capped lane is no longer stepped aside from it.
		// Runs BEFORE the work budget below, which is then spent only on what survives here: one inflated day
		// among ordinary ones is a different question from a team dense enough as a whole.
		const spread = [];
		const cappedLanes = [];
		valid.forEach((entry) => {
			if (entry.track.length > MAX_FANOUT_TRACK_POINTS)
			{
				result.set(entry.lane, entry.track.map((point) => ({ lat: point.lat, lon: point.lon })));
				cappedLanes.push(entry.lane);

				return;
			}

			spread.push(entry);
		});

		// Each track is decimated and projected ONCE, not once per lane it is compared against: the
		// decimated copy is what every other lane scans, the full copy is what that lane scans with (its
		// own shifted polyline must stay vertex-for-vertex with the original).
		const ownFrames = spread.map((entry) => buildDetectionFrame(entry.track));
		const otherFrames = spread.map((entry) => buildDetectionFrame(
			decimateByDistance(entry.track, DETECT_STEP_METERS),
		));

		// SHARED_DISTANCE_METERS as longitude, at the smallest cosine among the lanes that take part in the
		// detection: the margin the box gates grow by, never narrower than the distance test they stand in
		// front of.
		const minCosLat = Math.max(
			ownFrames.reduce((smallest, frame) => Math.min(smallest, frame.minCosLat), 1),
			MIN_GATE_COSINE,
		);
		const lonMarginRad = SHARED_DISTANCE_METERS / (minCosLat * EARTH_RADIUS_M);

		// One fixed scan order (by lane, the employee's team index), so how early scanEdge exits - and with it
		// the work counted below - follows the geometry and not the order the entries arrived in: on a pair
		// walking a corridor plus a third lane sharing their box, input order alone moved work by 1.67x.
		const scanOrder = spread
			.map((entry, index) => index)
			.sort((a, b) => (spread[a].lane - spread[b].lane) || (a - b));
		const othersByIndex = ownFrames.map((own, index) => scanOrder
			.filter((i) => i !== index && tracksWithinRange(own, otherFrames[i], lonMarginRad))
			.map((i) => otherFrames[i]));

		// Whole-pass guard: spent, the scan is abandoned where it stands and the whole team is drawn at exact
		// geometry - lanes that shared a street are left lying on one another. Checked after each own edge and
		// not before it, so the verdict is exactly "the whole pass costs more than the budget".
		const sharedByIndex = [];
		let work = 0;
		let overBudget = false;
		for (let index = 0; index < spread.length && !overBudget; index++)
		{
			const { track } = spread[index];
			const own = ownFrames[index];
			const others = othersByIndex[index];

			const shared = new Array(track.length - 1).fill(false);
			if (others.length > 0)
			{
				for (let e = 0; e < track.length - 1; e++)
				{
					const spent = scanEdge(own, e, others, lonMarginRad);
					shared[e] = spent < 0;
					work += Math.abs(spent);
					if (work > MAX_FANOUT_DETECTION_WORK)
					{
						overBudget = true;
						break;
					}
				}
			}

			if (!overBudget)
			{
				applyRunLengthFilter(shared, track);
				sharedByIndex.push(shared);
			}
		}

		spread.forEach((entry, index) => {
			result.set(entry.lane, overBudget
				? entry.track.map((point) => ({ lat: point.lat, lon: point.lon }))
				: buildShiftedTrack(entry.track, sharedByIndex[index], entry.lane));
		});

		return {
			shiftedByLane: result,
			degraded: fanoutDegradation(overBudget, cappedLanes),
			flatLanes: overBudget
				? [...cappedLanes, ...spread.map((entry) => entry.lane)]
				: cappedLanes,
			sanitizedLanes,
		};
	};

	const fanoutDegradation = (overBudget, cappedLanes) => {
		if (overBudget)
		{
			return 'budget';
		}

		return cappedLanes.length > 0 ? 'lane-cap' : null;
	};

	/**
	 * Moves an arbitrary point onto a lane's shifted polyline by the shift vector of the nearest track
	 * vertex: `point + (shiftedTrack[k] - track[k])`, where k is the vertex of the ORIGINAL track
	 * closest to `point`. Lets markers and arrows follow the shifted line without re-running detection.
	 * @param {Array<{ lat: number, lon: number }>} track original track (vertex-aligned with shiftedTrack)
	 * @param {Array<{ lat: number, lon: number }>} shiftedTrack shifted track from computeFanout
	 * @param {{ lat: number, lon?: number, lng?: number } | [number, number]} point
	 * @returns {{ lat: number, lon: number }} the point moved by the nearest vertex's shift vector
	 */
	const shiftPointToLane = (track, shiftedTrack, point) => {
		const target = Array.isArray(point)
			? { lat: point[0], lon: point[1] }
			: { lat: point.lat, lon: point.lon ?? point.lng };

		if (
			!Array.isArray(track)
			|| !Array.isArray(shiftedTrack)
			|| track.length === 0
			|| track.length !== shiftedTrack.length
		)
		{
			return { lat: target.lat, lon: target.lon };
		}

		let best = 0;
		let bestDist = Infinity;
		for (let i = 0; i < track.length; i++)
		{
			const dist = distanceMeters([track[i].lat, track[i].lon], [target.lat, target.lon]);
			if (dist < bestDist)
			{
				bestDist = dist;
				best = i;
			}
		}

		return {
			lat: target.lat + (shiftedTrack[best].lat - track[best].lat),
			lon: target.lon + (shiftedTrack[best].lon - track[best].lon),
		};
	};

	module.exports = {
		computeFanout,
		computeFanoutReport,
		shiftPointToLane,
		SHARED_DISTANCE_METERS,
		MIN_SHARED_RUN_METERS,
		STACK_STEP_METERS,
		MAX_FANOUT_TRACK_POINTS,
		MAX_FANOUT_DETECTION_WORK,
	};
});
