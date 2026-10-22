/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/live-tail
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/live-tail', (require, exports, module) => {
	/**
	 * Geometry of the grown tail: the attached segment's own vertices plus the current position as the
	 * final one. Folding the live position into the segment (instead of drawing a separate two-point
	 * feature) turns the former junction into an inner vertex, so the engine's round line-join closes
	 * the bend and no micro-gap is left.
	 *
	 * @param {Array<[number, number]>} basePoints
	 * @param {{ latitude: number, longitude: number }} position
	 * @returns {Array<[number, number]>}
	 */
	const withLiveTailPoint = (basePoints, position) => [
		...basePoints,
		[position.latitude, position.longitude],
	];

	/**
	 * Layer descriptors of the tail over the given geometry. Re-adding an existing layer id replaces it
	 * in place, so the attached segment keeps its z-order and the rest of the route is untouched.
	 *
	 * An individual route draws the white kant plus the blue main line. The command-view lane is a single
	 * coloured stroke, so its attachment carries no backgroundLayerId and brings its own main-layer
	 * options - the lane colour and, on an open day, the freshness ramp - and the tail matches the stroke
	 * it extends instead of turning blue at the tip.
	 *
	 * @param {{ backgroundLayerId: ?string, mainLayerId: string, mainOptions?: object }} tail
	 * @param {Array<[number, number]>} points
	 * @param {{ backgroundStyle: object, mainStyle: object }} styles route-wide fallback styles
	 * @returns {Array<{ id: string, config: object }>}
	 */
	const buildLiveTailLayers = (tail, points, { backgroundStyle, mainStyle }) => {
		const layers = [];

		if (tail.backgroundLayerId)
		{
			layers.push({
				id: tail.backgroundLayerId,
				config: {
					type: 'polyline',
					points,
					options: backgroundStyle,
				},
			});
		}

		layers.push({
			id: tail.mainLayerId,
			config: {
				type: 'polyline',
				points,
				options: tail.mainOptions ?? mainStyle,
			},
		});

		return layers;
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
	const buildTeamLaneLiveTail = (assets, { terminalMarker, laneMainStyle }) => {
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
		};
	};

	module.exports = {
		withLiveTailPoint,
		buildLiveTailLayers,
		buildTeamLaneLiveTail,
	};
});
