/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-assets
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-assets', (require, exports, module) => {
	const { MarkerType } = require('stafftrack/layout/check-in-v3/marker-type');
	const {
		getCheckInMarkerId,
		COLLAPSE_PIN_CHECK_IN_ID,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/marker-ids');
	const {
		buildRouteSegments,
		distanceMeters,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-segmenter');
	const { buildRouteLayers } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-layers');
	const { stackRoutePoints } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-stacker');
	const {
		zoomToSeparate,
		closestPairMeters,
		endpointRadiusMeters,
		admittingRadiusMeters,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/stack-zoom');
	const {
		ENDPOINT_SPLIT_PX,
		STACK_RADIUS_METERS,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/map-thresholds');
	const { buildHeadingCandidates } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-heading');
	const { buildRoutePoints, pathShareAt, RoutePointKind } = require('stafftrack/check-in-v3/significant-events');
	const { MarkerKind } = require('stafftrack/check-in-v3/enums');
	const {
		clipTrackToFreshWindow,
		buildGeometricRampPlan,
		buildDayGradientPlan,
		mixHexColors,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-line-freshness');
	const { shiftPointToLane } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-fanout');
	const { smoothPath } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/path-smoothing');
	const { createTrackProjector } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-projection');
	const POINT_STALE_THRESHOLD_SEC = 3600;

	/**
	 * Key of a row of the day. A marker and a track vertex are keyed by it and by the same rule, so
	 * neither side can quietly fail to meet the other over which of the two shapes of one number the
	 * answer quotes it as - the rule own-track-projection keys check-in ids by, for the same reason.
	 * Null for anything that is no positive number: the answer writes a row it has none of as 0 - the
	 * (int) of a missing ID, the way endpointFromTrack reads it - so 0 is no more a row than a missing
	 * id is. Were either keyed like any other, every such row would key alike and the first marker that
	 * came the same way would hold the lot of them.
	 *
	 * @param {*} id
	 * @returns {?string}
	 */
	const rowKey = (id) => {
		const isNumeric = typeof id === 'number'
			? Number.isFinite(id)
			: (typeof id === 'string' && id.trim() !== '' && Number.isFinite(Number(id)));

		return isNumeric && Number(id) > 0 ? String(Number(id)) : null;
	};

	/**
	 * Track vertices a significant event stands on, by index. A marker and the track point it was made
	 * from are one and the same row of the day, so they meet by id; a marker whose row is not in the
	 * track (an answer that carries one without the other) simply holds no vertex.
	 * The endpoints are left out - smoothPath holds the first and the last vertex of its own.
	 *
	 * @param {Array<{ id?: * }>} track
	 * @param {Array<{ kind: string, id: * }>} routeStops
	 * @returns {Set<number>}
	 */
	const significantVertexIndexes = (track, routeStops) => {
		const eventKeys = new Set();
		routeStops.forEach((stop) => {
			const key = stop.kind === RoutePointKind.EVENT ? rowKey(stop.id) : null;
			if (key !== null)
			{
				eventKeys.add(key);
			}
		});

		const indexes = new Set();
		(Array.isArray(track) ? track : []).forEach((point, index) => {
			const key = rowKey(point.id);
			if (key !== null && eventKeys.has(key))
			{
				indexes.add(index);
			}
		});

		return indexes;
	};

	/**
	 * Pure assembly of the route render state from raw route data. Produces the check-in marker
	 * descriptors, the polyline/arrow layer descriptors and the significant-event lookup indexes.
	 * No map, device or network side effects: the caller feeds the result into the map engine.
	 *
	 * On the team map several routes coexist, so the caller passes a prefix that namespaces every
	 * layer id (marker ids already carry the employee id) and a per-employee colour that is applied
	 * to the coloured layers (main / dash). Defaults keep an individual route byte-for-byte
	 * identical to the pre-team-map behaviour. The returned id lists let the orchestrator address one
	 * employee's layers/markers for isolation and z-order.
	 * @param {{ id: number, avatar: string, name: string }} employee
	 * @param {Array<object>} markers significant markers of the route
	 * @param {Array<{ lat: number, lon: number, time: number }>} track
	 * When the freshness clock is enabled (team map of two or more, open day), stale significant
	 * points are greyed via a per-marker `stale` flag. In the clean command view the clock also cuts the
	 * LINE to the freshness window: vertices older than the threshold are left out of the geometry
	 * entirely (so the stale trajectory is neither drawn nor tappable) and the surviving tail gets a
	 * `gradientStops` ramp fading it from transparent at the cut to opaque at the last position. It stays
	 * off for an individual route and isolation.
	 * The optional shiftedTrack is this employee's deck-of-cards fan-out polyline (real
	 * coordinates, vertex for vertex with track). The line is built straight from it and every marker /
	 * the live tail is moved onto the same shifted vector, so the line stays seamless and the markers
	 * sit on it. It is null for an individual route and isolation, keeping the geometry exact.
	 * When lastPositionOnly is set (the clean team command view, MICRO-01) only the terminal
	 * last-position marker is emitted - START, numbered / auto transit points and stacks are dropped -
	 * and that terminal is ALWAYS the employee-avatar marker on the route END, even on a closed day (where
	 * the individual view finishes on the finish disc) and even when the END folds into a stack (a cyclic day whose
	 * START and END collapse together): the stack is not drawn, the avatar takes the END coordinate and the
	 * stacked members resolve to it. The direction-arrow layer is suppressed and the white-kant background
	 * polyline of every solid segment is omitted, so the microteam lines render as a single coloured stroke
	 * without the outline, so the command scene shows lines plus one marker per employee. The markers are
	 * still read off the FULL track while the line is clipped to the freshness window: an employee whose
	 * every point is stale keeps their avatar on the last position and simply has no line. It is off for
	 * an individual route and an opened trajectory, which keep every significant point and the white kant.
	 * @param {{
	 *   isDayClosed?: boolean,
	 *   liveActive?: boolean,
	 *   routeConfig: object,
	 *   prefix?: string,
	 *   color?: ?string,
	 *   stale?: { enabled?: boolean, nowSec?: ?number, thresholdSec?: ?number },
	 *   shiftedTrack?: ?Array<{ lat: number, lon: number }>,
	 *   lastPositionOnly?: boolean,
	 * }} opts
	 * @returns {{
	 *   checkInMarkers: Array<object>,
	 *   routeLayers: Array<object>,
	 *   eventCoordsById: object,
	 *   eventMarkerById: object,
	 *   liveTailAnchor: ({
	 *     last: [number, number],
	 *     backgroundLayerId: string,
	 *     mainLayerId: string,
	 *     basePoints: Array<[number, number]>,
	 *     baseTimeSec: ?number,
	 *     bridgeLayerId: string,
	 *     detachedBackgroundLayerId: string,
	 *     detachedMainLayerId: string,
	 *   } | null),
	 *   soleRoutePoint: ([number, number] | null),
	 *   terminalStayPoint: ([number, number] | null),
	 *   routeLayerIds: Array<string>,
	 *   routeMarkerIds: Array<string>,
	 * }}
	 */
	const buildRouteAssets = (employee, markers, track, opts = {}) => {
		const {
			isDayClosed = false,
			liveActive = false,
			routeConfig,
			prefix = '',
			color = null,
			stale = null,
			shiftedTrack = null,
			lastPositionOnly = false,
			// The employee's position in the team render, used to stagger the command view's shiver.
			trembleOrder = null,
			// The radius "one place" means for the camera this render is for. Left out, it is the
			// geographic ceiling and the stacks are the ones every zoomed-out view has always drawn;
			// stack-zoom narrows it so a tap that pushes the map in can take a group apart.
			stackRadiusMeters = null,
		} = opts;
		const {
			enabled: staleEnabled = false,
			nowSec = null,
			thresholdSec = null,
		} = stale || {};
		const isStalePoint = (time) => (
			staleEnabled
			&& Number.isFinite(time)
			&& Number.isFinite(nowSec)
			&& Number.isFinite(thresholdSec)
			&& (nowSec - time) > thresholdSec
		);
		const checkInMarkers = [];
		const routeMarkerIds = [];

		// Deck-of-cards fan-out: on the team map the caller passes this employee's shifted
		// polyline (real coordinates). Line geometry, START / significant markers and the live tail all
		// ride the SAME shifted vector, so the line stays seamless and the markers sit on it. Without a
		// shifted track (individual route / isolation) every coordinate stays exact.
		const shiftCoords = (lat, lon) => {
			if (shiftedTrack == null)
			{
				return [lat, lon];
			}
			const shifted = shiftPointToLane(track, shiftedTrack, { lat, lon });

			return [shifted.lat, shifted.lon];
		};

		// A significant point rarely lands exactly on the GPS polyline, so its marker would float off the
		// trajectory and the gap would grow as the map zooms in. Anchor it on the track: project the raw
		// point onto it (nearest solid segment, dashed gap bridges skipped) and then move it onto the
		// fan-out lane with the SAME shiftCoords as every other marker. Falls back to the raw point when
		// the route has no solid segment to land on (track-less route / an all-gap track).
		//
		// The track here is the raw one and not the drawn geometry: the line goes through the median of
		// its window (path-smoothing) and the anchor does not, so on an intermediate vertex the two part
		// by the displacement of that median - metres, and visible at the closest zooms. The ends are not
		// affected, smoothPath holds the first and the last vertex. Where the anchor belongs is a decision
		// of its own: a check-in is a fact with an address on it, and the suite holds the marker to the
		// coordinate the server sent ("keeps the markers on the coordinates the server sent").
		const trackLatLng = (Array.isArray(track) ? track : []).map((point) => [point.lat, point.lon]);
		// One prepared track for the whole render: every significant point used to rebuild the segment
		// lengths and rescan the day from vertex zero (PERF-301).
		let trackProjector = null;
		const projectOntoTrack = (lat, lng) => {
			if (trackProjector === null)
			{
				trackProjector = createTrackProjector(trackLatLng, { gapMeters: routeConfig.gapDistanceMeters });
			}

			return trackProjector.project([lat, lng]);
		};

		const anchorOnTrack = (lat, lng) => {
			const projected = projectOntoTrack(lat, lng);
			const base = projected ? projected.point : [lat, lng];

			return shiftCoords(base[0], base[1]);
		};
		// A numbered check-in whose coordinate is the vertex of its own track row is drawn there unprojected: the
		// line runs through that vertex.
		let vertexByRowKey = null;
		const standsOnOwnVertex = (stop) => {
			if (stop.isNumbered !== true)
			{
				return false;
			}

			if (vertexByRowKey === null)
			{
				vertexByRowKey = new Map();
				(Array.isArray(track) ? track : []).forEach((point) => {
					const key = rowKey(point.id);
					if (key !== null)
					{
						vertexByRowKey.set(key, point);
					}
				});
			}

			const key = rowKey(stop.id);
			const vertex = key === null ? undefined : vertexByRowKey.get(key);

			return vertex !== undefined && vertex.lat === stop.lat && vertex.lon === stop.lng;
		};
		// START sits at the drawn line's first vertex: a START merged with the first event would otherwise
		// inherit the event coordinate and drift off the line start. Falls back to the raw point
		// when there is no track.
		const anchorStart = (lat, lng) => (
			trackLatLng.length > 0
				? shiftCoords(trackLatLng[0][0], trackLatLng[0][1])
				: shiftCoords(lat, lng)
		);

		// The colour rides on routeConfig so buildRouteLayers stays colour-agnostic; the background
		// (white kant) and the gap/timing thresholds are preserved untouched. A CLOSED day paints the
		// whole line in the day-done colour - the day is over, the path reads as finished end to end -
		// and that wins over an injected per-employee colour on purpose. Full routes only: the clean
		// command view keeps its per-employee colour and freshness fade.
		const dayClosedLineColor = (!lastPositionOnly && isDayClosed && routeConfig.dayClosedColor)
			? routeConfig.dayClosedColor
			: null;
		const lineColor = dayClosedLineColor ?? color;
		const effectiveRouteConfig = lineColor
			? {
				...routeConfig,
				mainLayer: { ...routeConfig.mainLayer, color: lineColor },
				dashLayer: { ...routeConfig.dashLayer, color: lineColor },
			}
			: routeConfig;

		const routeStops = buildRoutePoints(markers, track, {
			avatarUrl: employee.avatar,
			name: employee.name,
			employeeId: employee.id,
			isDayClosed,
		});

		const eventCoordsById = {};
		const eventMarkerById = {};
		// Keyed by the stack marker's own id, so the tap handler can look the group up from the marker the
		// engine reports and nothing else.
		const stackSplitZoomByMarkerId = {};
		const stackMemberCoordsByMarkerId = {};

		let zIndex = 0;
		// The colour of the path under a point: the day gradient (or the closed day's colour) sampled at the
		// share of the track's length the day had covered by the point's MOMENT. The share is significant-events
		// pathShareAt, the very one the timeline paints its rail by, so a check-in wears one colour on the map
		// and in the list. It is asked by the moment and not by the place: a day that comes back to a place it
		// has been at would otherwise paint the evening's dot in the colour of the morning.
		//
		// So a dot wears the colour the line had at the moment the check-in was made - which is the colour of
		// the line under the dot wherever the line was drawn through that moment, and parts from it on a bridge:
		// a check-in made while the tracker was silent stands where the bridges drawn across that silence meet
		// (standsOnOwnVertex), and a bridge stands for no moment of its own for the colour to agree with. The
		// moment wins there, the place follows it. A point bringing no moment at all takes the route's own
		// colour, the same one the rail gives a row without a share.
		//
		// Null (no tint, the stylesheet default) outside the views the gradient paints - the clean command view,
		// or a routeConfig without the day colours.
		const pathColorAt = (() => {
			if (lastPositionOnly)
			{
				return () => null;
			}

			const closedColor = isDayClosed ? (routeConfig.dayClosedColor ?? null) : null;
			const fromColor = routeConfig.dayGradientFromColor ?? null;
			const toColor = effectiveRouteConfig.mainLayer.color ?? null;
			if (!closedColor && (!fromColor || !toColor))
			{
				return () => null;
			}

			return (coords, time) => {
				if (closedColor)
				{
					return closedColor;
				}

				const share = pathShareAt(track, coords, time);

				return share === null ? toColor : mixHexColors(fromColor, toColor, share);
			};
		})();

		// The dots and their clusters wear the path's colour; the endpoints keep their own green and the
		// avatar its own blue. The heading arrows are no marker at all - they are a layer of the engine,
		// drawn in the theme's own grey.
		const PATH_COLOURED_TYPES = new Set([
			MarkerType.NUM_PIN,
			MarkerType.AUTO_DOT,
			MarkerType.STACK,
			MarkerType.ROUTE_END,
		]);

		const pushMarker = (checkInId, isAuto, coords, type, data, time = null) => {
			const markerId = getCheckInMarkerId(employee.id, checkInId, isAuto);
			zIndex += 1;
			const pathColor = PATH_COLOURED_TYPES.has(type) ? pathColorAt(coords, time) : null;
			const markerData = pathColor ? { ...data, pathColor } : data;
			const marker = {
				id: markerId,
				config: { coords, markerIcon: { type, data: markerData }, zIndex },
			};
			checkInMarkers.push(marker);
			routeMarkerIds.push(markerId);

			return marker;
		};

		// The terminal last-position avatar (trajectory END). Its data comes straight off the END route
		// point, which carries the employee fields (avatarUrl / name / employeeId / isDayClosed) whether it
		// is a synthetic track tip or a real check-in folded into the END.
		// isAuto followed the timeline verbatim while a dot under the avatar encoded the check-in type: the
		// timeline draws a numbered row for a manual tail and the auto marker for everything else (a synthetic
		// tip or a closed-day endpoint), so a point that is not numbered reads as an auto check-in. The design
		// retired that dot, so the value is still sent but no longer drawn.
		// An open route IS the employee's selected state: the pin grows its point, and its count badge
		// goes - every check-in the number stood for is drawn on the map right next to it, so the number
		// would only repeat what is already visible. `lastPositionOnly` is exactly the view where that is
		// not true: the command view draws lines and one marker per employee and no check-ins at all, so
		// there the count is the only thing saying how busy the day was.
		//
		// checkInCount comes off the employee rather than the stop: the badge counts the whole day, not
		// this point, so there is nothing for buildRoutePoints to carry. It is sent in both views and the
		// map engine drops it on a selected pin, keeping that rule in one place.
		const pushTerminalAvatar = (stop, coords) => pushMarker(stop.id, true, coords, MarkerType.EMPLOYEE_AVATAR, {
			time: stop.timeLabel,
			avatarUrl: stop.avatarUrl,
			name: stop.name,
			id: stop.employeeId,
			isDayClosed: stop.isDayClosed,
			isAuto: stop.isNumbered !== true,
			checkInCount: employee.checkInsCount,
			active: !lastPositionOnly,
			// The pin of a day still running breathes a soft halo (see .ci-avatar-glow): the person is
			// out there. A closed day's pin stands still - the day is over, nothing is happening. The
			// clean command view says the same thing differently: no halo (three of them pulsing at
			// once is noise), the pins take turns giving a little shiver instead - see `tremble`.
			live: stop.isDayClosed !== true && !lastPositionOnly,
			// The pin's place in the team's shiver round-robin (.ci-avatar--tremble): each pin shakes
			// once per cycle, offset from its neighbours by its order. Only the command view trembles.
			tremble: (lastPositionOnly && stop.isDayClosed !== true && Number.isFinite(trembleOrder))
				? trembleOrder
				: null,
		});

		// The end of a day that is over: the green finish disc, and - since the design gave that disc the
		// day's count - the marker the collapse leaves such a day standing on. Zoomed out far enough the map
		// trades a route's points for the marker that carries their count; a closed day draws no employee
		// pin, so the disc is both the end of the day and the other side of that trade (location
		// check-in-map, applyZoomState). The count is the employee's for the day being shown - the same
		// number the pin wears on an open day, and drawn only once the day's own points have come off.
		const pushClosedDayFinish = (stop, coords) => pushMarker(stop.id, true, coords, MarkerType.FINISH_POINT, {
			checkInCount: employee.checkInsCount,
		});

		// One shape of closed day has no disc of its own to be traded for: a day that comes back to where it
		// started folds its end into a group, and the group's disc comes off with the points like every
		// other figure. Left at that, such a day would be the one day in the timeline that never collapses.
		// So it is given a finish disc on the group's coordinate, marked for the map to hold out of sight
		// until the trade - drawn, the day is the design's: one disc on the group and no second one over it.
		//
		// Not the day's event marker: the group's disc stays that, and a tap still lands on it. So this one
		// carries a synthetic id like the route's other drawn-only marker (route-end), and is left out of
		// eventMarkerById / eventCoordsById. The id is only there to keep it off the group's own - what a
		// tap on it means is told by the map page, which says in the tap that the day is collapsed - so it
		// is minted from the shared key rather than from a literal (marker-ids, COLLAPSE_PIN_CHECK_IN_ID).
		const pushCollapseStandInFinish = (coords) => pushMarker(
			COLLAPSE_PIN_CHECK_IN_ID,
			true,
			coords,
			MarkerType.FINISH_POINT,
			{ checkInCount: employee.checkInsCount, collapsedOnly: true },
		);

		const renderSinglePoint = (stop) => {
			// The terminal avatar (clean command view, or an open non-live day's single view) marks the real
			// last position (track[last]), so it keeps the raw coordinate: projecting it would slide it back
			// along the line, onto the previous stop when the final leg is a gap bridge the projection skips.
			const isTerminalAvatarEnd = stop.kind === RoutePointKind.END
				&& (lastPositionOnly || (stop.isDayClosed !== true && !liveActive));
			// The closed-day finish flag stands on that same last vertex, and the projection has nothing to
			// give it there. END is the end of the drawn line by construction: a synthetic tip takes the last
			// track point, and a check-in folded into END has its own coordinate replaced by that same point
			// (significant-events), while smoothPath keeps the first and the last vertex out of the median.
			// So projecting the flag is a no-op at best, and at worst it walks it backwards: the projector
			// takes no leg longer than gapMeters, and a day ending on one - a dashed bridge, or simply the
			// stretch a car covered between two fixes - leaves it nothing nearer than the stop before that
			// leg, while the line runs on to the place the timeline calls the end of the day. START is held
			// to the line's first vertex for the same reason (anchorStart). The live-day END dot is a marker
			// of its own and goes on projecting, unless it is a numbered check-in on its own vertex.
			const isClosedDayFinish = stop.kind === RoutePointKind.END
				&& !lastPositionOnly
				&& !liveActive
				&& stop.isDayClosed === true;
			let coords;
			if (stop.kind === RoutePointKind.START)
			{
				coords = anchorStart(stop.lat, stop.lng);
			}
			else if (isTerminalAvatarEnd || isClosedDayFinish || standsOnOwnVertex(stop))
			{
				coords = shiftCoords(stop.lat, stop.lng);
			}
			else
			{
				coords = anchorOnTrack(stop.lat, stop.lng);
			}
			eventCoordsById[String(stop.id)] = coords;

			if (stop.kind === RoutePointKind.START)
			{
				const marker = pushMarker(stop.id, true, coords, MarkerType.START_POINT, {});
				eventMarkerById[String(stop.id)] = marker;

				return;
			}

			if (stop.kind === RoutePointKind.END)
			{
				// Clean command view: the terminal point is always the employee avatar, even on a closed day
				// (where the individual view draws the finish flag) or a live day (where it defers to the
				// separately drawn live-position avatar).
				if (lastPositionOnly)
				{
					const marker = pushTerminalAvatar(stop, coords);
					eventMarkerById[String(stop.id)] = marker;

					return;
				}

				// The live position is asked first, and a day reported closed does not outrank it: the two
				// cannot both be true (a live position needs an open day), so the pair is only ever seen
				// while the two disagree - a day resumed after being closed, until the route is read back.
				// The one standing on a fix of this moment wins, and the finish stays undrawn.
				if (liveActive)
				{
					// A synthetic END is the bare tip of the polyline the employee is still moving along;
					// the live-position avatar (drawn separately by the map-renderer) already stands for it,
					// so no terminal dot is drawn here. Only a real terminal stop (auto-stay/dwell or a manual
					// check-in folded into the END, isSynthetic false) gets the AUTO_DOT.
					if (stop.isSynthetic === true)
					{
						return;
					}

					const marker = stop.num === null
						? pushMarker(stop.id, true, coords, MarkerType.AUTO_DOT, {
							durationSec: stop.durationSec,
							stale: isStalePoint(stop.time),
						}, stop.time)
						: pushMarker(stop.id, false, coords, MarkerType.NUM_PIN, {
							num: stop.num,
							durationSec: stop.durationSec,
							stale: isStalePoint(stop.time),
						}, stop.time);

					eventMarkerById[String(stop.id)] = marker;
				}
				else if (stop.isDayClosed === true)
				{
					const marker = pushClosedDayFinish(stop, coords);
					eventMarkerById[String(stop.id)] = marker;
				}
				else
				{
					const marker = pushTerminalAvatar(stop, coords);
					eventMarkerById[String(stop.id)] = marker;
				}

				return;
			}

			const marker = stop.num === null
				? pushMarker(stop.id, true, coords, MarkerType.AUTO_DOT, {
					durationSec: stop.durationSec,
					stale: isStalePoint(stop.time),
				}, stop.time)
				: pushMarker(stop.id, false, coords, MarkerType.NUM_PIN, {
					num: stop.num,
					durationSec: stop.durationSec,
					stale: isStalePoint(stop.time),
				}, stop.time);

			eventMarkerById[String(stop.id)] = marker;
		};

		// A stack holding an end of the day stands on that end of the drawn line, as the end alone does (anchorStart,
		// renderSinglePoint's isClosedDayFinish). One holding both ends, or the END while the live position is drawn,
		// keeps its projected centroid while that lands on the leg of its own end - the first leg of the track for
		// START, the last for END - within STACK_RADIUS_METERS of the centroid: the projection skips legs longer than
		// gapMeters and could carry it off to another place of the day, or onto another pass of the day by this one.
		// Else it stands on END.
		const anchorStackHoldingFinish = (stack) => {
			if (stack.hasDayStart || liveActive)
			{
				const projected = projectOntoTrack(stack.coords[0], stack.coords[1]);
				const onOwnLeg = projected !== null
					&& (projected.index === trackLatLng.length - 2 || (stack.hasDayStart && projected.index === 0));
				if (onOwnLeg && distanceMeters(projected.point, stack.coords) <= STACK_RADIUS_METERS)
				{
					return shiftCoords(projected.point[0], projected.point[1]);
				}
			}

			const finish = stack.points.find((member) => member.kind === RoutePointKind.END);

			return shiftCoords(finish.lat, finish.lng);
		};

		// Rows of the day checked in at by hand - a manual check-in or one merged with a stay - keyed as the track is.
		// Read off the markers: a check-in folded into an end of the day keeps its id there, not its number.
		let manualRowKeys = null;
		const holdsManualCheckIn = (stack) => {
			if (manualRowKeys === null)
			{
				manualRowKeys = new Set();
				(Array.isArray(markers) ? markers : []).forEach((marker) => {
					const key = marker.kind === MarkerKind.STAY ? null : rowKey(marker.id);
					if (key !== null)
					{
						manualRowKeys.add(key);
					}
				});
			}

			return stack.points.some((member) => manualRowKeys.has(rowKey(member.id)));
		};

		// A group holding the finish is held to its end (anchorStackHoldingFinish) only when it holds a check-in made by
		// hand: a group of stays and the ends of the day alone goes on projecting its centroid, as the stays in it do.
		const anchorStack = (stack) => {
			if (stack.hasDayFinish)
			{
				return holdsManualCheckIn(stack)
					? anchorStackHoldingFinish(stack)
					: anchorOnTrack(stack.coords[0], stack.coords[1]);
			}

			if (stack.hasDayStart)
			{
				return anchorStart(stack.coords[0], stack.coords[1]);
			}

			const memberOnOwnVertex = [...stack.points].reverse().find((member) => standsOnOwnVertex(member));

			return memberOnOwnVertex
				? shiftCoords(memberOnOwnVertex.lat, memberOnOwnVertex.lng)
				: anchorOnTrack(stack.coords[0], stack.coords[1]);
		};

		const renderStack = (stack) => {
			const top = stack.points[stack.points.length - 1];
			const coords = anchorStack(stack);
			// One colour for the whole group: the colour of the moment of its top member, the check-in the stack is
			// keyed and aged by. Its members can be moments far apart on one place - a morning and an evening at the
			// office - and the place alone cannot tell which of them the disc stands for.
			const marker = pushMarker(top.id, !top.isNumbered, coords, MarkerType.STACK, {
				discs: stack.discs,
				count: stack.count,
				stale: isStalePoint(top.time),
				// Whether the day begins and whether it ends inside this group. The disc says how many
				// points it stands for and nothing about which, so a day that came back to the place it
				// started from - both of its ends within one place, the commonest shape a work day has -
				// left the map naming neither of them. The ends cannot leave the group instead: they are
				// the same place, so two endpoint discs would stand one on top of the other at every
				// camera the reader can reach. Sent as two flags because a group holds either end alone
				// as readily as both.
				hasDayStart: stack.hasDayStart,
				hasDayFinish: stack.hasDayFinish,
			}, top.time);

			// What a tap on this disc needs in order to answer "show me each of these": the zoom at which
			// the closest pair inside it finally reads as two discs, and where the group actually stands.
			// null means no zoom the engine can reach will separate them - several check-ins on one spot -
			// and the tap keeps its old meaning of opening the day at this point.
			const memberCoords = stack.points.map((member) => [member.lat, member.lng]);
			stackMemberCoordsByMarkerId[marker.id] = memberCoords;
			stackSplitZoomByMarkerId[marker.id] = zoomToSeparate(
				closestPairMeters(memberCoords, distanceMeters),
				stack.coords[0],
				// The clearance the tap has to buy is the box of what will stand there once the group is
				// apart, and an end of the day is the wider endpoint disc. Asked for the check-in box, the
				// tap lands on a camera where the two ends are drawn separately and still overlap.
				stack.hasDayStart || stack.hasDayFinish ? { splitPx: ENDPOINT_SPLIT_PX } : {},
			);

			stack.points.forEach((member) => {
				eventCoordsById[String(member.id)] = coords;
				eventMarkerById[String(member.id)] = marker;
			});

			// The held-back finish disc (see pushCollapseStandInFinish), for the shape where the end of the
			// day is no marker of its own: a day that came back to where it started folds both of its ends
			// into this group - the commonest shape a work day has, and the one `hasDayFinish` above is
			// about. The group's disc is in the collapse's hide list like every other point, so without a
			// disc here such a day would be the one that never collapses. It stands where the group stands,
			// which is where the reader last saw the day.
			const closedEnd = stack.points.find(
				(member) => member.kind === RoutePointKind.END && member.isDayClosed === true,
			);
			if (closedEnd)
			{
				pushCollapseStandInFinish(coords);
			}
		};

		// The band of grouping radii THIS render holds for, filled as the stacker weighs the day: from
		// (inclusive) the narrowest radius that still comes out exactly like this, until (exclusive) the
		// first radius at which something merges. The stacker weighs a gap for every decision it makes,
		// and each one flips at one radius - admittingRadiusMeters names it - so the pairs it grouped
		// stay grouped as long as the radius reaches the widest of them, and the ones it kept apart stay
		// apart as long as it falls short of the narrowest. Between the two there is no decision left to
		// change: the same grouping is what the stacker would come out with, and there is nothing for a
		// redraw to show.
		//
		// The open band (0 to infinity) is the honest answer for a day with no groups and no near misses:
		// no camera regroups it, because there is nothing in it to group.
		const stackRadiusBand = { from: 0, until: Infinity };
		const weighGap = (metres, endpoint, grouped) => {
			const edge = admittingRadiusMeters(metres, { endpoint });
			// No radius the map has admits this gap, so it is no boundary: the pair is two places at every
			// camera and the grouping cannot turn on it.
			if (edge === null)
			{
				return;
			}

			if (grouped)
			{
				stackRadiusBand.from = Math.max(stackRadiusBand.from, edge);
			}
			else
			{
				stackRadiusBand.until = Math.min(stackRadiusBand.until, edge);
			}
		};

		const groups = stackRoutePoints(routeStops, {
			onGapWeighed: weighGap,
			...(Number.isFinite(stackRadiusMeters)
				? {
					radiusMeters: stackRadiusMeters,
					// Derived here rather than passed in: the camera is reported as one radius, and this
					// is the surface that knows a group may hold an end of the day.
					endpointRadiusMeters: endpointRadiusMeters(stackRadiusMeters),
				}
				: {}),
		});
		groups.forEach((group) => {
			if (group.stack)
			{
				if (lastPositionOnly)
				{
					// Clean command view: significant-point stacks are dropped. A stack that folds the
					// closed-day finish (a cyclic day whose START and END collapse together) renders as the
					// single terminal avatar on the finish coordinate - never a stack. Its members collapse
					// onto that marker so a tap / centring still resolves through the event indexes.
					const terminal = group.stack.points.find((point) => point.kind === RoutePointKind.END);
					if (terminal)
					{
						const coords = shiftCoords(terminal.lat, terminal.lng);
						const marker = pushTerminalAvatar(terminal, coords);
						group.stack.points.forEach((member) => {
							eventCoordsById[String(member.id)] = coords;
							eventMarkerById[String(member.id)] = marker;
						});
					}

					return;
				}

				renderStack(group.stack);

				return;
			}

			// Clean command view: only the last-position (terminal) marker is drawn; START and transit
			// points are dropped.
			if (lastPositionOnly && group.point.kind !== RoutePointKind.END)
			{
				return;
			}

			renderSinglePoint(group.point);
		});

		// Clean command view of a day that has not moved anywhere yet: a track of one vertex is its START
		// alone (buildRoutePoints makes no END where both would be the same vertex), and the START is
		// dropped above like every other point - so the employee stood nowhere on the command map, with
		// neither a line nor a pin. The avatar goes where the END would have stood, on the last track point,
		// and takes over the group the START stands in, as it takes over a stack folding the END. The
		// employee fields come off the employee: of the route points only the END carries them.
		if (lastPositionOnly && trackLatLng.length > 0 && checkInMarkers.length === 0)
		{
			const pointsOf = (group) => (group.stack ? group.stack.points : [group.point]);
			const startGroup = groups.find(
				(group) => pointsOf(group).some((point) => point.kind === RoutePointKind.START),
			);
			if (startGroup)
			{
				const members = pointsOf(startGroup);
				const start = members.find((point) => point.kind === RoutePointKind.START);
				const [lastLat, lastLng] = trackLatLng[trackLatLng.length - 1];
				const coords = shiftCoords(lastLat, lastLng);
				const marker = pushTerminalAvatar({
					...start,
					avatarUrl: employee.avatar,
					name: employee.name,
					employeeId: employee.id,
					isDayClosed,
				}, coords);
				members.forEach((member) => {
					eventCoordsById[String(member.id)] = coords;
					eventMarkerById[String(member.id)] = marker;
				});
			}
		}

		// A day that has not moved anywhere yet: one track vertex, drawn as exactly one marker. The live
		// "you are here" avatar (64x72, anchored by its bottom edge) standing on the same spot covers that
		// 18x18 disc completely, so the orchestrator folds the overlay into this point while the current
		// position still coincides with it. Null for every other route, where the avatar has its own place.
		const soleRoutePoint = (trackLatLng.length <= 1 && checkInMarkers.length === 1)
			? checkInMarkers[0].config.coords
			: null;

		// The line is drawn from the shifted polyline when the fan-out is active (deck-of-cards) and
		// from the exact track otherwise. Timestamps stay keyed by the original track index, so freshness
		// is unaffected by the shift.
		//
		// Whichever it is, the geometry then goes through the median of its own window (path-smoothing):
		// the noise of the receiver is taken out of the LINE while the track itself - the markers, the
		// times, what the day is made of - is the one the server sent. The arrows are anchored to this
		// same geometry below, so they stay on the line they point along.
		const drawnTrack = (
			Array.isArray(shiftedTrack)
			&& Array.isArray(track)
			&& shiftedTrack.length === track.length
		)
			? shiftedTrack
			: track;
		const trackTimes = (Array.isArray(track) ? track : []).map((point) => point.time);
		// The vertex a significant point stands on is held out of the smoothing, the way the ends are:
		// its marker keeps the coordinate the server sent (a check-in is a fact with an address on it),
		// so a line taken away from that vertex by the median leaves the pin standing off the trajectory.
		// The clean command view draws no significant pin at all, so there the hold would cost the line
		// its smoothing and keep nothing on it.
		const heldGeometryIndexes = lastPositionOnly
			? null
			: significantVertexIndexes(track, routeStops);
		const geometryTrack = smoothPath(
			(Array.isArray(drawnTrack) ? drawnTrack : []).map((point) => [point.lat, point.lon]),
			trackTimes,
			{ heldIndexes: heldGeometryIndexes },
		).map(([lat, lon]) => ({ lat, lon }));
		const orderedPoints = (Array.isArray(track) ? track : []).map((point, i) => ({
			ts: point.time,
			coords: [geometryTrack[i].lat, geometryTrack[i].lon],
			// Thread the server's per-point leading-gap flag so the line breaks exactly where the timeline
			// rail does. Absent on legacy snapshots, in which case the segmenter falls back to its heuristic.
			gapBefore: point.gapBefore,
		}));
		// Clean command view: the line stops at the freshness window. Stale vertices never reach the
		// segmenter, so they produce no layer - nothing to draw and nothing to tap (a tap on a stale leg
		// used to open the trajectory through the layer's `emp-{id}-` prefix). Markers keep the full track.
		const lineTrack = (staleEnabled && lastPositionOnly)
			? clipTrackToFreshWindow(orderedPoints, { nowSec, thresholdSec })
			: orderedPoints;
		const segments = buildRouteSegments(
			lineTrack,
			routeConfig.gapThresholdSec,
			routeConfig.gapDistanceMeters,
		);
		const routeLayers = buildRouteLayers(segments, effectiveRouteConfig, { prefix, skipBackground: lastPositionOnly });

		// Live tail attachment. While the own today route is live, the current position is grown onto
		// the LAST SOLID segment of the main line as its final vertex (the orchestrator appends it on
		// every GPS tick) instead of a separate 2-point tail feature. Folding it into the same feature
		// turns the old tail/line junction into an INNER vertex, so the engine's round line-join closes
		// the bend and no micro-gap remains. The last segment is always solid (route-segmenter), so its
		// layers are route-{bg,main}-<lastIndex>. `last` stays the terminal coord for the existing
		// anchor consumers.
		//
		// That segment is either already drawn (>= 2 vertices, grown in place) or clipped to a SINGLE
		// vertex by a data gap falling right before the final point - the segmenter opens a fresh solid
		// segment after every bridge, and on a "check-in, long gap, check-in" day the last check-in is
		// that segment on its own. buildRouteLayers skips a one-vertex segment (a polyline needs two),
		// so its layer pair is free and the tail is created there from scratch, exactly like the
		// sole-point fallback below. Without it the live position stayed unconnected on such a day.
		const endStop = routeStops.find((stop) => stop.kind === RoutePointKind.END);
		const lastSegmentIndex = segments.length - 1;
		const lastSegment = lastSegmentIndex >= 0 ? segments[lastSegmentIndex] : null;
		// Time of the final vertex of the drawn geometry - the line is built in time order, so the tail
		// is attached at its newest point. It is what the orchestrator cuts its observed path against:
		// the fixes older than this vertex are the ones the track already carries. Null on a route with
		// no track at all, where there is nothing to overlap with.
		const lastLineTimeSec = lineTrack.length > 0 ? lineTrack[lineTrack.length - 1].ts : null;
		// Layers of their own, for the one shape the tail cannot draw inside the segment: a leading link
		// nobody observed. The link is then a dashed bridge and the way seen since it a line that starts
		// away from the route, so neither can live in the segment's own polyline. Stable ids, not rented
		// ones - re-adding replaces them in place, and the pair is the same on every send.
		// The clean command view stops its line at the freshness window, and the way seen must stop with
		// it: measured against the clipped line, a day-old observed path reads as uncovered whole and
		// walks its stale vertices back onto the very view that hides them. The bound is cut where the
		// line was cut, and it slides with the next rebuild the same way the line does. Null everywhere
		// the line is drawn whole.
		const freshFromSec = (staleEnabled && lastPositionOnly
			&& Number.isFinite(nowSec) && Number.isFinite(thresholdSec))
			? nowSec - thresholdSec
			: null;
		const detachedTailLayerIds = {
			bridgeLayerId: `${prefix}route-live-bridge`,
			detachedBackgroundLayerId: `${prefix}route-live-bg`,
			detachedMainLayerId: `${prefix}route-live-main`,
		};
		// The geometry the line is actually drawn with, for the orchestrator to cut its observed path
		// against: every solid stroke of the day, not just the one the tail hangs on - a line broken by a
		// bridge still carries the way its earlier strokes were drawn over. Bridges are left out on
		// purpose. A bridge marks a stretch nobody observed, so counting it as coverage would throw away
		// the very fixes that are the only record of that stretch. A one-vertex segment draws no polyline
		// and spans no way, so it is left out with them.
		const drawnSolids = segments.filter((segment) => !segment.gap && segment.points.length >= 2);
		const drawnGeometry = drawnSolids.map((segment) => segment.points);
		// When each stroke of the line SPEAKS, parallel to drawnGeometry stroke for stroke and vertex
		// for vertex: the coverage fold reads it to tell a moment the track already describes from a
		// moment the tracker was silent through.
		const drawnGeometryTimes = drawnSolids.map((segment) => segment.times);
		const grownTailAnchor = (
			liveActive
			&& endStop
			&& lastSegment
			&& !lastSegment.gap
			&& (lastSegment.points.length >= 2 || segments.length > 1)
		)
			? {
				last: shiftCoords(endStop.lat, endStop.lng),
				backgroundLayerId: `${prefix}route-bg-${lastSegmentIndex}`,
				mainLayerId: `${prefix}route-main-${lastSegmentIndex}`,
				basePoints: lastSegment.points,
				baseTimeSec: lastLineTimeSec,
				drawnGeometry,
				drawnGeometryTimes,
				freshFromSec,
				...detachedTailLayerIds,
			}
			: null;
		// A day that has not moved anywhere yet has no line to grow into: a single track vertex draws no
		// segment (a polyline needs two) and yields no END stop, so the attachment above never forms and
		// the live position would stand next to the sole marker unconnected. Anchor the tail on that
		// marker instead - the same background/main pair, created from scratch on segment index 0, which
		// a degenerate route always leaves free. While the position still coincides with the point the
		// orchestrator draws neither the overlay nor this line: there is nothing to connect.
		const soleTailAnchor = (liveActive && grownTailAnchor === null && soleRoutePoint !== null)
			? {
				last: soleRoutePoint,
				backgroundLayerId: `${prefix}route-bg-0`,
				mainLayerId: `${prefix}route-main-0`,
				basePoints: [soleRoutePoint],
				baseTimeSec: lastLineTimeSec,
				drawnGeometry,
				drawnGeometryTimes,
				freshFromSec,
				...detachedTailLayerIds,
			}
			: null;
		const liveTailAnchor = grownTailAnchor ?? soleTailAnchor;

		// The place the route ends AT, as against the bare tip of the line an employee still moving leaves
		// behind: a stop of their own or a check-in folded into the END (isSynthetic false). It is what the
		// orchestrator measures the live fix against to tell an employee standing inside their own stop -
		// where the tracker writes nothing and the fix only drifts - from one who has walked off it. Null on
		// a day that is not live and null on a synthetic tip, which marks no place at all. The degenerate
		// day (one vertex, one marker) yields no END and is answered by soleRoutePoint instead.
		const terminalStayPoint = (liveActive && endStop && endStop.isSynthetic !== true)
			? shiftCoords(endStop.lat, endStop.lng)
			: null;

		// Direction of travel, carried by the big arrow standing BESIDE the line - what the design draws.
		// The small chevrons that used to lie ON the line are gone: a chevron in the line's own colour is
		// invisible on the stripe it lies on, and in the kant colour it reads as a blot, and neither was ever
		// in the design file.
		//
		// What goes up is a dense ladder of CANDIDATES along the whole route, not the arrows themselves: how
		// many are worth drawing depends on how much line is on screen, and only the map knows that. It
		// keeps roughly one per screenful and hides the rest, hides them all while the whole route is in
		// view, and hides them again when the zoom takes the route's points off (location check-in-map.js
		// applyHeadingState). The `order` rides along so the map can pick a subset without trusting the
		// order anything happened to be added in.
		//
		// ONE LAYER, not a marker apiece. The candidates are features of a symbol layer of the engine, and
		// the map draws and turns them itself; the ladder used to be up to a hundred and twenty dom nodes
		// whose transforms MapLibre rewrote on every frame of every gesture.
		//
		// Skipped in the clean command view for the same reason its chevrons were: it shows lines and one
		// marker per employee, and three employees' arrows on one screen is not a reading aid.
		if (!lastPositionOnly)
		{
			const headingCandidates = buildHeadingCandidates(segments);
			if (headingCandidates.length > 0)
			{
				routeLayers.push({
					id: `${prefix}route-headings`,
					config: {
						type: 'headings',
						// TPL-02: a place, a bearing, the route order the map picks a subset by, and the room
						// the arrow has on the straight stretch it stands on. Pushed after the route's own
						// lines, so the symbol layer lands above them.
						points: headingCandidates.map((candidate, index) => ({
							lat: candidate.lat,
							lng: candidate.lng,
							bearing: candidate.bearing,
							order: index,
							straightMercatorMeters: candidate.straightMercatorMeters,
						})),
					},
				});
			}
		}

		// Hangs a length ramp onto the coloured line. The SOLID stretches take the per-segment gradient
		// stops; a DASHED bridge cannot - MapLibre's line metrics tear the dash layout into a dense
		// ripple - so it is painted the one colour of its midpoint, which the eye reads as part of the
		// same ramp. Everything rides on fresh options objects so the shared routeConfig.mainLayer /
		// dashLayer stay untouched.
		const applyRampPlan = (plan) => {
			plan.forEach(({ stops, midColor }, i) => {
				const patch = new Map([
					[`${prefix}route-main-${i}`, { gradientStops: stops }],
					[`${prefix}route-dash-${i}`, { color: midColor }],
				]);
				patch.forEach((optionsPatch, layerId) => {
					const layerIndex = routeLayers.findIndex((layer) => layer.id === layerId);
					if (layerIndex === -1)
					{
						return;
					}

					const layer = routeLayers[layerIndex];
					routeLayers[layerIndex] = {
						...layer,
						config: {
							...layer.config,
							options: { ...layer.config.options, ...optionsPatch },
						},
					};
				});
			});
		};

		// Freshness ramp over the clipped tail: the alpha runs by LENGTH, transparent where the line was
		// cut at the threshold and opaque at the last position. Dashed bridges take part too, so the ramp
		// does not jump across a data gap.
		if (staleEnabled && lastPositionOnly)
		{
			applyRampPlan(buildGeometricRampPlan(segments, effectiveRouteConfig.mainLayer.color));
		}

		// The day gradient: a live day's line starts in the day-start colour and arrives at the route's
		// own colour, blended evenly along the drawn length (dashed bridges included). Full routes only -
		// in the clean command view the ramp slot belongs to the freshness fade above - and never on a
		// closed day, which is painted the day-done colour end to end instead (see effectiveRouteConfig).
		if (!lastPositionOnly && !isDayClosed && routeConfig.dayGradientFromColor)
		{
			applyRampPlan(buildDayGradientPlan(
				segments,
				routeConfig.dayGradientFromColor,
				effectiveRouteConfig.mainLayer.color,
			));
		}

		const routeLayerIds = routeLayers.map((layer) => layer.id);

		// The check-in the line ends on, drawn as the same dot as every other check-in on the path - but ONLY
		// where nothing else already stands on that coordinate. It exists for one case: the opened trajectory
		// of a day still in progress, where the END is the employee's pin and the pin now hovers a dot radius
		// above its point, so without this the line would run into empty map under it. Everywhere else the
		// coordinate is already taken - by the finish disc of a closed day, by the auto/manual dot of a live
		// day's real terminal stop, by the unselected avatar of the clean command view standing on its own
		// point - and a second dot there covers what it lands on. It did: the finish's tick disappeared under
		// it, and the dot is 22 across against the finish's 32, so almost nothing of the disc was left.
		//
		// The pin has to paint OVER the dot where the two overlap, and push order does not decide that:
		// marker elements are siblings the engine appends as it receives them, so the pin claims the top in
		// the stylesheet instead (.ci-avatar-marker z-index, location check-in-map.css).
		//
		// Taken off the LAST DRAWN vertex rather than the last track point: with a fan-out the drawn line is
		// a shifted copy of the track, and the raw tip would leave the dot beside its own line.
		const endIsHoveringAvatar = endStop
			&& !lastPositionOnly
			&& endStop.isDayClosed !== true
			&& !liveActive;
		const lastDrawnSegment = segments.length > 0 ? segments[segments.length - 1] : null;
		const lastDrawnPoint = lastDrawnSegment && lastDrawnSegment.points.length > 0
			? lastDrawnSegment.points[lastDrawnSegment.points.length - 1]
			: null;
		if (lastDrawnPoint && endIsHoveringAvatar)
		{
			// Asked by the moment the line ends at: on a day that ends on the very spot it started from, the place
			// alone would hand the dot the colour the line starts in.
			pushMarker('route-end', true, lastDrawnPoint, MarkerType.ROUTE_END, {}, lastLineTimeSec);
		}

		return {
			checkInMarkers,
			routeLayers,
			eventCoordsById,
			eventMarkerById,
			stackSplitZoomByMarkerId,
			stackMemberCoordsByMarkerId,
			stackRadiusBand,
			liveTailAnchor,
			soleRoutePoint,
			terminalStayPoint,
			routeLayerIds,
			routeMarkerIds,
		};
	};

	module.exports = {
		buildRouteAssets,
		POINT_STALE_THRESHOLD_SEC,
	};
});
