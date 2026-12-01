/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/live-path-coverage
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/live-path-coverage', (require, exports, module) => {
	const { crossTrackDistanceMeters } = require('stafftrack/check-in-v3/geo-distance');
	const {
		buildEdgeIndex,
		edgesNear,
		EDGE_INDEX_REACH_METERS,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/edge-index');

	/**
	 * How far an observed fix may stand off the drawn line and still be counted as carried by it. The
	 * number is the corridor the simplifier of the tracker releases its polyline within
	 * (`THRESHOLDS.DEVIATION_BASE_METERS` of `stafftrack/check-in-v3/auto-check-in/track-simplifier`),
	 * so a fix inside it is one the drawn geometry already stands for within its own guarantee.
	 *
	 * The base corridor and not the coarsened cap of 40 m: the map knows nothing of the daily budget the
	 * coarsening follows, and the two errors are not each other's mirror. A fix wrongly called covered
	 * erases a stretch of the way that nothing else recorded; a fix wrongly called uncovered is drawn over
	 * a line running within 20 m of it, and at the scale of the map the two strokes coincide.
	 */
	const COVERAGE_THRESHOLD_METERS = 20;

	/**
	 * The fold of a moment the line already TELLS. Two receivers of one walk - the tracker's session
	 * and the screen's - drift apart by their joint noise, and past the corridor above that drift drew
	 * the same walk twice, two nearly parallel lines (field defect P1). A fix is folded when the line
	 * carries edges of ITS OWN MOMENT (within FOLD_WINDOW_SEC - the cadence and acceptance latency of
	 * the two sessions) and the fix stands within FOLD_BAND_METERS of those edges - the joint noise of
	 * two series off one chip. Outside the band the fix is a truth the line does not tell (a stuck
	 * line, a missed detour) and is drawn however the moments align; with no edges of its moment at
	 * all - the tracker silent through it, the very case of the ticket - the way is drawn whole. A fix
	 * NEWER than the newest vertex of the line is never folded at all, whatever edges the window would
	 * reach back to: the way walked past the end of the line is the tail this feature exists to draw. The
	 * bench (live-path-duplication.js) holds the erase of this fold to the band even with two fully
	 * independent receivers, which overstates the field: one chip shares its systematic error.
	 */
	const FOLD_WINDOW_SEC = 120;
	const FOLD_BAND_METERS = 40;

	/**
	 * The drawn geometry as one flat run of edges. A segment of a single vertex spans no stretch of the
	 * way and contributes nothing: there is no distance to a line that has no direction.
	 *
	 * @param {Array<Array<[number, number]>>} geometry drawn solid segments, each a list of [lat, lon]
	 * @returns {Array<[{ lat: number, lon: number }, { lat: number, lon: number }]>}
	 */
	// One prepared set of edges per drawn geometry: the geometry array is rebuilt whole when the route
	// changes (route-assets), so its identity is the identity of the line - and between changes every
	// accepted fix re-reads the same line. Rebuilding the edges then would put a full materialisation
	// of a thousands-vertex route on the map's JS thread once a fix, for nothing new.
	const preparedEdges = new WeakMap();

	// One scratch list of the filings read around a fix, for the whole module: the probe below fills it
	// with the cells near the fix and walks them, and a fresh array per fix would be an allocation per
	// accepted fix on a day the buffer holds thousands of.
	const nearbyEdgeLists = [];

	const edgesOf = (geometry, vertexTimes = null) => {
		const prepared = preparedEdges.get(geometry);
		if (prepared !== undefined && prepared.vertexTimes === vertexTimes)
		{
			return prepared;
		}

		const edges = [];

		geometry.forEach((segment, segmentIndex) => {
			if (!Array.isArray(segment))
			{
				return;
			}

			const times = Array.isArray(vertexTimes) && Array.isArray(vertexTimes[segmentIndex])
				? vertexTimes[segmentIndex]
				: null;
			for (let i = 1; i < segment.length; i++)
			{
				edges.push({
					a: { lat: segment[i - 1][0], lon: segment[i - 1][1] },
					b: { lat: segment[i][0], lon: segment[i][1] },
					fromTs: times && Number.isFinite(times[i - 1]) ? times[i - 1] : null,
					toTs: times && Number.isFinite(times[i]) ? times[i] : null,
				});
			}
		});

		// Filed by the ground they cover, once for the same line: the filing is what a fix the line does
		// not carry is measured against instead of the whole line, and building it is one pass over the
		// edges with no geodesy in it at all.
		const ready = { vertexTimes, edges, index: buildEdgeIndex(edges) };

		// keyed by the pair: the times ride beside the geometry from the same rebuild, and a caller
		// that passes the same geometry under other times (the benches do) must not read a stale fold
		if (geometry !== null && typeof geometry === 'object')
		{
			preparedEdges.set(geometry, ready);
		}

		return ready;
	};

	/**
	 * The edge that runs within the threshold of this fix, or -1 when none does. The line is not walked for
	 * it. The edge that carried the LAST fix is tried first, then the two beside it - a way walked along the
	 * line answers there, two or three geodesics a fix, and it runs both ways, forward along the line and
	 * back along a way already drawn. Where those miss, the edges FILED near the fix are read out of the
	 * index and measured, a handful of them whatever the line's length. A full walk of the edges was what a
	 * fix the line does not carry used to cost, and the observed way is judged one fix at a time: on a day
	 * the tracker is silent through, that was the whole line swept per fix of the buffer.
	 *
	 * Which covering edge is FOUND depends on where the search starts; whether one exists does not, so the
	 * answer a caller acts on is the same either way.
	 *
	 * A sweep that finds nothing leaves the distance to the nearest edge it measured in the caller's box -
	 * the one number that tells a stray reading of the screen's receiver from a stretch of the way the line
	 * is silent about. It is left there rather than returned beside the index: the box is one per measure, a
	 * pair would be one object per fix. That distance is exact wherever the rule reads it: every edge within
	 * the index's reach of the fix is among the ones measured, the reach is wider than the widest question
	 * asked of it (the fold band), and so a nearest inside the band is the true nearest - while a nearest
	 * outside it, or none at all, says what the true one would say, that the fix stands further off the line
	 * than the band.
	 *
	 * @param {{ latitude: number, longitude: number }} fix
	 * @param {Array<[{ lat: number, lon: number }, { lat: number, lon: number }]>} edges
	 * @param {object} edgeIndex the same edges filed by the ground they cover
	 * @param {number} thresholdMeters
	 * @param {number} hint edge index to try, with its two neighbours, before reading the filing
	 * @param {?{ minDistance: number }} [probe] box the empty sweep leaves its nearest edge in, in place
	 * @returns {number}
	 */
	const coveringEdgeIndex = (fix, edges, edgeIndex, thresholdMeters, hint, probe = null) => {
		const point = { lat: fix.latitude, lon: fix.longitude };
		let nearest = Number.POSITIVE_INFINITY;

		for (let step = 0; step < 3; step++)
		{
			const index = hint + (step === 2 ? -1 : step);
			if (index < 0 || index >= edges.length)
			{
				continue;
			}

			const distance = crossTrackDistanceMeters(edges[index].a, edges[index].b, point);
			if (distance <= thresholdMeters)
			{
				return index;
			}

			if (distance < nearest)
			{
				nearest = distance;
			}
		}

		const lists = edgesNear(edgeIndex, point.lat, point.lon, nearbyEdgeLists);
		for (let list = 0; list < lists; list++)
		{
			const filed = nearbyEdgeLists[list];
			for (let at = 0; at < filed.length; at++)
			{
				const index = filed[at];
				const distance = crossTrackDistanceMeters(edges[index].a, edges[index].b, point);

				if (distance <= thresholdMeters)
				{
					return index;
				}

				if (distance < nearest)
				{
					nearest = distance;
				}
			}
		}

		if (probe !== null)
		{
			probe.minDistance = nearest;
		}

		return -1;
	};

	/**
	 * The edge of the fix's own moment that carries it within the fold band, or -1: an edge whose span
	 * intersects [t - windowSec, t + windowSec] and which runs within bandMeters of the fix. Read out of
	 * the same filing the corridor reads - the band is inside the filing's reach, so every edge that could
	 * fold the fix is among the ones handed back - and the moments are a test on each candidate rather
	 * than a walk along the line's own time order. A fix standing well off the line now pays nothing at
	 * all for the fold: nothing is filed near it, and there is no candidate to test.
	 *
	 * `fromEdge` bounds it from below the way the corridor's probe is bounded: a fix the fold has already
	 * been over the earlier edges for only needs the ones the line has grown by.
	 *
	 * WHICH folding edge comes back depends on the order the filing hands its cells over; WHETHER one
	 * exists does not, and that is the whole of what the caller acts on.
	 *
	 * @param {{ latitude: number, longitude: number, timeSec: number }} fix
	 * @param {Array<object>} edges
	 * @param {object} edgeIndex the same edges filed by the ground they cover
	 * @param {number} windowSec
	 * @param {number} bandMeters
	 * @param {number} [fromEdge] first edge the fold may look at
	 * @returns {number}
	 */
	const foldingEdgeIndex = (fix, edges, edgeIndex, windowSec, bandMeters, fromEdge = 0) => {
		if (!Number.isFinite(fix.timeSec))
		{
			return -1;
		}

		const point = { lat: fix.latitude, lon: fix.longitude };
		const from = fix.timeSec - windowSec;
		const to = fix.timeSec + windowSec;
		const lists = edgesNear(edgeIndex, point.lat, point.lon, nearbyEdgeLists);

		for (let list = 0; list < lists; list++)
		{
			const filed = nearbyEdgeLists[list];
			for (let at = 0; at < filed.length; at++)
			{
				const index = filed[at];
				if (index < fromEdge)
				{
					continue;
				}

				const edge = edges[index];
				if (edge.fromTs === null || edge.toTs === null || edge.toTs < from || edge.fromTs > to)
				{
					continue;
				}

				if (crossTrackDistanceMeters(edge.a, edge.b, point) <= bandMeters)
				{
					return index;
				}
			}
		}

		return -1;
	};

	/**
	 * The edge that carries this fix at all, or -1: the corridor first, and where that finds nothing, the
	 * fold of a moment the line already tells. `foldBefore` is the newest moment the line tells, or null
	 * when it tells none - past it nothing folds, because the way walked beyond the end of the line is
	 * the tail this feature exists to draw.
	 *
	 * @param {{ latitude: number, longitude: number, timeSec: number }} fix
	 * @param {Array<object>} edges
	 * @param {object} edgeIndex the same edges filed by the ground they cover
	 * @param {number} thresholdMeters
	 * @param {number} hint edge index to try before reading the filing
	 * @param {?number} foldBefore
	 * @param {{ minDistance: number }} probe box the empty sweep leaves its nearest edge in, in place
	 * @returns {number}
	 */
	const carryingEdgeIndex = (fix, edges, edgeIndex, thresholdMeters, hint, foldBefore, probe) => {
		const covering = coveringEdgeIndex(fix, edges, edgeIndex, thresholdMeters, hint, probe);
		if (covering !== -1 || foldBefore === null || fix.timeSec > foldBefore)
		{
			return covering;
		}

		return foldingEdgeIndex(fix, edges, edgeIndex, FOLD_WINDOW_SEC, FOLD_BAND_METERS);
	};

	/**
	 * The edge among the ones the line has GROWN BY that carries this fix, or -1. A fix held in a run was
	 * measured against every edge the line had when it was judged and carried by none of them; those edges
	 * are all still in the line, and still do not carry it. So a line that has only been appended to
	 * reopens exactly one question - whether what it grew BY carries the fix - and the filing answers it
	 * out of the cells around the fix, keeping only what was filed at `fromEdge` or past it.
	 *
	 * The filing and not a walk of the growth: a delivery held up for a long while catches the line up in
	 * ONE refresh, and the run held under it can be the whole buffer. Three thousand fixes against a growth
	 * of hundreds of edges is a walk nobody watching a map should wait through, and it is the same walk
	 * this filing was brought in to end. Every appended edge within the reach of the fix is among the ones
	 * handed back, so the answer is the walk's own.
	 *
	 * `foldFrom` says where the fold may start, or -1 for a fix whose moment the line does not tell yet:
	 * the grown edges for a fix the fold has already been over the rest for, and the whole line the once
	 * its moment falls behind the newest the line tells - until then it was never offered the fold at all,
	 * and the edges of its own moment are old ones.
	 *
	 * The nearest of the grown edges is left in the caller's box, the way the corridor's probe leaves its
	 * own: the fix that BROKE a run needs it, being the one fix of a run whose departure has to be taken
	 * again. It is exact wherever the rule reads it, for the reason it is exact there - the reach of the
	 * filing is wider than the band the answer turns on.
	 *
	 * @param {{ latitude: number, longitude: number, timeSec: number }} fix
	 * @param {Array<object>} edges
	 * @param {object} edgeIndex the same edges filed by the ground they cover
	 * @param {number} thresholdMeters
	 * @param {number} fromEdge first edge the line has grown by
	 * @param {number} foldFrom first edge the fold may look at, or -1 for no fold
	 * @param {{ minDistance: number }} probe box the nearest grown edge is left in, in place
	 * @returns {number}
	 */
	const carriedByGrownEdges = (fix, edges, edgeIndex, thresholdMeters, fromEdge, foldFrom, probe) => {
		const point = { lat: fix.latitude, lon: fix.longitude };
		let nearest = Number.POSITIVE_INFINITY;
		const lists = edgesNear(edgeIndex, point.lat, point.lon, nearbyEdgeLists);

		for (let list = 0; list < lists; list++)
		{
			const filed = nearbyEdgeLists[list];
			for (let at = 0; at < filed.length; at++)
			{
				const index = filed[at];
				if (index < fromEdge)
				{
					continue;
				}

				const distance = crossTrackDistanceMeters(edges[index].a, edges[index].b, point);
				if (distance <= thresholdMeters)
				{
					return index;
				}

				if (distance < nearest)
				{
					nearest = distance;
				}
			}
		}

		probe.minDistance = nearest;

		return foldFrom < 0
			? -1
			: foldingEdgeIndex(fix, edges, edgeIndex, FOLD_WINDOW_SEC, FOLD_BAND_METERS, foldFrom);
	};

	/**
	 * A run opening at this fix, holding nothing yet: the edges it has been judged against and the newest
	 * moment the line told when it was, so a later measure can tell what has changed under it.
	 *
	 * @param {number} fromIndex
	 * @param {number} judgedEdges
	 * @param {?number} foldBefore
	 * @returns {{ fromIndex: number, departureMeters: number, final: boolean, breakIndex: number,
	 *   judgedEdges: number, foldBefore: ?number }}
	 */
	const openedRun = (fromIndex, judgedEdges, foldBefore) => ({
		fromIndex,
		departureMeters: 0,
		final: false,
		breakIndex: -1,
		judgedEdges,
		foldBefore,
	});

	/**
	 * Length of the leading run of fixes the drawn geometry already carries.
	 *
	 * A prefix and not a subset: the observed path is a continuous way, and dropping fixes out of its
	 * middle would draw a chord across the stretch they held.
	 *
	 * What ends the count is a RUN of fixes the line is silent about, and not one fix standing off it. A
	 * single fix spans no stretch of the way, so reading it as the end of the coverage threw away every
	 * fix behind it: the walk back from a return out of the background was drawn a second time over the
	 * very line already telling it, two nearly parallel strokes of one walk. A run ends the count when it
	 * walks further off the line than FOLD_BAND_METERS - the joint noise of the two receivers, the same
	 * band as the fold and for the same reason: within it the two series are one walk at the scale of the
	 * map, past it they are not - or when it reaches the end of the path, which is the live tail this
	 * feature exists to draw. A run that comes back onto the line without ever leaving that band held no
	 * stretch the line does not tell, and the count steps over it. Nothing here widens the corridor: the
	 * question a run answers is not whether the line carries THIS fix, but whether the run describes a
	 * stretch of the way at all, and the return into coverage is what stands in for the fold's window.
	 *
	 * The head fix of a path started over (`gapBefore`) does not weigh its own departure in: nobody
	 * observed the way to it, that leg is drawn as a bridge, and so the fix holds no metre of drawn way
	 * to lose. It is stepped over only when something behind it is carried - a run reaching the end of
	 * the path still ends the count - so a session boundary with nothing covered after it draws the path
	 * whole, exactly as before.
	 *
	 * The count only ever grows against one drawn geometry, so the caller hands its state back: `fromIndex`
	 * is the first fix not yet judged, and `cursor` carries the covering edge together with the run left
	 * open below it. Re-judging an open run from its own start is harmless - its beginning and its widest
	 * departure both survive the repeat - so a caller with no run of its own still gets the right answer,
	 * only paying for the run twice. A run past the band is marked `final` and remembers the fix that broke
	 * it (`breakIndex`): against the line it was measured on the answer cannot move any more, and nothing
	 * behind it is measured again.
	 *
	 * How far the judging got is the rule's to report and not the caller's to assume: `cursor.judged` is
	 * the first fix nothing has been decided about. It is NOT the length of the path - the rule leaves
	 * early on a line with nothing drawn in it yet, and a caller taking the whole path for judged then
	 * would call the way walked before the first line covered and drop the morning of a working day off
	 * the map.
	 *
	 * The cursor survives a line that has GROWN, which is what keeps a growing line cheap: the run counts
	 * the edges it has been judged against (`judgedEdges`) and the newest moment the line told then
	 * (`foldBefore`), and a line appended to since is re-asked of the appended edges alone instead of swept
	 * whole once per fix of the run. A settled run survives it too - its breaking fix is re-asked, and the
	 * count stands or is taken again from beyond it. What the caller must NOT do is hand the cursor back
	 * across a line whose drawn vertices moved: the run's fixes were cleared against edges that are not
	 * there any more, and the covering edge would read as coverage the line no longer provides.
	 *
	 * Geometry with nothing drawn in it covers no fix, which is the case this whole rule exists for: a day
	 * whose track is check-ins alone draws kilometres of the way as one straight edge, and the path
	 * observed between them is the only record of where the employee actually went.
	 *
	 * @param {Array<{ latitude: number, longitude: number, timeSec: number, gapBefore?: boolean }>} path ordered by time
	 * @param {?Array<Array<[number, number]>>} geometry drawn solid segments, each a list of [lat, lon]
	 * @param {{ thresholdMeters?: number, fromIndex?: number, vertexTimes?: ?Array<Array<number>>,
	 *   cursor?: ?{ index: number, judged?: number, run?: ?{ fromIndex: number, departureMeters: number,
	 *     final: boolean, breakIndex: number, judgedEdges: number, foldBefore: ?number } } }} [options]
	 * @returns {number}
	 */
	/**
	 * The answer of a measure that judged nothing at all - no path to judge, or no line to judge it
	 * against. The caller's resumption point goes with it: it belongs to a measure that never happened,
	 * and taken for a judgement it would call the whole way covered the moment a line finally arrives.
	 *
	 * @param {?object} cursor
	 * @returns {number}
	 */
	const nothingJudged = (cursor) => {
		if (cursor !== null)
		{
			cursor.judged = 0;
		}

		return 0;
	};

	const coveredPrefixLength = (path, geometry, options = {}) => {
		const {
			thresholdMeters = COVERAGE_THRESHOLD_METERS,
			fromIndex = 0,
			cursor = null,
			vertexTimes = null,
		} = options;

		if (!Array.isArray(path) || path.length === 0)
		{
			return nothingJudged(cursor);
		}

		if (!Array.isArray(geometry) || geometry.length === 0)
		{
			return nothingJudged(cursor);
		}

		const { edges, index: edgeIndex } = edgesOf(geometry, vertexTimes);
		if (edges.length === 0)
		{
			return nothingJudged(cursor);
		}

		// The run the last measure left open, carried in the caller's box beside the covering edge.
		let run = cursor !== null && cursor.run ? cursor.run : null;

		// The covering edge survives the call through the caller's box (options.cursor, moved in place -
		// the way path-smoothing carries its bounds): resumed with fromIndex alone, the first new fix of
		// every call re-swept the line from its first edge, and a return along a long drawn way paid the
		// whole line per fix.
		let at = cursor !== null && Number.isInteger(cursor.index) && cursor.index >= 0 ? cursor.index : 0;
		// The newest moment the line tells at all: a fix past it walked past the end of the line, and
		// the fold never touches it - that walk is the tail this feature exists to draw.
		let lastToldTs = null;
		for (let i = edges.length - 1; i >= 0; i--)
		{
			if (edges[i].toTs !== null)
			{
				lastToldTs = Math.max(lastToldTs ?? edges[i].toTs, edges[i].toTs);
				break;
			}
		}
		const foldBefore = vertexTimes === null ? null : lastToldTs;

		// One box for the whole measure, carried into every sweep and moved in place: a sweep that finds
		// no covering edge leaves the distance to the nearest one here, and the open run reads it as how
		// far it has walked off the line.
		const probe = { minDistance: 0 };

		let index = Math.max(0, Math.min(fromIndex, path.length));
		// How far the judging gets, for the caller to resume at and for nobody to assume: the first fix
		// nothing has been decided about. `settled` says the judging stopped short of the path on purpose -
		// a run past the band ends the count, and the fixes behind it are never judged at all.
		let judged = index;
		let settled = false;

		// The line grew under the run, or it tells a moment it did not tell before. Everything the run holds
		// was judged against the edges the line had then, and those edges are a prefix of these - the caller
		// hands the cursor back only across a line whose drawn vertices all stand where they stood - so none
		// of them can have started carrying it. Only what the line grew BY can, and asking those alone turns
		// the re-judgement from the run against the whole line - a full sweep per fix, per arrived vertex, on
		// the map's JS thread - into the run against a vertex or two.
		//
		// Departures of the HELD fixes are not taken again. Each of them walked no further off the line than
		// the band when it was judged, growth only ever brings the line closer, and so none can push the run
		// past the band now: what the run carries stays an upper bound within the band, and an upper bound
		// inside it decides nothing. A fix the growth DOES carry closes the run behind it, and the fixes past
		// that one open a new run - each of them equally known to be within the band.
		//
		// The BREAKING fix is the exception, and the whole reason a settled run is worth re-asking: its
		// departure is the one that ended the count, and only the appended edges could have brought the line
		// nearer to it. Its minimum over everything else is past the band already, so its minimum over what
		// grew decides alone - past the band there, the answer has not moved, for the price of a probe or
		// two instead of a re-judgement of everything behind it.
		if (run !== null && (run.judgedEdges < edges.length || run.foldBefore !== foldBefore))
		{
			const grownFrom = run.judgedEdges;
			const judgedFold = run.foldBefore;
			// Where the fold may start for a fix: nowhere while its moment is past the newest the line
			// tells, the grown edges once the fold has been over the rest of the line for it, and the whole
			// line the one time its moment falls behind that newest one.
			const foldFromFor = (fix) => {
				if (foldBefore === null || fix.timeSec > foldBefore)
				{
					return -1;
				}

				return judgedFold !== null && fix.timeSec <= judgedFold ? grownFrom : 0;
			};
			const breakAt = run.final === true ? run.breakIndex : -1;
			// How far the breaking fix stood off the line as it was. The widest departure of a settled run
			// is that fix's own - the rest of it walked within the band, which is what settled nothing -
			// so this is its minimum over every edge it has been measured against.
			const brokeBy = breakAt === -1 ? 0 : run.departureMeters;
			const heldTo = breakAt === -1 ? index : breakAt;

			for (let held = run.fromIndex; held < heldTo; held++)
			{
				const carried = carriedByGrownEdges(
					path[held], edges, edgeIndex, thresholdMeters, grownFrom, foldFromFor(path[held]), probe,
				);
				if (carried !== -1)
				{
					at = carried;
					run = null;
					continue;
				}

				if (run === null)
				{
					run = openedRun(held, edges.length, foldBefore);
				}
			}

			if (breakAt !== -1)
			{
				const carried = carriedByGrownEdges(
					path[breakAt], edges, edgeIndex, thresholdMeters, grownFrom, foldFromFor(path[breakAt]), probe,
				);
				if (carried !== -1)
				{
					at = carried;
					run = null;
				}
				else
				{
					if (run === null)
					{
						run = openedRun(breakAt, edges.length, foldBefore);
					}

					// The minimum over the whole line, exactly: the smaller of what it was and the nearest
					// of what grew. Not widened by the rest of the run - every fix of that stays within the
					// band whatever the line does, and an upper bound inside the band decides nothing.
					run.departureMeters = Math.min(brokeBy, probe.minDistance);
					run.final = run.departureMeters > FOLD_BAND_METERS;
					run.breakIndex = run.final ? breakAt : -1;
				}

				// Nothing past the break was ever judged: the count goes on from there unless the break
				// still stands, in which case it has not moved and there is nothing left to ask.
				if (run !== null && run.final === true)
				{
					judged = breakAt + 1;
					settled = true;
				}
				else
				{
					index = breakAt + 1;
				}
			}

			if (run !== null)
			{
				run.judgedEdges = edges.length;
				run.foldBefore = foldBefore;
			}
		}
		else if (run !== null && run.final === true)
		{
			// Settled against this very line: whatever arrived since lies behind a stretch the line is
			// silent about, and no later fix of it can carry them.
			return run.fromIndex;
		}

		while (!settled && index < path.length)
		{
			const found = carryingEdgeIndex(path[index], edges, edgeIndex, thresholdMeters, at, foldBefore, probe);
			if (found !== -1)
			{
				at = found;
				// back onto the line: the run behind held nothing the line is silent about, so it is
				// stepped over and the count goes on through it
				run = null;
				index++;
				continue;
			}

			if (run === null)
			{
				run = openedRun(index, edges.length, foldBefore);
			}

			// The head fix of a path started over does not widen the run by its own standing off: nobody
			// observed the way to it, that leg is drawn as a bridge, and so the fix holds no metre of
			// drawn way to lose. Every fix further along stands on a stretch the screen did watch.
			const isSessionBoundary = index === 0 && path[0].gapBefore === true;
			const departureMeters = isSessionBoundary ? 0 : probe.minDistance;

			// The widest the run has walked off the line, which is what the run IS asked for later: the
			// break below is decided on this fix alone - anything carried over from the ones before it is
			// within the band by construction, or the loop would have ended there - and what the maximum
			// is kept for is the settled run, whose widest departure is the breaking fix's own minimum.
			run.departureMeters = Math.max(run.departureMeters, departureMeters);

			if (run.departureMeters > FOLD_BAND_METERS)
			{
				// a real detour, and the line is not telling it: the count ends here, and the fix that
				// ended it is the one a grown line has to be re-asked about. It has been judged; nothing
				// behind it has, and nothing behind it needs to be.
				run.final = true;
				run.breakIndex = index;
				judged = index + 1;
				settled = true;
				break;
			}

			index++;
		}

		if (cursor !== null)
		{
			cursor.index = at;
			cursor.run = run;
			cursor.judged = settled ? judged : index;
		}

		return run === null ? index : run.fromIndex;
	};

	/**
	 * The part of the observed path the drawn geometry does not carry: the suffix starting where the run
	 * the line is silent about begins. Never mutates the array handed in, and hands back the very same
	 * array when nothing is covered - the ordinary case on a day the tracker is silent through.
	 *
	 * @param {Array<{ latitude: number, longitude: number, timeSec: number }>} path ordered by time
	 * @param {?Array<Array<[number, number]>>} geometry drawn solid segments, each a list of [lat, lon]
	 * @param {{ thresholdMeters?: number, fromIndex?: number, cursor?: ?object }} [options]
	 * @returns {Array<{ latitude: number, longitude: number, timeSec: number }>}
	 */
	const livePathUncovered = (path, geometry, options = {}) => {
		const covered = coveredPrefixLength(path, geometry, options);

		if (covered === 0)
		{
			return Array.isArray(path) ? path : [];
		}

		return path.slice(covered);
	};

	module.exports = {
		livePathUncovered,
		coveredPrefixLength,
		COVERAGE_THRESHOLD_METERS,
		FOLD_WINDOW_SEC,
		FOLD_BAND_METERS,
		EDGE_INDEX_REACH_METERS,
	};
});
