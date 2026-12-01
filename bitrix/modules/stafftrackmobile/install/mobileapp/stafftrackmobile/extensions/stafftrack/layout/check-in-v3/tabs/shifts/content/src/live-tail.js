/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/live-tail
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/live-tail', (require, exports, module) => {
	const { distanceMeters } = require('stafftrack/check-in-v3/geo-distance');
	const {
		DEFAULT_GAP_THRESHOLD_SEC,
		DEFAULT_GAP_DISTANCE_METERS,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-segmenter');

	/**
	 * A jump this far from the previous fix means the way between them was never seen (background, lost
	 * signal, one-shot answer), so the path starts over instead of drawing a chord across it. The session
	 * delivers a fix every ten metres (the distance filter of `current-location`), so 200 m is a gap.
	 */
	const LIVE_PATH_GAP_METERS = 200;

	/**
	 * Bounds of the observed path for the case where nothing moves the drawn geometry forward - the own
	 * route open with the auto check-in off. They cap what the tail costs to hold and redraw at about
	 * three kilometres of the way, or half an hour of it.
	 *
	 * These are the bounds of a path kept in memory alone. The map screen, which keeps its path in a
	 * buffer that outlives it, passes the bounds of that buffer instead (`live-path-store`): a way
	 * restored from an hour of driving would otherwise be cut back to its last half hour by the first
	 * fix after it, and written back cut.
	 */
	const LIVE_PATH_MAX_POINTS = 300;
	const LIVE_PATH_MAX_AGE_SEC = 1800;

	/**
	 * How far a fix has to stand off the last vertex to become one itself. Fixes arrive every ten metres and
	 * the receiver error is of that same order, so a line through all of them follows the noise, not the way.
	 * The factor is the stillness one of the state machine (about three sigma); thinned is the LINE only.
	 */
	const LIVE_PATH_MIN_STEP_METERS = 20;
	const LIVE_PATH_STEP_ACCURACY_FACTOR = 2;

	/**
	 * The observed path with one more fix on its end. Never mutates the array handed in. Time is read off
	 * the incoming fix rather than off the device, so a path built from a recorded sequence is reproducible.
	 *
	 * A path started over carries the cut on its first fix (`gapBefore`), the way a track point carries
	 * the same mark: the fix itself knows the way to it was never seen, and a store that keeps the day
	 * across restarts can hold the earlier way behind it without anything ever drawing a leg across.
	 *
	 * @param {Array<{ latitude: number, longitude: number, timeSec: number }>} path
	 * @param {{ latitude: number, longitude: number, timeSec: number, accuracyMeters?: ?number }} fix
	 * @param {{ gapMeters?: number, gapSec?: number, maxPoints?: number, maxAgeSec?: number,
	 *   minStepMeters?: number, stepAccuracyFactor?: number }} [options]
	 * @returns {Array<{ latitude: number, longitude: number, timeSec: number }>}
	 */
	const appendLivePathFix = (path, fix, options = {}) => {
		const {
			gapMeters = LIVE_PATH_GAP_METERS,
			gapSec = DEFAULT_GAP_THRESHOLD_SEC,
			maxPoints = LIVE_PATH_MAX_POINTS,
			maxAgeSec = LIVE_PATH_MAX_AGE_SEC,
			minStepMeters = LIVE_PATH_MIN_STEP_METERS,
			stepAccuracyFactor = LIVE_PATH_STEP_ACCURACY_FACTOR,
		} = options;
		const previous = path.length > 0 ? path[path.length - 1] : null;

		if (previous)
		{
			// A fix older than the one already kept would draw a vertex back in the past between two
			// newer ones. It still moves the marker; it just takes no part in the geometry.
			if (fix.timeSec < previous.timeSec)
			{
				return path;
			}

			const leg = distanceMeters(
				[previous.latitude, previous.longitude],
				[fix.latitude, fix.longitude],
			);
			if (leg > gapMeters)
			{
				return [{ ...fix, gapBefore: true }];
			}

			if (leg < Math.max(minStepMeters, stepAccuracyFactor * (fix.accuracyMeters ?? 0)))
			{
				return path;
			}

			// A fix that moved the marker after a silence longer than the threshold walked a way nobody
			// observed: the app was in the background, the session was let go, the answer is a one-shot one.
			// A leg drawn onto it claims that way was seen, so the path starts over here as it does on a
			// jump - the threshold is the one the route counts a gap by, and no shorter silence breaks it.
			// The standing employee never reaches this: a fix that has not stood off the last vertex is
			// already gone above, whatever it waited out.
			if ((fix.timeSec - previous.timeSec) > gapSec)
			{
				return [{ ...fix, gapBefore: true }];
			}
		}

		const grown = [...path, fix];
		const oldestKept = grown.findIndex((point) => (fix.timeSec - point.timeSec) <= maxAgeSec);
		const fromAge = oldestKept > 0 ? grown.slice(oldestKept) : grown;

		return fromAge.length > maxPoints ? fromAge.slice(fromAge.length - maxPoints) : fromAge;
	};

	/**
	 * Geometry of the grown tail: the attached segment's vertices, the way walked since the last of them, and
	 * the current position as the tip. Folding the position in turns the former junction into an inner vertex,
	 * so the round line-join leaves no micro-gap, and the walked path keeps the last leg off a swinging chord.
	 *
	 * @param {Array<[number, number]>} basePoints
	 * @param {{ latitude: number, longitude: number }} position
	 * @param {Array<{ latitude: number, longitude: number }>} [pathPoints]
	 * @returns {Array<[number, number]>}
	 */
	const withLiveTailPoint = (basePoints, position, pathPoints = []) => {
		const points = [...basePoints];

		pathPoints.forEach((point) => points.push([point.latitude, point.longitude]));

		const tip = points[points.length - 1];
		if (!tip || tip[0] !== position.latitude || tip[1] !== position.longitude)
		{
			points.push([position.latitude, position.longitude]);
		}

		return points;
	};

	/**
	 * Whether the link from the last vertex of the drawn line to the first fix the screen has seen since
	 * crosses a stretch nobody observed, and so has to be drawn as a bridge rather than as a way walked.
	 *
	 * The rule is the fallback branch of the segmenter, which the rest of this very line is already broken
	 * by: silence past the threshold AND a real displacement. The live link stands past the end of the
	 * track and so carries no server `gapBefore`; judged by anything else, one silence would come out a
	 * bridge on the recorded part of the line and a solid stroke on the live one.
	 *
	 * The displacement term is what keeps a stay solid: the tracker writes nothing inside a stay by
	 * design, so a quarter of an hour of it reads like a quarter of an hour of lost signal, and only a
	 * silence that ALSO put the employee somewhere else is a stretch with no coverage.
	 *
	 * @param {{ baseTimeSec: ?number, headTimeSec: ?number, basePoint: ?Array<number>,
	 *   headPoint: ?Array<number>, gapSec?: number, gapMeters?: number }} params
	 *   headTimeSec / headPoint belong to the first fix the screen holds after the base vertex
	 * @returns {boolean}
	 */
	const isLiveTailBridged = ({
		baseTimeSec,
		headTimeSec,
		basePoint,
		headPoint,
		gapSec = DEFAULT_GAP_THRESHOLD_SEC,
		gapMeters = DEFAULT_GAP_DISTANCE_METERS,
	}) => {
		if (!basePoint || !headPoint)
		{
			return false;
		}

		if (!Number.isFinite(baseTimeSec) || !Number.isFinite(headTimeSec))
		{
			return false;
		}

		return (headTimeSec - baseTimeSec) > gapSec && distanceMeters(basePoint, headPoint) > gapMeters;
	};

	/**
	 * The tail split around a leading link nobody observed: the link itself, for the dashed bridge the
	 * route draws over a stretch with no coverage, and the way actually seen, solid. A screen holding no
	 * fix of its own since the base vertex has the bridge alone, and it ends on the position.
	 *
	 * @param {Array<[number, number]>} basePoints
	 * @param {{ latitude: number, longitude: number }} position
	 * @param {Array<{ latitude: number, longitude: number }>} [pathPoints]
	 * @returns {{ bridgePoints: ?Array<[number, number]>, solidPoints: ?Array<[number, number]> }}
	 */
	const splitLiveTailAtBridge = (basePoints, position, pathPoints = []) => {
		const lastBase = basePoints.length > 0 ? basePoints[basePoints.length - 1] : null;
		const head = pathPoints.length > 0
			? [pathPoints[0].latitude, pathPoints[0].longitude]
			: [position.latitude, position.longitude];
		const observed = withLiveTailPoint([], position, pathPoints);

		return {
			bridgePoints: lastBase === null ? null : [lastBase, head],
			solidPoints: observed.length >= 2 ? observed : null,
		};
	};

	/**
	 * Layer descriptor of the bridge over that link, dashed with the same stroke the route bridges its own
	 * data gaps with - the vocabulary for "no coverage here" is already on screen, and the user reads it
	 * without being told. It takes the marker only when there is no solid line behind it to take it.
	 *
	 * @param {{ bridgeLayerId: string, bridgeOptions?: object }} shape
	 * @param {Array<[number, number]>} points
	 * @param {{ dashStyle: object, followMarker?: ?string }} styles
	 * @returns {{ id: string, config: object }}
	 */
	const buildLiveTailBridgeLayer = (shape, points, { dashStyle, followMarker = null }) => ({
		id: shape.bridgeLayerId,
		config: {
			type: 'polyline',
			points,
			options: shape.bridgeOptions ?? dashStyle,
			...(followMarker ? { followMarker } : {}),
		},
	});

	/**
	 * The vertices the drawn line is short of, so it can be grown by them instead of being sent again in full.
	 * Null when what is to be drawn is not the drawn line grown at its end (a path started over, one cut to
	 * its bound, a moved live position) - only the caller can send those; an empty list means the two match.
	 *
	 * @param {?Array<[number, number]>} drawnPoints geometry the line is drawn with, null when none is
	 * @param {Array<[number, number]>} points geometry it is to be drawn with
	 * @returns {?Array<[number, number]>}
	 */
	const liveTailGrowth = (drawnPoints, points) => {
		if (!Array.isArray(drawnPoints) || drawnPoints.length > points.length)
		{
			return null;
		}

		const continuesDrawn = drawnPoints.every(
			(point, index) => point[0] === points[index][0] && point[1] === points[index][1],
		);

		return continuesDrawn ? points.slice(drawnPoints.length) : null;
	};

	/**
	 * Layer descriptors of the tail over the given geometry. Re-adding an existing layer id replaces it
	 * in place, so the attached segment keeps its z-order and the rest of the route is untouched.
	 *
	 * An individual route draws the white kant plus the blue main line. The command-view lane is a single
	 * coloured stroke, so its attachment carries no backgroundLayerId and brings its own main-layer
	 * options - the lane colour and, on an open day, the freshness ramp - and the tail matches the stroke
	 * it extends instead of turning blue at the tip.
	 *
	 * `followMarker` hands the tip over to the engine: the final vertex is then kept on the marker's own
	 * frame while it walks to the new fix, instead of standing on the destination the whole 600 ms it
	 * takes the marker to get there. The geometry is unchanged - the walk ends exactly on it.
	 *
	 * @param {{ backgroundLayerId: ?string, mainLayerId: string, mainOptions?: object }} tail
	 * @param {Array<[number, number]>} points
	 * @param {{ backgroundStyle: object, mainStyle: object, followMarker?: ?string }} styles route-wide
	 *   fallback styles plus the marker the tip belongs to
	 * @returns {Array<{ id: string, config: object }>}
	 */
	const buildLiveTailLayers = (tail, points, { backgroundStyle, mainStyle, followMarker = null }) => {
		const layers = [];
		const follow = followMarker ? { followMarker } : {};

		if (tail.backgroundLayerId)
		{
			layers.push({
				id: tail.backgroundLayerId,
				config: {
					type: 'polyline',
					points,
					options: backgroundStyle,
					...follow,
				},
			});
		}

		layers.push({
			id: tail.mainLayerId,
			config: {
				type: 'polyline',
				points,
				options: tail.mainOptions ?? mainStyle,
				...follow,
			},
		});

		return layers;
	};

	/**
	 * Layer descriptors that grow the drawn tail by the vertices it has gained. They carry the new vertices
	 * and nothing else, so the way is drawn by the fix that walked it instead of waiting out a full re-send.
	 *
	 * @param {{ backgroundLayerId: ?string, mainLayerId: string }} tail
	 * @param {Array<[number, number]>} appendPoints
	 * @param {{ followMarker?: ?string }} [options]
	 * @returns {Array<{ id: string, config: object }>}
	 */
	const buildLiveTailGrowthLayers = (tail, appendPoints, { followMarker = null } = {}) => {
		const follow = followMarker ? { followMarker } : {};

		return [tail.backgroundLayerId, tail.mainLayerId]
			.filter(Boolean)
			.map((id) => ({
				id,
				config: {
					type: 'polyline',
					appendPoints,
					...follow,
				},
			}));
	};

	/**
	 * Live-tail attachment of the own lane on the team command view, from the assets that lane was built
	 * from. buildRouteAssets already namespaced the anchor's layer ids with the lane prefix
	 * (`emp-{id}-route-*`), which is what keeps the growing tail inside the user's own lane and off every
	 * other employee's line.
	 *
	 * Null when the lane draws no terminal avatar of its own - it is folded into a shared FINISH_GROUP
	 * icon, so its line must not run off to a live position that nothing marks - or when the lane has no
	 * attachment at all.
	 *
	 * @param {{ liveTailAnchor: ?object, routeLayers: Array<{ id: string, config: object }> }} assets
	 * @param {{ terminalMarker: ?object, laneMainStyle: object }} options laneMainStyle is the fallback
	 *   for a degenerate lane (the sole route point), which draws no layer to copy the options off
	 * @returns {?object} the descriptor for buildLiveTailLayers
	 */
	const buildTeamLaneLiveTail = (assets, { terminalMarker, laneMainStyle, laneDashStyle }) => {
		const anchor = assets?.liveTailAnchor;
		if (!anchor || !terminalMarker)
		{
			return null;
		}

		const drawnLayer = (assets.routeLayers || []).find((layer) => layer.id === anchor.mainLayerId);

		return {
			...anchor,
			backgroundLayerId: null,
			mainOptions: drawnLayer?.config?.options ?? laneMainStyle,
			// The bridge is the lane's own dashed stroke: the freshness ramp of the drawn layer is not
			// copied onto it, since a ramp laid off over the whole lane means nothing over one short link.
			bridgeOptions: laneDashStyle,
		};
	};

	/**
	 * The observed way clipped to the freshness window of the clean command view. The view stops its
	 * line at the window (route-assets hands the bound with the tail anchor), and the way seen must
	 * stop with it: cut against the clipped line alone, the stale half of a long shift reads as
	 * uncovered whole and walks back onto the very view that hides everything older than the window.
	 * A null bound - every view that draws its line whole - clips nothing. The result is a suffix, so
	 * the way stays continuous and time-ordered as handed in.
	 *
	 * @param {Array<{ latitude: number, longitude: number, timeSec: number }>} observed
	 * @param {?number} freshFromSec
	 * @returns {Array<{ latitude: number, longitude: number, timeSec: number }>}
	 */
	const clipObservedToFresh = (observed, freshFromSec) => {
		if (!Number.isFinite(freshFromSec) || observed.length === 0)
		{
			return observed;
		}

		const firstFresh = observed.findIndex((fix) => fix.timeSec >= freshFromSec);
		if (firstFresh === -1)
		{
			return [];
		}

		return firstFresh === 0 ? observed : observed.slice(firstFresh);
	};

	module.exports = {
		withLiveTailPoint,
		appendLivePathFix,
		liveTailGrowth,
		isLiveTailBridged,
		splitLiveTailAtBridge,
		buildLiveTailLayers,
		buildLiveTailBridgeLayer,
		buildLiveTailGrowthLayers,
		buildTeamLaneLiveTail,
		clipObservedToFresh,
		LIVE_PATH_GAP_METERS,
		LIVE_PATH_MAX_POINTS,
		LIVE_PATH_MAX_AGE_SEC,
		LIVE_PATH_MIN_STEP_METERS,
		LIVE_PATH_STEP_ACCURACY_FACTOR,
	};
});
