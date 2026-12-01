/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/stack-zoom
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/stack-zoom', (require, exports, module) => {
	const {
		STACK_RADIUS_METERS,
		STACK_SPLIT_PX,
		ENDPOINT_SPLIT_PX,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/map-thresholds');

	// Turns "same place" from a fact about the ground into a fact about the screen.
	//
	// A stack exists because two check-ins metres apart cannot be told apart as two discs. That is a
	// statement about pixels, not about metres: how many metres one pixel covers depends on the zoom, so
	// the radius the stacker groups by has to depend on it too. STACK_RADIUS_METERS stays as the ceiling -
	// zoomed out, a whole street must not fold into one disc just because it is a few pixels wide.

	// Ground metres one CSS pixel spans at zoom 0 on the equator - on the 512 px world of MapLibre GL
	// (Transform.tileSize = 512, worldSize = 512 * 2^zoom), not the classic 256 px tile pyramid. Every
	// zoom this module is handed or hands back is MapLibre's own: the map page reports getZoom() in its
	// cameraChanged event, and the zoom a tap asks for goes back to the engine as the maxZoom of a fit.
	// The 256 px figure is twice this, and with it a pixel reads as twice the ground: stacks would group
	// discs 52 px apart instead of STACK_SPLIT_PX, and a group the ceiling already draws apart would be
	// called unsplittable. The same number as MERCATOR_METERS_PER_PIXEL_Z0 of
	// location.osm.check-in-maplibre and the route-collapse copy of location.check-in;
	// checkin-token-mirrors.test.js holds the three together.
	const EQUATOR_METRES_PER_PIXEL = 78271.51696;

	// The engine's ceiling, and the reason a stack can be unsplittable at all. Mirrors
	// CLUSTER_FOCUS_MAX_ZOOM in cluster-focus - the same question (how far can the map be pushed) asked
	// for the other kind of cluster - and a test holds the two together; checkin-token-mirrors.test.js
	// holds it to the maxZoom the engine creates its map with.
	const MAX_MAP_ZOOM = 18;

	// Solving for the exact zoom leaves the closest pair at exactly STACK_SPLIT_PX, which the stacker's
	// `<=` still calls one place. A hair more zoom breaks the tie without being visible.
	const TIE_BREAK_ZOOM = 0.01;

	const isFiniteNumber = (value) => typeof value === 'number' && Number.isFinite(value);

	/**
	 * Metres covered by one screen pixel at this camera.
	 *
	 * @param {number} zoom
	 * @param {number} latitude degrees; the scale is a cosine of it, so a Moscow pixel covers ~56% of
	 *   what an equatorial one does
	 * @returns {number}
	 */
	const metresPerPixel = (zoom, latitude) => {
		if (!isFiniteNumber(zoom) || !isFiniteNumber(latitude))
		{
			return EQUATOR_METRES_PER_PIXEL;
		}

		return (EQUATOR_METRES_PER_PIXEL * Math.cos((latitude * Math.PI) / 180)) / (2 ** zoom);
	};

	/**
	 * The radius the stacker should group by at this camera: STACK_SPLIT_PX converted to metres, never
	 * wider than the geographic ceiling. Zoomed out this is the ceiling and the behaviour is the old one;
	 * from roughly zoom 15 up at Moscow's latitude (16 on the equator) it starts to shrink and stacks come
	 * apart on their own.
	 *
	 * @param {number} zoom
	 * @param {number} latitude
	 * @returns {number} metres
	 */
	const stackRadiusMeters = (zoom, latitude) => Math.min(
		STACK_RADIUS_METERS,
		STACK_SPLIT_PX * metresPerPixel(zoom, latitude),
	);

	/**
	 * The same radius for a group holding an end of the day, whose disc is the wider endpoint box.
	 *
	 * Takes the check-in radius rather than the camera, so that the one caller that knows the zoom keeps
	 * reporting one number and the surface that knows WHICH group it is deciding derives the other. The
	 * ratio is exact: both radii are their split box times the same metres-per-pixel, so dividing it back
	 * out cannot drift from stackRadiusMeters. The ceiling is re-applied, not inherited - zoomed out,
	 * both radii sit on STACK_RADIUS_METERS and the ends group exactly as they did before.
	 *
	 * @param {number} radiusMeters the check-in radius for the same camera, from stackRadiusMeters
	 * @returns {number}
	 */
	const endpointRadiusMeters = (radiusMeters) => {
		if (!isFiniteNumber(radiusMeters) || radiusMeters <= 0)
		{
			return STACK_RADIUS_METERS;
		}

		return Math.min(STACK_RADIUS_METERS, (radiusMeters * ENDPOINT_SPLIT_PX) / STACK_SPLIT_PX);
	};

	/**
	 * The narrowest check-in radius at which a gap this wide is still one place - the radius at which the
	 * stacker's verdict on it flips, whichever way that verdict fell. For a plain pair it is the gap
	 * itself, because that is what the check-in radius is weighed against. A pair an end of the day is in
	 * is weighed against the wider endpoint radius, so it holds together down to a proportionally narrower
	 * check-in radius: this is endpointRadiusMeters read backwards, by the same ratio of the two boxes.
	 *
	 * Null when no camera groups them at all. Both radii are capped at the geographic ceiling, so a gap
	 * wider than the ceiling is two places however far the map is pulled back - and for the endpoint side
	 * that cap is the whole answer, not a detail: it binds from a check-in radius of ~17.7 m up, so the
	 * proportion alone would name a radius that admits a gap the ceiling refuses.
	 *
	 * @param {number} metres the gap the stacker weighed against one of its radii
	 * @param {object} [options]
	 * @param {boolean} [options.endpoint] whether it was weighed against the endpoint radius
	 * @returns {number|null}
	 */
	const admittingRadiusMeters = (metres, { endpoint = false } = {}) => {
		if (!isFiniteNumber(metres) || metres <= 0 || metres > STACK_RADIUS_METERS)
		{
			return null;
		}

		return endpoint ? (metres * STACK_SPLIT_PX) / ENDPOINT_SPLIT_PX : metres;
	};

	/**
	 * The zoom at which points this far apart finally read as separate discs, or null when no zoom the
	 * engine can reach will do it - which is the honest answer for a real stack, where several check-ins
	 * stand within a few metres of one spot.
	 *
	 * @param {number} metres distance between the closest pair in the group
	 * @param {number} latitude
	 * @param {object} [options]
	 * @param {number} [options.splitPx] clearance the separated discs need - the box of the markers that
	 *   will actually stand there, so a group holding an end of the day asks for ENDPOINT_SPLIT_PX
	 * @returns {number|null}
	 */
	const zoomToSeparate = (metres, latitude, { splitPx = STACK_SPLIT_PX } = {}) => {
		if (!isFiniteNumber(metres) || metres <= 0 || !isFiniteNumber(latitude))
		{
			return null;
		}

		const scale = (EQUATOR_METRES_PER_PIXEL * Math.cos((latitude * Math.PI) / 180) * splitPx) / metres;
		if (!Number.isFinite(scale) || scale <= 0)
		{
			return null;
		}

		const zoom = Math.log2(scale) + TIE_BREAK_ZOOM;
		if (zoom > MAX_MAP_ZOOM)
		{
			return null;
		}

		return Math.max(0, zoom);
	};

	// How much of the viewport the opened group should take. Easing to the bare zoom that separates the
	// members leaves them a knot in the corner of an unchanged map: the camera barely moves, and a tap
	// that changes nothing visible reads as a tap that did nothing. Filling this much of the screen makes
	// the move itself the answer to "what just happened".
	const FRAME_FILL_RATIO = 0.45;

	/**
	 * The zoom at which a group this wide fills FRAME_FILL_RATIO of the viewport, capped at the engine's
	 * ceiling. For a group of a few metres the honest answer is the ceiling - it cannot be filled - and
	 * that is still the strongest zoom-in the map can show.
	 *
	 * @param {number} metres widest distance across the group
	 * @param {number} latitude
	 * @param {number} viewportPx the screen dimension the group is framed against
	 * @returns {number|null}
	 */
	const zoomToFrame = (metres, latitude, viewportPx) => {
		if (!isFiniteNumber(metres) || metres <= 0 || !isFiniteNumber(latitude) || !isFiniteNumber(viewportPx) || viewportPx <= 0)
		{
			return null;
		}

		const targetMetresPerPixel = metres / (viewportPx * FRAME_FILL_RATIO);
		const zoom = Math.log2((EQUATOR_METRES_PER_PIXEL * Math.cos((latitude * Math.PI) / 180)) / targetMetresPerPixel);
		if (!Number.isFinite(zoom))
		{
			return null;
		}

		return Math.max(0, Math.min(MAX_MAP_ZOOM, zoom));
	};

	/**
	 * Widest distance across the group - what has to be framed, as opposed to the closest pair, which is
	 * what decides whether framing is worth doing at all.
	 *
	 * @param {Array<[number, number]>} coords
	 * @param {function([number, number], [number, number]): number} distance
	 * @returns {number|null}
	 */
	const widestPairMeters = (coords, distance) => {
		const points = (Array.isArray(coords) ? coords : []).filter(
			(point) => Array.isArray(point) && isFiniteNumber(point[0]) && isFiniteNumber(point[1]),
		);
		if (points.length < 2)
		{
			return null;
		}

		let max = 0;
		for (let i = 0; i < points.length - 1; i++)
		{
			for (let j = i + 1; j < points.length; j++)
			{
				max = Math.max(max, distance(points[i], points[j]));
			}
		}

		return max > 0 ? max : null;
	};

	/**
	 * Closest pair among the group's members - the distance that decides whether the group can come apart
	 * at all.
	 *
	 * @param {Array<[number, number]>} coords
	 * @param {function([number, number], [number, number]): number} distance
	 * @returns {number|null} null for fewer than two usable points
	 */
	const closestPairMeters = (coords, distance) => {
		const points = (Array.isArray(coords) ? coords : []).filter(
			(point) => Array.isArray(point) && isFiniteNumber(point[0]) && isFiniteNumber(point[1]),
		);
		if (points.length < 2)
		{
			return null;
		}

		let min = Infinity;
		for (let i = 0; i < points.length - 1; i++)
		{
			for (let j = i + 1; j < points.length; j++)
			{
				min = Math.min(min, distance(points[i], points[j]));
			}
		}

		return Number.isFinite(min) ? min : null;
	};

	module.exports = {
		metresPerPixel,
		stackRadiusMeters,
		endpointRadiusMeters,
		admittingRadiusMeters,
		zoomToSeparate,
		zoomToFrame,
		closestPairMeters,
		widestPairMeters,
		FRAME_FILL_RATIO,
		MAX_MAP_ZOOM,
		EQUATOR_METRES_PER_PIXEL,
		TIE_BREAK_ZOOM,
	};
});
