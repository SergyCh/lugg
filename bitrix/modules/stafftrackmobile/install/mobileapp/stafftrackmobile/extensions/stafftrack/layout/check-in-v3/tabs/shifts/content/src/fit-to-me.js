/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/fit-to-me
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/fit-to-me', (require, exports, module) => {
	// The zoom the "focus on me" control frames at. The control asks for the closest look the map has, so
	// this is the map's own ceiling and not a level below it: both check-in engines stop at 18 - the
	// Leaflet tile layer, and the MapLibre map together with its raster source, are all capped there - and
	// both clamp what they are handed to that maximum. A single point carries no extent to fit, so the
	// ceiling is the whole of what decides the zoom: lower it and the camera stops short of the map.
	const FIT_TO_ME_MAX_ZOOM = 18;

	const isFinitePair = (coords) => Array.isArray(coords)
		&& Number.isFinite(coords[0])
		&& Number.isFinite(coords[1]);

	const livePositionCoords = (position) => {
		const coords = position ? [position.latitude, position.longitude] : null;

		return isFinitePair(coords) ? coords : null;
	};

	/**
	 * Camera arguments that bring the map onto the user's own position at the closest zoom the map has, or
	 * null when there is no own position to move to.
	 *
	 * The live position comes first and the last check-in is the fallback: the control answers "where am I
	 * now", and the check-in is only the best guess left while no fix has arrived.
	 *
	 * The frame is a single point, so `padding` is left out on purpose - it cannot influence the zoom of a
	 * degenerate box, and the persistent camera padding the engines keep is better left untouched.
	 *
	 * The cluster merge/split transition is skipped: it hides the markers for the length of the flight,
	 * which on a fit that lands on the user reads as the map blinking out from under them.
	 *
	 * @param {?{ latitude: number, longitude: number }} livePosition last position fix, if any
	 * @param {?Array<number>} lastCheckInCoords own last check-in [lat, lng], if any
	 * @returns {{
	 *   bounds: [[number, number]],
	 *   options: { maxZoom: number, skipClusterTransition: boolean },
	 * } | null}
	 */
	const buildFitToMe = (livePosition, lastCheckInCoords) => {
		const coords = livePositionCoords(livePosition)
			?? (isFinitePair(lastCheckInCoords) ? lastCheckInCoords : null);

		if (coords === null)
		{
			return null;
		}

		return {
			bounds: [coords],
			options: {
				maxZoom: FIT_TO_ME_MAX_ZOOM,
				skipClusterTransition: true,
			},
		};
	};

	module.exports = { buildFitToMe, FIT_TO_ME_MAX_ZOOM };
});
