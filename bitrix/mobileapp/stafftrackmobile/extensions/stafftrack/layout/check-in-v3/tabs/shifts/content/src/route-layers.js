/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-layers
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-layers', (require, exports, module) => {
	/**
	 * Builds the polyline layer descriptors for a route from pre-computed segments.
	 * Solid segments produce a background + main pair and gap segments a background + dashed pair, so a
	 * bridge carries the same white kant the solid line does; skipBackground drops the kant of both for
	 * the clean microteam command view, leaving just the coloured line.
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
				// The dashes get the same kant the solid line does. Without it the gaps of a route sat
				// directly on the basemap while its solid stretches wore an outline, so the two halves of one
				// path did not read as one path - and over a busy map the dashes lost their edges entirely.
				if (!skipBackground)
				{
					routeLayers.push({
						id: `${prefix}route-dash-bg-${i}`,
						config: {
							type: 'polyline',
							points: segment.points,
							// The kant of the solid line, wearing the dash pattern of the bridge it sits
							// under: a solid background would show white between the dashes instead of
							// outlining them. Both engines read dashArray in pixels - MapLibre divides it
							// by the line width on conversion - so the wider background keeps the dashes
							// of the thinner line in step with it. `collapsible` is what lets the engine
							// hide the route's lines when the map zooms out far enough for its points to
							// come off - see setRouteLinesCollapsed.
							options: {
								...routeConfig.backgroundLayer,
								dashArray: routeConfig.dashLayer.dashArray,
								collapsible: true,
							},
						},
					});
				}

				routeLayers.push({
					id: `${prefix}route-dash-${i}`,
					config: {
						type: 'polyline',
						points: segment.points,
						// `collapsible` is what lets the engine hide the route's lines when the map zooms out far
						// enough for its points to come off - see setRouteLinesCollapsed.
						options: { ...routeConfig.dashLayer, collapsible: true },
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
						// `collapsible` is what lets the engine hide the route's lines when the map zooms out far
						// enough for its points to come off - see setRouteLinesCollapsed.
						options: { ...routeConfig.backgroundLayer, collapsible: true },
					},
				});
			}

			routeLayers.push({
				id: `${prefix}route-main-${i}`,
				config: {
					type: 'polyline',
					points: segment.points,
					options: { ...routeConfig.mainLayer, collapsible: true },
				},
			});
		});

		return routeLayers;
	};

	module.exports = {
		buildRouteLayers,
	};
});
