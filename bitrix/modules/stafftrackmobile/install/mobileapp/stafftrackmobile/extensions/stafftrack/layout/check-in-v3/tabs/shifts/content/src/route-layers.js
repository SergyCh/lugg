/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-layers
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-layers', (require, exports, module) => {
	/**
	 * Builds the polyline layer descriptors for a route from pre-computed segments.
	 * Solid segments produce a background + main pair (or just the coloured main line when skipBackground
	 * drops the white kant for the clean microteam command view); gap segments produce a dashed bridge.
	 * Layer colours are read straight from routeConfig (the caller injects a per-employee colour
	 * into mainLayer/dashLayer for the team map). The prefix namespaces every layer id so several
	 * routes can coexist on the map without overwriting each other's layers.
	 *
	 * The deck-of-cards fan-out is now baked into the segment coordinates by the orchestrator
	 * (the shifted polyline from computeFanout), so this builder no longer slices segments by an offset
	 * mask nor sets a native options.offset: each solid segment is one background/main pair keyed
	 * `route-{bg,main}-{i}`, which draws a single seamless line and keeps ids stable for the freshness
	 * gradient lookup. An individual route (unshifted coords) is byte-for-byte as before.
	 * @param {Array<{ gap: boolean, points: Array<[number, number]> }>} segments
	 * @param {object} routeConfig backgroundLayer / mainLayer / dashLayer style options
	 * @param {{ prefix?: string, skipBackground?: boolean }} [options] skipBackground omits the white-kant
	 *   background polyline of every solid segment (the microteam command view draws lines without the outline)
	 * @returns {Array<object>} layer descriptors { id, config }
	 */
	const buildRouteLayers = (segments, routeConfig, { prefix = '', skipBackground = false } = {}) => {
		const routeLayers = [];

		segments.forEach((segment, i) => {
			if (segment.points.length < 2)
			{
				return;
			}

			if (segment.gap)
			{
				routeLayers.push({
					id: `${prefix}route-dash-${i}`,
					config: {
						type: 'polyline',
						points: segment.points,
						options: routeConfig.dashLayer,
					},
				});

				return;
			}

			if (!skipBackground)
			{
				routeLayers.push({
					id: `${prefix}route-bg-${i}`,
					config: {
						type: 'polyline',
						points: segment.points,
						options: routeConfig.backgroundLayer,
					},
				});
			}

			routeLayers.push({
				id: `${prefix}route-main-${i}`,
				config: {
					type: 'polyline',
					points: segment.points,
					options: routeConfig.mainLayer,
				},
			});
		});

		return routeLayers;
	};

	module.exports = {
		buildRouteLayers,
	};
});
