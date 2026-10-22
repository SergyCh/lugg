/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-assets
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-assets', (require, exports, module) => {
	const { MarkerType } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/marker-type');
	const { getCheckInMarkerId } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/marker-ids');
	const { buildRouteSegments } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-segmenter');
	const { buildRouteLayers } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-layers');
	const { stackRoutePoints } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-stacker');
	const { buildDirectionArrows } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-arrows');
	const { buildRoutePoints, RoutePointKind } = require('stafftrack/check-in-v3/significant-events');
	const {
		clipTrackToFreshWindow,
		buildGeometricRampStops,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-line-freshness');
	const { shiftPointToLane } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-fanout');
	const { createTrackProjector } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-projection');
	// ROUTE_ARROW_MIN_LEG_METERS (TPL-02 #5) comes from the map-thresholds contract module; re-exported
	// below so importers keep resolving it from route-assets.
	const { ROUTE_ARROW_MIN_LEG_METERS } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/map-thresholds');

	const POINT_STALE_THRESHOLD_SEC = 3600;

	/**
	 * Pure assembly of the route render state from raw route data. Produces the check-in marker
	 * descriptors, the polyline/arrow layer descriptors and the significant-event lookup indexes.
	 * No map, device or network side effects: the caller feeds the result into the map engine.
	 *
	 * On the team map several routes coexist, so the caller passes a prefix that namespaces every
	 * layer id (marker ids already carry the employee id) and a per-employee colour that is applied
	 * to the coloured layers (main / dash / arrows). Defaults keep an individual route byte-for-byte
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
	 * the individual view finishes on the flag) and even when the END folds into a stack (a cyclic day whose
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
	 *   } | null),
	 *   soleRoutePoint: ([number, number] | null),
	 *   terminalEventId: (string | null),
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
		// trajectory and the gap would grow as the map zooms in. Anchor it on the drawn line: project the
		// raw point onto the track (nearest solid segment, dashed gap bridges skipped) and then move it onto
		// the fan-out lane with the SAME shiftCoords as every other marker. Falls back to the raw point when
		// the route has no solid segment to land on (track-less route / an all-gap track).
		const trackLatLng = (Array.isArray(track) ? track : []).map((point) => [point.lat, point.lon]);
		// One prepared track for the whole render: every significant point used to rebuild the segment
		// lengths and rescan the day from vertex zero (PERF-301).
		let trackProjector = null;
		const anchorOnTrack = (lat, lng) => {
			if (trackProjector === null)
			{
				trackProjector = createTrackProjector(trackLatLng, { gapMeters: routeConfig.gapDistanceMeters });
			}
			const projected = trackProjector.project([lat, lng]);
			const base = projected ? projected.point : [lat, lng];

			return shiftCoords(base[0], base[1]);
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
		// (white kant) and the gap/timing thresholds are preserved untouched.
		const effectiveRouteConfig = color
			? {
				...routeConfig,
				mainLayer: { ...routeConfig.mainLayer, color },
				dashLayer: { ...routeConfig.dashLayer, color },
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

		let zIndex = 0;
		const pushMarker = (checkInId, isAuto, coords, type, data) => {
			const markerId = getCheckInMarkerId(employee.id, checkInId, isAuto);
			zIndex += 1;
			const marker = {
				id: markerId,
				config: { coords, markerIcon: { type, data }, zIndex },
			};
			checkInMarkers.push(marker);
			routeMarkerIds.push(markerId);

			return marker;
		};

		// The terminal last-position avatar (trajectory END). Its data comes straight off the END route
		// point, which carries the employee fields (avatarUrl / name / employeeId / isDayClosed) whether it
		// is a synthetic track tip or a real check-in folded into the END.
		// isAuto styles the dot under the avatar in the map engine and follows the timeline verbatim: the
		// timeline draws a numbered row for a manual tail and the auto marker for everything else (a synthetic
		// tip or a closed-day endpoint), so a point that is not numbered reads as an auto check-in.
		const pushTerminalAvatar = (stop, coords) => pushMarker(stop.id, true, coords, MarkerType.EMPLOYEE_AVATAR, {
			time: stop.timeLabel,
			avatarUrl: stop.avatarUrl,
			name: stop.name,
			id: stop.employeeId,
			isDayClosed: stop.isDayClosed,
			isAuto: stop.isNumbered !== true,
		});

		const renderSinglePoint = (stop) => {
			// The terminal avatar (clean command view, or an open non-live day's single view) marks the real
			// last position (track[last]), so it keeps the raw coordinate: projecting it would slide it back
			// along the line, onto the previous stop when the final leg is a gap bridge the projection skips.
			// The closed-day finish flag and the live-day END dot still project onto the line.
			const isTerminalAvatarEnd = stop.kind === RoutePointKind.END
				&& (lastPositionOnly || (stop.isDayClosed !== true && !liveActive));
			let coords;
			if (stop.kind === RoutePointKind.START)
			{
				coords = anchorStart(stop.lat, stop.lng);
			}
			else if (isTerminalAvatarEnd)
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

				if (stop.isDayClosed === true)
				{
					const marker = pushMarker(stop.id, true, coords, MarkerType.FINISH_POINT, {});
					eventMarkerById[String(stop.id)] = marker;
				}
				else if (liveActive)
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
						})
						: pushMarker(stop.id, false, coords, MarkerType.NUM_PIN, {
							num: stop.num,
							durationSec: stop.durationSec,
							stale: isStalePoint(stop.time),
						});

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
				})
				: pushMarker(stop.id, false, coords, MarkerType.NUM_PIN, {
					num: stop.num,
					durationSec: stop.durationSec,
					stale: isStalePoint(stop.time),
				});

			eventMarkerById[String(stop.id)] = marker;
		};

		const renderStack = (stack) => {
			const top = stack.points[stack.points.length - 1];
			const hasStart = stack.points.some((point) => point.kind === RoutePointKind.START);
			// A stack folding the START (but not the cyclic START+END stack) anchors on the drawn line's
			// start; every other stack projects its centroid onto the line. The cyclic START+END stack
			// keeps its centroid, which the projection leaves in place when it already lies on the line.
			const coords = (hasStart && !stack.isStartFinish)
				? anchorStart(stack.coords[0], stack.coords[1])
				: anchorOnTrack(stack.coords[0], stack.coords[1]);
			const marker = pushMarker(top.id, !top.isNumbered, coords, MarkerType.STACK, {
				discs: stack.discs,
				count: stack.count,
				stale: isStalePoint(top.time),
			});

			stack.points.forEach((member) => {
				eventCoordsById[String(member.id)] = coords;
				eventMarkerById[String(member.id)] = marker;
			});
		};

		stackRoutePoints(routeStops).forEach((group) => {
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
		const geometryTrack = (
			Array.isArray(shiftedTrack)
			&& Array.isArray(track)
			&& shiftedTrack.length === track.length
		)
			? shiftedTrack
			: track;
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
			}
			: null;
		const liveTailAnchor = grownTailAnchor ?? soleTailAnchor;

		// Timeline row a tap on the live "you are here" overlay opens (handleMarkerClick): a real check-in
		// id when one folded into the END, the synthetic `track-end` otherwise, null with no END at all.
		const terminalEventId = endStop ? String(endStop.id) : null;

		// Direction arrows are suppressed in the clean command view: it shows only lines plus the
		// last-position marker. The individual route and an opened trajectory still draw them.
		if (!lastPositionOnly)
		{
			const arrowPoints = buildDirectionArrows(
				track,
				routeStops.map((stop) => ({ lat: stop.lat, lng: stop.lng, time: stop.time })),
				{
					minLegMeters: ROUTE_ARROW_MIN_LEG_METERS,
					gapMeters: routeConfig.gapDistanceMeters,
					stale: staleEnabled ? { enabled: true, nowSec, thresholdSec } : null,
					// Fan-out: the arrows are anchored to the shifted arrival vertices, so they
					// sit on the shifted line directly. No native options.offset any more.
					shiftedTrack,
				},
			);

			if (arrowPoints.length > 0)
			{
				routeLayers.push({
					id: `${prefix}route-arrows`,
					config: {
						type: 'arrows',
						points: arrowPoints,
						options: {
							color: effectiveRouteConfig.mainLayer.color,
							opacity: effectiveRouteConfig.mainLayer.opacity,
						},
					},
				});
			}
		}

		// Freshness ramp over the clipped tail: the alpha runs by LENGTH, transparent where the line was
		// cut at the threshold and opaque at the last position. Dashed bridges take part too, so the ramp
		// does not jump across a data gap. The stops ride on a fresh options object so the shared
		// routeConfig.mainLayer / dashLayer stay untouched.
		if (staleEnabled && lastPositionOnly)
		{
			const rampStops = buildGeometricRampStops(segments, effectiveRouteConfig.mainLayer.color);
			rampStops.forEach((gradientStops, i) => {
				[`${prefix}route-main-${i}`, `${prefix}route-dash-${i}`].forEach((layerId) => {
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
							options: { ...layer.config.options, gradientStops },
						},
					};
				});
			});
		}

		const routeLayerIds = routeLayers.map((layer) => layer.id);

		return {
			checkInMarkers,
			routeLayers,
			eventCoordsById,
			eventMarkerById,
			liveTailAnchor,
			soleRoutePoint,
			terminalEventId,
			routeLayerIds,
			routeMarkerIds,
		};
	};

	module.exports = {
		buildRouteAssets,
		ROUTE_ARROW_MIN_LEG_METERS,
		POINT_STALE_THRESHOLD_SEC,
	};
});
