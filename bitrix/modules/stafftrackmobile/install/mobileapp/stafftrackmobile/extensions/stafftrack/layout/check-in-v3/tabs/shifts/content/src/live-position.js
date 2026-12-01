/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/live-position
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/live-position', (require, exports, module) => {
	const { MarkerType } = require('stafftrack/layout/check-in-v3/marker-type');
	const { getEmployeeMarkerId } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/marker-ids');
	const { VIEW_MODE } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/initial-view');

	/**
	 * The overview modes (employee list, microteam command view) have no separate "you are here"
	 * overlay: clustering merges every marker without exception, so a second own marker would fold
	 * into a cluster with the ordinary one. The own marker is moved onto the live position instead,
	 * keeping its id - which is what keeps cluster id parsing and the tap handlers working.
	 *
	 * @param {?{ latitude: number, longitude: number }} position
	 * @returns {[number, number] | null}
	 */
	const livePositionCoords = (position) => (
		position ? [position.latitude, position.longitude] : null
	);

	/**
	 * Whether this marker is drawn on the geoposition of this very moment rather than on a place the
	 * employee has been at. True for the own marker alone: the fix comes from the session this screen
	 * holds, so the position is known to be current. A colleague's `livePosition` is the freshest point
	 * their pushes carried - a place they passed through, of an age nobody on the client can tell.
	 *
	 * It is what the halo of the icon is set by (location.check-in, marker-icon-factory: `live`), so
	 * the marker means the same thing in every view: the own route draws the live position as the
	 * "you are here" overlay, the overview modes move this marker onto it.
	 *
	 * @param {{ id: number }} employee
	 * @param {{ selfId: number, livePosition: ?{ latitude: number, longitude: number } }} context
	 * @returns {boolean}
	 */
	const standsOnLivePosition = (employee, { selfId, livePosition } = {}) => (
		employee?.id === selfId && livePositionCoords(livePosition) !== null
	);

	/**
	 * Coordinate an employee's list marker stands on. The user's own marker follows the geoposition
	 * session; a colleague's follows the technical track points their pushes carry (employee.livePosition).
	 * Neither is a check-in, and the last check-in is what stands under both.
	 *
	 * The own marker never stands on a point of a push, not even with no session position to fall back
	 * from. A push carries the technical track of the tracker - a place the employee passed through, of an
	 * age nobody on the client can tell - and the one surface holding a fix of THIS device is this screen.
	 * With no fix held, what is left to say where the user is is their own last check-in.
	 *
	 * lastCheckIn is left alone on purpose: it owns the address/time of the card and its dateCreateTs
	 * guards the monotonic list-marker update, so a live coordinate must never be written into it.
	 *
	 * @param {{ id: number, livePosition: ?{ coords: number[] }, lastCheckIn: { coords: number[] } }} employee
	 * @param {{ selfId: number, livePosition: ?{ latitude: number, longitude: number } }} context
	 * @returns {[number, number] | undefined}
	 */
	const employeeMarkerCoords = (employee, context = {}) => {
		if (standsOnLivePosition(employee, context))
		{
			return livePositionCoords(context.livePosition);
		}

		if (employee?.id === context.selfId)
		{
			return employee?.lastCheckIn?.coords;
		}

		return employee?.livePosition?.coords ?? employee?.lastCheckIn?.coords;
	};

	/**
	 * The point of a push that says where the employee is now. Two batches can reach the device in an order
	 * other than the one they were written in, so the point is picked by its own time rather than by its
	 * place in the list.
	 *
	 * @param {Array<{ lat: number, lon: number, time: number }>} points
	 * @returns {{ lat: number, lon: number, time: number } | null}
	 */
	const latestLivePoint = (points) => (
		(Array.isArray(points) ? points : []).reduce((latest, point) => {
			if (!point || !Number.isFinite(point.lat) || !Number.isFinite(point.lon))
			{
				return latest;
			}

			return (latest === null || (point.time ?? 0) >= (latest.time ?? 0)) ? point : latest;
		}, null)
	);

	/**
	 * The live position in the units of a track point (degrees, whole seconds), or null when this screen
	 * holds none for the timeline being opened: the position here is the user's own, so a colleague's
	 * terminal row would stand where the user is, and the route of a past day is already finished.
	 *
	 * The time is the native time of the fix: a one-shot answer comes out of a cache up to
	 * ONE_SHOT_FIX_MAX_AGE_MS deep, so labelling it "now" would date the end of the route by the opening of
	 * the sheet. `now` is the last resort and dates the position by the read, so one and the same fix comes
	 * out different on every read - a caller telling fixes apart hands the moment the fix arrived instead.
	 *
	 * The error the receiver declares travels with the fix: the radius the surfaces call "the same place"
	 * by follows it, and a position handed over without it is judged by the floor of that radius alone.
	 *
	 * @param {{
	 *   employeeId: ?number,
	 *   selfId: number,
	 *   isToday: boolean,
	 *   position: ?{ latitude: number, longitude: number, accuracyMeters?: ?number },
	 *   fixTimeMs: ?number,
	 *   now: number,
	 * }} context
	 * @returns {{ lat: number, lon: number, time: number, accuracyMeters: ?number } | null}
	 */
	const timelineLivePosition = ({ employeeId, selfId, isToday, position, fixTimeMs, now }) => {
		if (employeeId !== selfId || isToday !== true || !position)
		{
			return null;
		}

		return {
			lat: position.latitude,
			lon: position.longitude,
			time: Math.floor((Number.isFinite(fixTimeMs) ? fixTimeMs : now) / 1000),
			accuracyMeters: Number.isFinite(position.accuracyMeters) ? position.accuracyMeters : null,
		};
	};

	/**
	 * The lane's terminal avatar, i.e. the marker the live position moves. Null when the lane draws
	 * none of its own - the employee is folded into a shared FINISH_GROUP icon, or the day has no
	 * end point at all.
	 *
	 * @param {Array<object>} markers
	 * @returns {object | null}
	 */
	const findTerminalAvatar = (markers) => (
		(Array.isArray(markers) ? markers : []).find(
			(marker) => marker?.config?.markerIcon?.type === MarkerType.EMPLOYEE_AVATAR,
		) ?? null
	);

	/**
	 * Moves the terminal last-position avatar of a command-view lane onto the live position. Every
	 * other marker passes through untouched and nothing is mutated: the caller keeps the original
	 * descriptors (with the server coordinate) to restore once the live position is gone.
	 *
	 * It moves the one avatar findTerminalAvatar picks and no other, because that is the single
	 * descriptor the restore hands back: a second avatar moved here would keep the live coordinate -
	 * and, now, the halo with it - for the rest of the day.
	 *
	 * The avatar it moves stands on the fix of this moment, so it is given the same halo the own
	 * marker wears in every other view. Only the own lane is ever passed here (isOwnLiveTeamLane) -
	 * a colleague's lane keeps the coordinate the server answered with, and its avatar stays still.
	 *
	 * @param {Array<object>} markers lane markers built by buildRouteAssets
	 * @param {?{ latitude: number, longitude: number }} livePosition
	 * @returns {Array<object>}
	 */
	const withLiveTerminalPosition = (markers, livePosition) => {
		const coords = livePositionCoords(livePosition);
		const terminal = coords === null ? null : findTerminalAvatar(markers);
		if (terminal === null)
		{
			return markers;
		}

		return markers.map((marker) => {
			if (marker !== terminal)
			{
				return marker;
			}

			return {
				...marker,
				config: {
					...marker.config,
					coords,
					markerIcon: {
						...marker.config.markerIcon,
						data: { ...marker.config.markerIcon.data, live: true },
					},
				},
			};
		});
	};

	/**
	 * The employee's marker of the clustered overview list. The own marker keeps its `employee-{id}` id
	 * whether it stands on the live position or on the last check-in: the id is what the cluster tap
	 * handler and the marker tap handler resolve the employee by, so moving the marker must never mint
	 * a new one. The badge on the pin counts the employee's check-ins for the day, live position or not.
	 *
	 * The pins take turns giving a little shiver (.ci-avatar--tremble): the slot comes from the context
	 * rather than from an argument, so a marker redrawn on its own - the own pin follows the live
	 * position and is rebuilt without the rest of the list - keeps the slot it had among its neighbours
	 * instead of falling back to the first one and shaking out of turn.
	 *
	 * The context is an answer rather than a default, and since `live` joined it the answer costs
	 * more: a marker built without one stands on the server point AND wears no halo, and it carries the
	 * same id, so it overwrites the live marker. The paths that only ever draw a colleague pass an
	 * empty context on purpose (map-renderer, applyLivePointFromPush) rather than leaving it out.
	 *
	 * @param {object} employee
	 * @param {{ selfId: number, livePosition: ?{ latitude: number, longitude: number },
	 *   trembleOrderById: ?Map<number, number> }} context
	 * @returns {{ id: string, config: object }}
	 */
	const buildEmployeeListMarker = (employee, context) => ({
		id: getEmployeeMarkerId(employee.id),
		config: {
			coords: employeeMarkerCoords(employee, context),
			markerIcon: {
				type: MarkerType.EMPLOYEE_AVATAR,
				data: {
					id: employee.id,
					name: employee.name,
					avatarUrl: employee.avatar,
					isAuto: employee.lastCheckIn?.type === MarkerType.AUTO_CHECK_IN,
					checkInCount: employee.checkInsCount,
					tremble: context?.trembleOrderById?.get(employee.id) ?? null,
					// Written only where it is earned: an absent key leaves the icon of every other
					// avatar as it was, down to its identity (location.check-in, icon-key.js).
					...(standsOnLivePosition(employee, context) ? { live: true } : {}),
				},
			},
		},
	});

	/**
	 * The very same list marker, wearing the route-loading spinner. Opening a route redraws the marker
	 * that was just tapped - same id, so the engine drops the old one and creates a new one - which is
	 * why everything but `data.loading` has to stay identical. Building the coordinate here rather than
	 * from lastCheckIn is the point: the own marker may be standing on the live position, and re-pinning
	 * it to the server point would make the tapped marker travel across the map under the spinner.
	 *
	 * @param {object} employee
	 * @param {{ selfId: number, livePosition: ?{ latitude: number, longitude: number } }} context
	 * @returns {{ id: string, config: object }}
	 */
	const buildEmployeeLoadingMarker = (employee, context) => {
		const { id, config } = buildEmployeeListMarker(employee, context);

		return {
			id,
			config: {
				...config,
				markerIcon: {
					...config.markerIcon,
					data: { ...config.markerIcon.data, loading: true },
				},
			},
		};
	};

	/**
	 * A marker descriptor carrying the engine's animated-move flag: re-adding an existing id is a move in
	 * place, and this tells the engine to walk the marker there instead of teleporting it. On creation the
	 * flag is ignored, so a first fix still draws instantly; the duration and its `animateDuration` knob
	 * are written out at MARKER_MOVE_DURATION_MS in location (osm src/check-in-map-service.js).
	 *
	 * Applied at the moving call sites only, never inside the builders: the same builders draw the whole
	 * list of employees, and a marker of somebody else moves on a check-in of theirs - a jump with no walk.
	 *
	 * @param {{ id: string, config: object }} marker
	 * @returns {{ id: string, config: object }}
	 */
	const withAnimatedMove = (marker) => ({ ...marker, config: { ...marker.config, animate: true } });

	/**
	 * The own today route is the current screen - drawn already or still being opened. This is the
	 * question the geoposition session answers to: an open must never tear the session down and start it
	 * again, or the live position is lost for the whole load and every marker standing on it falls back
	 * to the server coordinate.
	 *
	 * @param {{
	 *   viewMode: string,
	 *   selectedEmployeeId: ?number,
	 *   selfId: number,
	 *   isViewingToday: boolean,
	 * }} context
	 * @returns {boolean}
	 */
	const isOwnTodayRouteSelected = ({ viewMode, selectedEmployeeId, selfId, isViewingToday }) => (
		viewMode === VIEW_MODE.EMPLOYEE_ROUTE
		&& selectedEmployeeId === selfId
		&& isViewingToday === true
	);

	/**
	 * The own today route is on screen and drawn. It draws the live position as a separate "you are here"
	 * overlay marker, which is what makes it the one view with its own live-position rules. Being drawn is
	 * the whole difference from isOwnTodayRouteSelected, and it is what everything that renders asks for:
	 * an overlay belongs on top of a route, not on top of the scene the open is about to replace.
	 *
	 * @param {{
	 *   viewMode: string,
	 *   isRouteReady: boolean,
	 *   selectedEmployeeId: ?number,
	 *   selfId: number,
	 *   isViewingToday: boolean,
	 * }} context
	 * @returns {boolean}
	 */
	const isViewingOwnTodayRoute = (context) => (
		isOwnTodayRouteSelected(context) && context.isRouteReady === true
	);

	/**
	 * The tracking conditions of the map itself, i.e. everything about what is on screen. It is one
	 * clause of the subscription decision, not the decision: the screen asks desiredLiveState, which
	 * weighs the app state on top of this.
	 *
	 * Common ground for every view: the map is up, the check-in tab is the visible one, the workday is
	 * open. On top of that either the own today route is the current screen (it draws the live overlay
	 * marker), or an overview mode shows the own ordinary marker and may move it.
	 *
	 * The route counts from the moment it is selected, not from the moment it is drawn. Dropping the
	 * session for the length of the load would throw the live position away, and the route would then be
	 * built from the server coordinate alone: the marker the user has just tapped visibly jumps aside
	 * before the trajectory appears.
	 *
	 * The overview modes never power the GPS on their own: they join the session only while auto check-in
	 * is already tracking. With auto check-in off the own marker keeps standing on the last check-in - the
	 * map tab is not allowed to turn the GPS on just to animate a marker.
	 *
	 * The list drops out while search is open (the filtered scene is not the overview), and the command
	 * view needs the own lane on the team map - there is no marker of one's own to move otherwise.
	 *
	 * @param {{
	 *   isMapReady: boolean,
	 *   areTabsActive: boolean,
	 *   isWorkdayOpened: boolean,
	 *   isViewingToday: boolean,
	 *   viewMode: string,
	 *   selectedEmployeeId: ?number,
	 *   selfId: number,
	 *   isAutoCheckInTracking: boolean,
	 *   isSearchActive: boolean,
	 *   isSelfOnTeamMap: boolean,
	 * }} context
	 * @returns {boolean}
	 */
	const shouldTrackLivePosition = (context) => {
		const {
			isMapReady,
			areTabsActive,
			isWorkdayOpened,
			isAutoCheckInTracking,
			isViewingToday,
			viewMode,
			isSearchActive,
			isSelfOnTeamMap,
		} = context;

		if (isMapReady !== true || areTabsActive !== true || isWorkdayOpened !== true)
		{
			return false;
		}

		if (isOwnTodayRouteSelected(context))
		{
			return true;
		}

		if (isAutoCheckInTracking !== true || isViewingToday !== true)
		{
			return false;
		}

		if (viewMode === VIEW_MODE.EMPLOYEE_LIST)
		{
			return isSearchActive !== true;
		}

		return viewMode === VIEW_MODE.TEAM_ROUTES && isSelfOnTeamMap === true;
	};

	/**
	 * What the screen is to do with the shared geoposition source right now. Three outcomes, because
	 * letting the session go and forgetting where the user is are different things: the app going to
	 * the background must do the first without the second, or every switch between applications ends
	 * with the avatar jumping back onto the server coordinate and the route redrawn twice.
	 */
	const LIVE_STATE = Object.freeze({
		/** Hold a subscription and follow the position. */
		TRACK: 'track',
		/** Let the session go, keep the marker, the live tail and the drawn route as they are. */
		RELEASE_KEEP_RENDER: 'release-keep-render',
		/** Let the session go and undraw everything built from the position. */
		RELEASE_AND_FORGET: 'release-and-forget',
	});

	/**
	 * The subscription decision itself: a derivative of the current conditions, recomputed whenever any
	 * of them changes, rather than the sum of the events that happened.
	 *
	 * The app state is one of those conditions and not a correction applied next to them. The recompute
	 * is reached from inputs that keep arriving with the app in the background - the workday state comes
	 * over pull - and from asynchronous paths that can settle after the app is gone; any of them would
	 * otherwise turn the geolocation back on behind a backgrounded app.
	 *
	 * A backgrounded app releases the session whatever is on screen, and it releases it only: the map
	 * nobody is looking at has no reason to change, and the position it holds is answered for again by
	 * the recompute that runs on the way back.
	 *
	 * A paused workday is read the same way and for the same reason: a break is not the end of the day, the
	 * user has not gone anywhere, and what is drawn goes on standing for where they are. Forgetting the
	 * position here is what used to leave the route on the last vertex of the track and the clustered list
	 * on the last check-in - two different places on a tracked day. The sparing holds only while the pause
	 * is the one condition missing: anything else forgets the position, pause or no pause.
	 *
	 * @param {object} context the tracking conditions plus `isForeground` and `isWorkdayPaused`
	 * @returns {string} one of LIVE_STATE
	 */
	const desiredLiveState = (context) => {
		if (context?.isForeground !== true)
		{
			return LIVE_STATE.RELEASE_KEEP_RENDER;
		}

		if (shouldTrackLivePosition(context))
		{
			return LIVE_STATE.TRACK;
		}

		const pauseIsTheOnlyLoss = context?.isWorkdayPaused === true
			&& shouldTrackLivePosition({ ...context, isWorkdayOpened: true });

		return pauseIsTheOnlyLoss ? LIVE_STATE.RELEASE_KEEP_RENDER : LIVE_STATE.RELEASE_AND_FORGET;
	};

	/**
	 * Age at which a fix stops being an answer about where the user is now. The native layer serves a
	 * position request out of a cache of about this depth, so an answer can be that old the moment it
	 * arrives; the auto check-in admits a fix under the same bound.
	 */
	const ONE_SHOT_FIX_MAX_AGE_MS = 60000;

	/**
	 * Native time of a fix, or null when the native app gave none (the field is optional).
	 *
	 * @param {?{ timestamp?: number }} fix
	 * @returns {number | null}
	 */
	const fixTimeOf = (fix) => (Number.isFinite(fix?.timestamp) ? fix.timestamp : null);

	/**
	 * Whether a one-shot answer is worth drawing. The realtime session is raised before the request is
	 * made, so by the time the answer arrives the map may already stand on a fix of the session's own -
	 * and the answer, served from the native cache, may be the older of the two. Drawn as it is, it
	 * walks the marker and the live tail backwards.
	 *
	 * A fix carrying no time of its own is drawn: there is nothing to judge it by, which is the same
	 * reading the auto check-in makes of one.
	 *
	 * @param {{ fixTime: ?number, shownFixTime: ?number, now: number }} context
	 * @returns {boolean}
	 */
	const shouldApplyOneShotFix = ({ fixTime, shownFixTime, now }) => {
		if (!Number.isFinite(fixTime))
		{
			return true;
		}

		if (now - fixTime > ONE_SHOT_FIX_MAX_AGE_MS)
		{
			return false;
		}

		return !Number.isFinite(shownFixTime) || fixTime >= shownFixTime;
	};

	module.exports = {
		livePositionCoords,
		employeeMarkerCoords,
		latestLivePoint,
		buildEmployeeListMarker,
		buildEmployeeLoadingMarker,
		withLiveTerminalPosition,
		withAnimatedMove,
		findTerminalAvatar,
		timelineLivePosition,
		isOwnTodayRouteSelected,
		isViewingOwnTodayRoute,
		shouldTrackLivePosition,
		desiredLiveState,
		fixTimeOf,
		shouldApplyOneShotFix,
		ONE_SHOT_FIX_MAX_AGE_MS,
		LIVE_STATE,
	};
});
