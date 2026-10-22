/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content', (require, exports, module) => {
	const { Map: MapView, EventType } = require('layout/ui/map');
	const { AhaMomentsOrchestrator, AhaRunResult } = require('stafftrack/check-in-v3/aha-moments');
	const { Indent, Color, Component } = require('tokens');
	const { IconView, Icon } = require('ui-system/blocks/icon');
	const { BadgeButton, BadgeButtonDesign, BadgeButtonSize } = require('ui-system/blocks/badges/button');
	const { Avatar, AvatarEntityType } = require('ui-system/blocks/avatar');
	const { Text2, Text3 } = require('ui-system/typography/text');
	const { BBCodeText } = require('ui-system/typography/bbcodetext');
	const { Loc } = require('loc');
	const { PropTypes } = require('utils/validation');
	const { createTestIdGenerator } = require('utils/test');
	const { MarkerType } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/marker-type');
	const { TimelineBottomSheet, getTimelineSheetHeight } = require('stafftrack/check-in-v3/timeline');
	const {
		ClusterEmployeesBox,
		CLUSTER_EMPLOYEES_SHEET_HEIGHT,
	} = require('stafftrack/check-in-v3/cluster-employees');
	const {
		countSignificantEvents,
		buildRoutePoints,
		RoutePointKind,
		COINCIDE_METERS,
	} = require('stafftrack/check-in-v3/significant-events');
	const { CheckInForm } = require('stafftrack/layout/check-in-v3/form');
	const { DisabledCheckInView } = require('stafftrack/layout/check-in-v3/disabled-view');
	const { DisabledGeoView } = require('stafftrack/layout/check-in-v3/disabled-geo-view');
	const { UnsupportedMapView } = require('stafftrack/layout/check-in-v3/unsupported-map-view');
	const { Feature } = require('stafftrack/feature');
	const { Geo, GeoStatus } = require('utils/geo');
	const { MoreMenu } = require('stafftrack/check-in-v3/more-menu');
	const { stubImageUri } = require('stafftrack/layout/check-in-v3/tabs/shifts/stub');
	const { Type } = require('type');
	const { withCurrentDomain } = require('utils/url');
	const { CheckInMapRenderer } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/map-renderer');
	const { CurrentLocation } = require('stafftrack/check-in-v3/current-location');
	const { NO_RESULT, withDeadline, createCancellationToken } = require('stafftrack/check-in-v3/deadline');
	const { showErrorToast } = require('toast');
	const { DialogOpener } = require('im/messenger/api/dialog-opener');
	const { DateHelper } = require('stafftrack/date-helper');
	const { Search } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/search');
	const { SearchEmptyState } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/search-empty-state');
	const { DateFilter } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/date-filter');
	const { getMapData, getEmployeeRoute } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/api');
	const {
		isEmployeeMarker,
		getEmployeeIdFromCheckInMarker,
		getCheckInIdFromMarker,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/marker-ids');
	const { buildRouteAssets, POINT_STALE_THRESHOLD_SEC } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-assets');
	// Palette indexing A - positional: first free color per lane. Intentional divergence; do not unify.
	const { pickUnusedColor } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/employee-palette');
	const { computeFanout } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-fanout');
	const { groupFinishes, FINISH_GROUP_RADIUS_METERS } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/finish-group');
	const {
		collectDrawnBounds,
		boundsCorners,
		extendBoundsWithPoint,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/drawn-bounds');
	const {
		VIEW_MODE,
		MAX_TEAM_ROUTES,
		PUSH_TRANSITION,
		selectInitialView,
		decideTeamRoutePush,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/initial-view');
	const {
		upsertEmployeeInList,
		lastRoutePosition,
		pickLatestSelfCheckIn,
		nextSelfCheckIn,
		ENTITY_TYPE_MANUAL,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/employee-list-model');
	const {
		buildEmployeeListMarker,
		buildEmployeeLoadingMarker,
		desiredLiveState,
		employeeMarkerCoords,
		findTerminalAvatar,
		fixTimeOf,
		isOwnTodayRouteSelected,
		isViewingOwnTodayRoute,
		LIVE_STATE,
		shouldApplyOneShotFix,
		withLiveTerminalPosition,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/live-position');
	const {
		buildLiveTailLayers,
		buildTeamLaneLiveTail,
		withLiveTailPoint,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/live-tail');
	const { selectMapPush } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/check-in-push');
	const { buildClusterFocus } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/cluster-focus');
	const {
		getLocationPermissionPopupState,
	} = require('stafftrack/check-in-v3/location-permission-popup/api');
	const {
		LOCATION_PERMISSION_GRANTED_EVENT,
		LOCATION_PERMISSION_GRANTED_REMEMBERED,
	} = require('stafftrack/check-in-v3/location-permission-popup/const');
	const { Tourist } = require('tourist');
	const { createRenderGeneration } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/render-generation');
	const { PerfPoint } = require('debug/prism');
	const { Notify } = require('notify');
	const store = require('statemanager/redux/store');
	const { dispatch } = store;
	const {
		upsertCheckIns,
		setStatsByUser,
	} = require('stafftrack/statemanager/redux/slices/check-in');
	const {
		subscribeToCheckInPullEvents,
		unsubscribeFromCheckInPullEvents,
	} = require('stafftrack/statemanager/redux/slices/check-in/pull');
	const {
		observeCheckInListChange,
	} = require('stafftrack/statemanager/redux/slices/check-in/observers/list-observer');
	const {
		selectSelfAddedCheckIns,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/self-check-in-diff');
	const { usersUpserted, usersSelector } = require('statemanager/redux/slices/users');
	const { batchActions } = require('statemanager/redux/batched-actions');
	let WorkDayPill = null;
	let subscribeToWorkDayState = null;
	let WorkdayState = null;
	let selectWorkdayState = null;
	let selectIsLoaded = null;
	try
	{
		const workdayPill = require('timeman/workday-pill');
		WorkDayPill = workdayPill.WorkDayPill;
		subscribeToWorkDayState = workdayPill.subscribeToWorkDayState;
		WorkdayState = workdayPill.WorkdayState;

		const worktimeSlice = require('timeman/statemanager/redux/slices/worktime');
		selectWorkdayState = worktimeSlice.selectWorkdayState;
		selectIsLoaded = worktimeSlice.selectIsLoaded;
	}
	catch (error)
	{
		console.error(error);
	}

	const GRAYSCALE_WORKDAY_STATES = new Set([
		WorkdayState?.NOT_STARTED,
		WorkdayState?.PAUSED,
		WorkdayState?.CLOSED,
	]);

	const canReadWorkdayState = () => Boolean(selectWorkdayState && selectIsLoaded);

	const isWorkdayStateLoaded = () => canReadWorkdayState() && selectIsLoaded(store.getState());

	const readWorkdayState = () => selectWorkdayState(store.getState());

	const ROUTE_STATUS = {
		IDLE: 'idle',
		LOADING: 'loading',
		READY: 'ready',
	};

	const BoundsPaddingToFit = {
		// [top, right, bottom, left]. fitBounds frames marker ANCHORS, but the last-check-in
		// markers are large avatar drops (60x78, anchor [30,73]) whose icon overflows the anchor
		// by 30px left/right, 73px up and 5px down. Both the overview and a single route render
		// this avatar and share the same on-map chrome, so both pad for the icon extent PLUS the
		// chrome: top 160 keeps the avatar below the WorkDayPill (top-right), right 100 clears the
		// zoom/fit/locate controls (~40px wide at right:18), bottom 130 clears the action buttons,
		// left 40 stops the avatar clipping the left edge. Applied as the fitBounds padding option;
		// the persistent camera padding is kept at 0 (single-point eases pass zero) so values
		// never double up. OVERVIEW/ROUTE are separated only to allow future per-view tuning.
		OVERVIEW: [160, 100, 130, 40],
		ROUTE: [160, 100, 130, 40],
		SEARCH: [160, 100, 250, 40],
	};

	const ROUTE_REFRESH_THROTTLE_MS = 10000;

	// Duration of the animated route line grow on a push. Passed to the engine (setLayerPath duration)
	// and reused to reveal the new-position marker at the end of the grow, so the two stay in lockstep.
	// Matches the engine default ANIMATION_CONFIG.growSegment.duration.
	const ROUTE_GROW_ANIMATION_MS = 600;

	// Fallback for the primary render if the engine never emits MAP_LOADED (e.g. a remounted webview
	// that keeps a loaded style and does not re-fire 'load'): drive #showInitialView anyway so the
	// screen never stays stuck behind the shimmer. The style normally loads well under a second.
	const INITIAL_VIEW_STYLE_FALLBACK_MS = 3000;

	const WORKDAY_STATE_GATE_FALLBACK_MS = 2000;

	const BOTTOM_BUTTON_HEIGHT = 58;
	const BOTTOM_BUTTON_AVATAR_SIZE = 32;

	// Ignore "you are here" marker moves smaller than this: a standing user still gets ~1 fix/s
	// with GPS jitter (watch session distance filter is 0), so smaller shifts would make it shake.
	const MIN_MARKER_MOVE_METERS = 5;

	// Bottom map chrome (tab bar + safe area): map viewport is shorter than the screen
	// (~608 of ~844), so the sheet (half screen) covers that much LESS map height. Estimate, tunable.
	const MAP_BOTTOM_CHROME = 84;

	// Street-level zoom for the "focus on my last check-in" control (a single point would
	// otherwise zoom to the map's max, which is too close).
	const FIT_TO_ME_MAX_ZOOM = 16;

	// FINISH_GROUP marker sits above the route check-in markers (whose zIndex restarts per employee).
	const FINISH_GROUP_Z_INDEX = 1000;

	// FINISH_GROUP marker id: stable for a given member set and recognised by the team-map tap handler,
	// which opens the member list from it. Kept out of marker-ids (that file owns route marker ids only).
	const getFinishGroupMarkerId = (memberIds) => `finish-group-${[...memberIds].sort((a, b) => a - b).join('-')}`;
	const isFinishGroupMarker = (markerId) => typeof markerId === 'string' && markerId.startsWith('finish-group-');

	// A failed route load resolves to null, never to an empty day (loadEmployeeRoute), so nothing caches
	// or draws a network error as "no route". Only a fresh open falls back to this empty day: it cleared
	// the map before the request, so it has no previous content left to keep.
	const emptyRouteData = () => ({ markers: [], track: [], isDayClosed: false });

	// Ceiling on the wait for a position fix. The request goes into the native layer, which on some
	// paths - a request cancelled by the app being backgrounded among them - never answers at all. Wide
	// enough that a cold fix, which can take the better part of ten seconds, is not cut short.
	const GEO_REQUEST_DEADLINE_MS = 15000;

	// The bound of the same wait when the request is the permission question too. requestPosition() also
	// carries the OS permission dialog, the confirm that offers the settings and the return from them,
	// and what is waited on there is a person making up their mind rather than a native layer answering.
	// Measured against the bound above, a decision taken slower than it is thrown away - and nothing asks
	// again, because the iOS system dialog does not background the app and no resume follows: the screen
	// keeps the shimmer until it is opened anew. Bounded all the same, so a native layer that goes silent
	// still hands the latch back to the next attempt, but at the scale of the answer being waited for.
	const GEO_PERMISSION_DEADLINE_MS = 180_000;

	const GEO_PERMISSION_POLL_INTERVAL_MS = 2000;

	const GEO_REQUEST_REASON = {
		MOUNT: 'mount',
		RESUME: 'resume',
		PERMISSION_GRANT: 'permission grant',
		CHECK_IN_ENABLED: 'check-in enabled',
		TAB_RETURN: 'tab return',
	};

	class Content extends LayoutComponent
	{
		#worktimeUnsubscribe = null;
		#workdayState = null;
		#initialFocusApplied = false;
		#ahaTriggered = false;
		#currentLocationSubscribed = false;
		/** @type {{ latitude: number, longitude: number } | null} */
		#currentLocationPosition = null;
		/**
		 * Native time of the fix the map currently stands on, or null when that fix carried none. Kept
		 * for the one-shot gate alone: it is the only thing that has to tell an answer about now from one
		 * about a moment already drawn.
		 * @type {number | null}
		 */
		#currentLocationFixTime = null;
		/**
		 * Whether the "you are here" overlay marker is on the map. The map wrapper posts a removal into
		 * the WebView without checking that the id is there, so removals are sent on the drawn -> hidden
		 * transition only instead of on every position tick.
		 */
		#currentLocationMarkerDrawn = false;
		/**
		 * Live tail attachment while the own today route is live. Holds the last solid segment's
		 * layer ids and its base geometry; the current position is grown onto that segment as its
		 * final vertex on each tick, so the tail shares one feature with the main line (a clean round
		 * join at the bend, no micro-gap). Non-null only when tracking is active.
		 *
		 * The command view attaches the same way onto the own lane, where the line is a single coloured
		 * stroke: backgroundLayerId is null there (no white kant) and mainOptions carries the lane's own
		 * layer options (colour, freshness ramp) so the grown tail matches the stroke it extends.
		 * @type {{
		 *   last: number[],
		 *   backgroundLayerId: ?string,
		 *   mainLayerId: string,
		 *   basePoints: Array<number[]>,
		 *   mainOptions?: object,
		 * } | null}
		 */
		#liveTail = null;
		/** Whether the live tail's layer pair is on the map; gates its removal the same way. */
		#liveTailDrawn = false;
		/**
		 * Coordinate of the only marker of a route that has not moved anywhere yet (a single check-in on
		 * a one-vertex track), or null for every other route. See #isLiveMarkerOnSoleRoutePoint.
		 * @type {[number, number] | null}
		 */
		#soleRoutePoint = null;
		/**
		 * Timeline row a tap on the live "you are here" overlay opens (see handleMarkerClick). Null when
		 * the route has no terminal event to point at.
		 * @type {string | null}
		 */
		#terminalEventId = null;
		/**
		 * Corners of the frame the camera was fit to when the current route opened. Held until
		 * #frameLivePositionOnOpen consumes it; null outside an open route.
		 * @type {Array<[number, number]> | null}
		 */
		#openRouteFrame = null;
		/** @type {{ employee: object, markers: Array<object>, track: Array<object>, isDayClosed: boolean } | null} */
		#openRouteData = null;
		/**
		 * First shown view is the primary programmatic open (no preceding tap): it skips the loading
		 * placeholder avatar and reuses the route request prefetched in #init. Every later
		 * #showInitialView (e.g. a date reload) is a plain open.
		 */
		#isInitialViewPending = true;
		#initialRouteEmployeeId = null;
		/** @type {Promise<{ markers: Array<object>, track: Array<object>, isDayClosed: boolean } | null> | null} */
		#initialRoutePromise = null;
		/**
		 * Team routes prefetched by #init when the primary open lands on the whole-team view, keyed by
		 * employee id. #renderTeamRoutes consumes them once instead of re-issuing the loads, mirroring
		 * the single-route #initialRoutePromise prefetch. Null when the primary open is not the team view.
		 * @type {Map<number, Promise<{ markers: Array<object>, track: Array<object>, isDayClosed: boolean } | null>> | null}
		 */
		#initialTeamRoutePromises = null;
		/**
		 * Layer/marker ids of the own single route currently drawn, so a live push can grow the existing
		 * line in place (animated setLayerPath) instead of clearing and re-adding it. Null until the first
		 * self route is drawn; every clean (non-grow) render resets them to the fresh asset ids.
		 * @type {Array<string> | null}
		 */
		#selfRouteLayerIds = null;
		/** @type {Array<string> | null} */
		#selfRouteMarkerIds = null;
		/**
		 * Per-employee render state of the team map, keyed by employee id. Kept so the map can
		 * isolate one employee and refresh a single route on push without a full reload.
		 * terminalMarker is the lane's last-position avatar as it was BUILT (server coordinate), which
		 * is what the own lane is restored to once the live position goes away; it is null for a lane
		 * folded into a shared FINISH_GROUP icon.
		 * @type {Map<number, {
		 *   color: string,
		 *   lane: number,
		 *   routeLayerIds: Array<string>,
		 *   routeMarkerIds: Array<string>,
		 *   terminalMarker: ?object,
		 *   lastPointTime: number,
		 *   data: { markers: Array<object>, track: Array<object>, isDayClosed: boolean },
		 * }> | null}
		 */
		#teamRoutes = null;
		/**
		 * Fan-out cached together with the tracks it was computed from: `entries` are the exact
		 * { lane, track } pairs fed to computeFanout and `shiftedByLane` is its full result. The freshness
		 * tick redraws the same geometry about once a minute, so the O(N^2) detection is skipped whenever
		 * the team's tracks are the same arrays as on the cached pass.
		 * @type {{ entries: Array<{ lane: number, track: Array<object> }>, shiftedByLane: Map<number, Array<{ lat: number, lon: number }>> } | null}
		 */
		#teamFanout = null;
		/**
		 * Employee id whose full trajectory is currently open from the team command view (MICRO-03).
		 * Non-null only while that single view is on screen; the close button returns to the team and
		 * #drawTeamRoutes clears it on the redraw. The team stays cached in #teamRoutes throughout, so the
		 * return replays it without a reload (MICRO-04).
		 * @type {number | null}
		 */
		#isolatedEmployeeId = null;
		/**
		 * Grouped-finish markers of the team map: group marker id -> member employee ids and the
		 * coordinate the icon was drawn on. Kept so a tap on the FINISH_GROUP icon can frame the icon,
		 * open the member list and isolate the chosen employee.
		 * @type {Map<string, { memberIds: Array<number>, coords: [number, number] }> | null}
		 */
		#finishGroupMembers = null;
		#routeRefreshTimer = null;
		#routeRefreshLastAt = 0;
		/**
		 * Employee ids awaiting a throttled team-route refresh. Accumulates the members touched by
		 * pushes within one ROUTE_REFRESH_THROTTLE_MS window so a burst collapses into a single flush.
		 * @type {Set<number> | null}
		 */
		#pendingTeamRefreshIds = null;
		// Fires at the next moment a route point crosses the one-hour freshness threshold, so the team map
		// greys on time without waiting for a push. Cleared on every mode/isolation/unmount transition via
		// #resetRouteRefreshThrottle.
		#freshnessTimer = null;
		#userHasInteracted = false;
		// Whether the over-map shimmer holds through the next route/team load. True for a programmatic open
		// or a date reload (both via #showInitialView), so the map is never revealed mid-load. An
		// interactive open - a marker or cluster tap, a team isolation - sets it false, so the local
		// over-marker loader shows instead of the full-screen shimmer. Separate from #userHasInteracted on
		// purpose: that flag is also set on non-route interactions (fitBounds animation) and is unfit here.
		#holdMapShimmerForRouteLoad = true;
		#ownPositionFramingPending = false;
		#mapPageAwaitingInit = false;
		// Whether the current map instance's style has finished loading (engine MAP_LOADED). MapLibre
		// queues addLayers (the route line) behind the style 'load' while addMarkers draw immediately,
		// so the primary render must wait for this or the line lands seconds after its markers. Reset to
		// false on every (re)initialisation; #initialViewFallbackTimer flips it true if MAP_LOADED never
		// arrives, so the render is never stuck behind a missing engine event.
		#mapStyleReady = false;
		#mapStyleLoadPoint = null;
		#initialViewFallbackTimer = null;
		#mapReadyPoint = null;
		#workdayStateGateTimer = null;
		#workdayStateGateUnsubscribe = null;
		// Monotonic render-generation guard. Both async route renders bump it on entry; each drops its
		// frame if a newer render started before its await resolved, so a rapid double date change lands
		// on the last selected day even when the route promises resolve out of order.
		#renderGeneration = createRenderGeneration();
		// Local calendar date (YYYY-MM-DD) of the last today-scoped map load. Lets a session resumed after
		// midnight detect the day rollover and reload live "today" data instead of keeping the stale day.
		#todayMapDataLocalDate = null;
		// Whether auto check-in is tracking the user's position anyway. The overview modes follow the live
		// position only while it is true: the tab must never power the GPS on its own, so with auto
		// check-in off the own marker keeps standing on the last check-in.
		#isAutoCheckInTracking = false;
		// App state, an input of the live-position decision like any other (see desiredLiveState). Seeded
		// from the native state rather than assumed, so a screen mounted from a background context does
		// not start out claiming the foreground.
		#isForeground = Application.isBackground() !== true;
		// Guards the position request against a second entry while one is in flight. It used to be the
		// resume handler itself that was taken away for the duration - which is what made a hung request
		// unrecoverable, the handler never coming back. The deadline is what keeps this latch from
		// inheriting that flaw.
		#geoRequestInFlight = false;
		// The attempt that owns the latch. Only it may hand the latch back, so an attempt given up on
		// cannot free the one that replaced it, and its late answer is dropped rather than acted upon.
		#geoRequestToken = null;
		// Whether the screen is still on. An answer from the native layer can outlive it, and #init would
		// arm subscriptions that no unmount is left to take away again.
		#isMounted = false;
		#isGeoRetryPending = false;
		#permissionWatchTimer = null;

		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				prefix: 'shifts',
			});

			this.geo = new Geo();
			this.geoStatus = null;
			this.geoPosition = null;

			this.state = {
				isDisabled: this.props.preloadData.isEnabled !== true,
				isGeoDisabled: false,
				isLoading: true,
				isSearchResultEmpty: false,
				viewMode: VIEW_MODE.EMPLOYEE_LIST,
				selectedEmployeeId: null,
				isMapReady: false,
				routeStatus: ROUTE_STATUS.IDLE,
				isSearchActive: false,
				isWorkdayStateSettled: !canReadWorkdayState() || isWorkdayStateLoaded(),
			};

			/** @type {Map} */
			this.mapRef = null;

			/** @type {AhaStepTarget} */
			this.mapAhaAnchorRef = null;

			/** @type {AhaStepTarget} */
			this.addCheckInButtonRef = null;

			/** @type {AhaStepTarget} */
			this.checkInsButtonRef = null;

			/** @type {Search} */
			this.search = null;

			/** @type {DateFilter} */
			this.dateFilter = null;

			this.employees = [];
			this.hasSubordinates = false;
			this.isWesternPortal = true;
			this.checkInRolloutEnabled = {};
			this.routeTrackPoints = [];
			this.mapRenderer = new CheckInMapRenderer(this);
			this.handleCheckInPush = this.#onCheckInPush.bind(this);
			this.checkInListObserver = null;

			this.routeConfig = {
				gapThresholdSec: 300,
				gapDistanceMeters: 150,
				backgroundLayer: {
					color: Color.baseWhiteFixed.toHex(),
					weight: 9,
					opacity: 1,
					lineCap: 'round',
					lineJoin: 'round',
				},
				mainLayer: {
					color: '#0075FF',
					weight: 5,
					opacity: 1,
					lineCap: 'round',
					lineJoin: 'round',
				},
				dashLayer: {
					color: '#0075FF',
					weight: 4,
					opacity: 1,
					lineCap: 'round',
					lineJoin: 'round',
					dashArray: '8, 6',
				},
			};

			this.isBottomTabActive = true;
			this.isTopTabActive = true;
			this.pendingCheckInEnabled = false;
		}

		componentDidMount()
		{
			this.#isMounted = true;
			this.#setRightButtons();

			BX.addCustomEvent('check-in-settings:enabled', this.#onCheckInEnabled);
			BX.addCustomEvent('check-in-settings:disabled', this.#onCheckInDisabled);
			BX.addCustomEvent('onTabsSelected', this.#onBottomTabSelected);
			BX.addCustomEvent('stafftrack.check-in-v2.tabs:onTabSelected', this.#onTopTabSelected);
			// Both edges of the app state are watched for as long as the screen is mounted: it is an input
			// of the live-position decision, and the resume edge is also the screen's only way back from
			// whatever a failed attempt left behind. Nothing may take these away for the duration of a
			// wait - a wait that never ends would take the recovery with it.
			BX.addCustomEvent('onAppPaused', this.#onAppPaused);
			BX.addCustomEvent('onAppActive', this.#onAppActive);
			BX.addCustomEvent(LOCATION_PERMISSION_GRANTED_EVENT, this.#onLocationPermissionGranted);

			this.#subscribeToWorktime();
			this.#startMapReadyPoint();
			this.#watchWorkdayStateSettling();

			if (this.#canRequestGeo())
			{
				void this.#requestGeo(GEO_REQUEST_REASON.MOUNT);
			}
		}

		#onAppPaused = () => {
			this.#isForeground = false;
			this.#retireGeoRequest();
			this.#updateCurrentLocationTracking();
		};

		#onAppActive = () => {
			this.#isForeground = true;
			// Before the position request, not after it: the gate is answered from state already at hand,
			// so the session comes back at once instead of waiting out a network round trip.
			this.#updateCurrentLocationTracking();
			// The way back is also the way out of an enable that arrived while the app was away.
			this.#tryFlushPendingCheckInEnabled();
			this.#tryFlushPendingGeoRetry();

			if (this.#canRequestGeo())
			{
				void this.#requestGeo(GEO_REQUEST_REASON.RESUME);
			}
		};

		#onLocationPermissionGranted = () => {
			if (this.geoStatus === GeoStatus.SUCCESS)
			{
				return;
			}

			this.#retryGeoAfterPermissionGrant();
		};

		#retryGeoAfterPermissionGrant()
		{
			this.#retireGeoRequest();

			if (!this.#canRequestGeo() || !this.isBottomTabActive || !this.isTopTabActive)
			{
				this.#isGeoRetryPending = true;

				return;
			}

			void this.#requestGeo(GEO_REQUEST_REASON.PERMISSION_GRANT);
		}

		#tryFlushPendingGeoRetry()
		{
			if (!this.#isGeoRetryPending || !this.#canRequestGeo())
			{
				return;
			}

			if (!this.isBottomTabActive || !this.isTopTabActive)
			{
				return;
			}

			this.#isGeoRetryPending = false;
			this.#retryGeoAfterPermissionGrant();
		}

		// The screen asks the OS for a position only where a position is of any use to it: a device
		// without map support renders the unsupported view, and a backgrounded app has no map anybody is
		// looking at - the app state gates the one-shot request for the same reason it gates the
		// subscription, so neither raises a receiver behind a backgrounded app.
		#canRequestGeoForEnable()
		{
			return this.#isForeground && Feature.isCheckinMapSupported();
		}

		// The same, plus the view the request is normally made from. The enable path skips this one
		// condition and no other: a portal where check-in has just been switched on still renders the
		// disabled view, and turning it back into the map is what the request is there for.
		#canRequestGeo()
		{
			return this.#canRequestGeoForEnable() && !this.state.isDisabled;
		}

		#subscribeToWorktime()
		{
			if (!subscribeToWorkDayState)
			{
				return;
			}

			this.#worktimeUnsubscribe = subscribeToWorkDayState((widgetState) => {
				this.#workdayState = widgetState;
				this.#updateMapGrayscale(widgetState);
				this.#updateCurrentLocationTracking();
			});
		}

		#updateMapGrayscale(widgetState)
		{
			this.mapRef?.setGrayscale(GRAYSCALE_WORKDAY_STATES.has(widgetState));
		}

		#resolveInitialGrayscale()
		{
			if (!isWorkdayStateLoaded())
			{
				return false;
			}

			return GRAYSCALE_WORKDAY_STATES.has(readWorkdayState());
		}

		#watchWorkdayStateSettling()
		{
			if (this.state.isWorkdayStateSettled)
			{
				return;
			}

			this.#workdayStateGateUnsubscribe = store.subscribe?.(() => {
				if (isWorkdayStateLoaded())
				{
					this.#settleWorkdayStateGate();
				}
			});

			this.#workdayStateGateTimer = setTimeout(() => {
				this.#workdayStateGateTimer = null;
				this.#settleWorkdayStateGate();
			}, WORKDAY_STATE_GATE_FALLBACK_MS);
		}

		#settleWorkdayStateGate()
		{
			if (this.state.isWorkdayStateSettled)
			{
				return;
			}

			this.#stopWatchingWorkdayState();
			this.#applyLoadedWorkdayStateToMap();
			this.setState({ isWorkdayStateSettled: true }, () => {
				this.#tryRunAhaMoments();
			});
		}

		#applyLoadedWorkdayStateToMap()
		{
			if (!isWorkdayStateLoaded())
			{
				return;
			}

			this.#updateMapGrayscale(readWorkdayState());
		}

		#stopWatchingWorkdayState()
		{
			this.#workdayStateGateUnsubscribe?.();
			this.#workdayStateGateUnsubscribe = null;

			if (this.#workdayStateGateTimer)
			{
				clearTimeout(this.#workdayStateGateTimer);
				this.#workdayStateGateTimer = null;
			}
		}

		componentWillUnmount()
		{
			this.#isMounted = false;
			this.#unsubscribeFromEvents();
			BX.removeCustomEvent('check-in-settings:enabled', this.#onCheckInEnabled);
			BX.removeCustomEvent('onTabsSelected', this.#onBottomTabSelected);
			BX.removeCustomEvent('stafftrack.check-in-v2.tabs:onTabSelected', this.#onTopTabSelected);
			// The app-state handlers outlive every other teardown of this screen (a disabled check-in
			// unsubscribes the rest), so they are dropped here and nowhere else.
			BX.removeCustomEvent('onAppPaused', this.#onAppPaused);
			BX.removeCustomEvent('onAppActive', this.#onAppActive);
			BX.removeCustomEvent(LOCATION_PERMISSION_GRANTED_EVENT, this.#onLocationPermissionGranted);
			// The attempt in flight is given up on here as it is on a backgrounding: the screen it was
			// made for is gone, so its answer belongs to nobody.
			this.#retireGeoRequest();
			this.#worktimeUnsubscribe?.();
			this.#stopWatchingWorkdayState();
			// The map goes away with the component, so there is nothing left to undraw - only the shared
			// geoposition source outlives the screen and has to be let go of.
			this.#releaseCurrentLocation();
		}

		#unsubscribeFromEvents()
		{
			this.#resetRouteRefreshThrottle();
			this.#clearInitialViewFallbackTimer();
			this.#endMapReadyPoint();
			this.#mapStyleLoadPoint?.end();
			this.#mapStyleLoadPoint = null;
			BX.removeCustomEvent('check-in-settings:disabled', this.#onCheckInDisabled);
			BX.removeCustomEvent('onPullEvent-stafftrack', this.handleCheckInPush);
			unsubscribeFromCheckInPullEvents();
			this.checkInListObserver?.unsubscribe();
			this.checkInListObserver = null;
		}

		#setRightButtons()
		{
			const { parentWidget } = this.props;
			const { isDisabled, isGeoDisabled, isLoading } = this.state;

			parentWidget.setRightButtons(
				[
					!isDisabled && !isGeoDisabled && !isLoading && this.search?.getSearchButton(),
					!isDisabled && !isGeoDisabled && !isLoading && this.dateFilter?.getDateFilterButton(),
					{
						testId: this.getTestId('more-button'),
						type: Icon.MORE.getIconName(),
						callback: () => {
							this.moreMenu ??= new MoreMenu({ layoutWidget: parentWidget });
							this.moreMenu.show();
						},
					},
				].filter(Boolean),
			);
		}

		#onBottomTabSelected = (tabId) => {
			this.isBottomTabActive = tabId === 'check-in';
			this.#tryFlushPendingCheckInEnabled();
			this.#tryFlushPendingGeoRetry();
			this.#tryRunAhaMoments();
			this.#updateCurrentLocationTracking();
			this.#refreshAutoCheckInTrackingIfVisible();
			this.#requestGeoOnTabReturn();
		};

		#onTopTabSelected = ({ tabId, changed }) => {
			if (changed)
			{
				this.isTopTabActive = tabId === 'shifts';
				this.#tryFlushPendingCheckInEnabled();
				this.#tryFlushPendingGeoRetry();
				this.#tryRunAhaMoments();
				this.#updateCurrentLocationTracking();
				this.#refreshAutoCheckInTrackingIfVisible();
				this.#requestGeoOnTabReturn();
			}
		};

		#requestGeoOnTabReturn()
		{
			if (!this.#isMapVisible() || this.#hasMapCentre())
			{
				return;
			}

			void this.#requestGeo(GEO_REQUEST_REASON.TAB_RETURN);
		}

		// The auto check-in switch lives on a separate settings screen and posts no event back here, so
		// the verdict is re-read whenever the tab comes into view (and once on init). A stale verdict only
		// costs the overview modes one tab switch before the own marker starts (or stops) following.
		#refreshAutoCheckInTrackingIfVisible()
		{
			if (this.isBottomTabActive && this.isTopTabActive)
			{
				void this.#refreshAutoCheckInTracking();
			}
		}

		async #refreshAutoCheckInTracking()
		{
			const isTracking = await this.#readAutoCheckInTracking();

			if (isTracking === this.#isAutoCheckInTracking)
			{
				return;
			}

			this.#isAutoCheckInTracking = isTracking;
			this.#updateCurrentLocationTracking();
		}

		/**
		 * Whether the auto check-in cycle is tracking, which is the only thing the overview modes are
		 * allowed to join their live position to. The tracker raises the cycle on all of its
		 * preconditions (auto-check-in: passesTrackingPreconditions), and the settings flag is one of
		 * them: a permission granted through the system settings, with the popup never passed, leaves
		 * the tracker down while that flag alone says otherwise - and the map would then power the GPS
		 * up on its own, which is exactly what it must never do.
		 * @returns {Promise<boolean>}
		 */
		async #readAutoCheckInTracking()
		{
			const {
				isLoaded,
				isAutoCheckInEnabledInSettings,
				isCheckInRolloutEnabled,
				isGeoFeaturesAvailableByRegion,
			} = await getLocationPermissionPopupState();

			// An unknown verdict (a failed request) counts as "not tracking": the map never starts a GPS
			// session on a guess.
			if (isLoaded !== true || isAutoCheckInEnabledInSettings !== true || isCheckInRolloutEnabled !== true)
			{
				return false;
			}

			// Read the other way round than the flags above, the way the tracker reads it: only an
			// explicit ban of the region stops the cycle.
			if (isGeoFeaturesAvailableByRegion === false)
			{
				return false;
			}

			const token = createCancellationToken();

			if (!await this.#isLocationPermissionRemembered(token))
			{
				return false;
			}

			return Geo.isLocationPermissionGranted(await this.#readLocationPermission(token));
		}

		/**
		 * The marker the permission popup leaves behind. The tracker starts on it and not on the OS
		 * permission alone, so a map that reads only the latter would speak for a cycle that is down.
		 * @param {{ cancelled: boolean, cancel: function }} token
		 * @returns {Promise<boolean>}
		 */
		async #isLocationPermissionRemembered(token)
		{
			try
			{
				const ready = await withDeadline(Tourist.ready(), this.getGeoRequestDeadline(), token);

				return ready !== NO_RESULT && !Tourist.firstTime(LOCATION_PERMISSION_GRANTED_REMEMBERED);
			}
			catch (error)
			{
				console.error(error);

				return false;
			}
		}

		#onCheckInEnabled = () => {
			if (!this.state.isDisabled)
			{
				return;
			}

			if (!this.#canRequestGeoForEnable() || !this.isBottomTabActive || !this.isTopTabActive)
			{
				// held rather than dropped: nothing announces the enable a second time, and the screen
				// would keep the disabled view over a portal where check-in is already on
				this.pendingCheckInEnabled = true;

				return;
			}

			this.#requestGeoOnEnable();
		};

		#tryFlushPendingCheckInEnabled()
		{
			if (!this.pendingCheckInEnabled || !this.#canRequestGeoForEnable())
			{
				return;
			}

			if (!this.isBottomTabActive || !this.isTopTabActive)
			{
				return;
			}

			this.pendingCheckInEnabled = false;

			if (!this.state.isDisabled)
			{
				return;
			}

			this.#requestGeoOnEnable();
		}

		// The remembered status goes with the request: the disabled view is only left on a status that
		// changed, and the one the screen holds is the answer of a portal where check-in was still off.
		#requestGeoOnEnable()
		{
			this.geoStatus = null;
			void this.#requestGeo(GEO_REQUEST_REASON.CHECK_IN_ENABLED);
		}

		#onCheckInDisabled = () => {
			if (this.state.isDisabled)
			{
				return;
			}

			this.pendingCheckInEnabled = false;
			this.#unsubscribeFromEvents();
			this.#mapPageAwaitingInit = false;
			// Reset isMapReady: disabling unmounts the MapView, so the next enable remounts a fresh map.
			// isMapReady must go back to true only on that new map's PAGE_WITH_MAP_LOADED, so the render
			// waits for initMap instead of drawing on the stale, not-yet-initialised remounted map.
			this.setState({ isDisabled: true, isMapReady: false }, () => {
				this.#setRightButtons();
				// The map is gone, so nothing is left to feed: re-evaluating the gate on the new state ends
				// the geoposition session instead of leaving it running under the disabled view.
				this.#updateCurrentLocationTracking();
			});
		};

		// Bounded, single-entry wait for a position fix. Both properties are what the resume handler used
		// to buy with its own absence: the wait always ends, and a second entry cannot start a competing
		// #init while one is in flight. The latch is handed back by the attempt that owns it and by no
		// other, so an attempt given up on (see #retireGeoRequest) cannot free the one that replaced it.
		async #requestPositionWithDeadline(reason)
		{
			if (this.#geoRequestInFlight)
			{
				return NO_RESULT;
			}

			this.#geoRequestInFlight = true;
			const token = createCancellationToken();
			this.#geoRequestToken = token;
			const point = new PerfPoint('StaffTrack Geo Request', reason).start();

			try
			{
				point.startPoint('Permission Status');
				const status = await this.#readLocationPermission(token);
				point.endPoint('Permission Status', {
					granted: status ? Geo.isLocationPermissionGranted(status) : 'unread',
				});

				const mayRaiseDialog = this.#mayRaisePermissionDialog(status);
				const deadline = mayRaiseDialog
					? this.getGeoPermissionDeadline()
					: this.getGeoRequestDeadline();

				if (mayRaiseDialog && status)
				{
					this.#watchPermissionGrant(token);
				}

				// The attempt can be given up on while the status is being read: asking the OS then would
				// raise a receiver behind an app that is already gone, for an answer nobody would read.
				if (token.cancelled)
				{
					return NO_RESULT;
				}

				point.startPoint('Position Fix');
				const result = await withDeadline(this.geo.requestPosition(), deadline, token);
				point.endPoint('Position Fix', {
					deadline,
					status: result === NO_RESULT ? 'no result' : result.status,
				});

				return result;
			}
			catch (error)
			{
				console.error(error);

				return NO_RESULT;
			}
			finally
			{
				point.endPoint('Permission Status');
				point.endPoint('Position Fix');
				point.end();

				if (this.#geoRequestToken === token)
				{
					this.#stopWatchingPermissionGrant();
					this.#geoRequestInFlight = false;
					this.#geoRequestToken = null;
				}
			}
		}

		/**
		 * @param {{ cancelled: boolean, cancel: function }} token
		 */
		#watchPermissionGrant(token)
		{
			if (token.cancelled || this.#geoRequestToken !== token)
			{
				return;
			}

			this.#stopWatchingPermissionGrant();

			this.#permissionWatchTimer = setTimeout(() => {
				this.#permissionWatchTimer = null;
				void this.#retryOnPermissionGranted(token);
			}, this.getPermissionPollInterval());
		}

		/**
		 * @param {{ cancelled: boolean, cancel: function }} token
		 */
		async #retryOnPermissionGranted(token)
		{
			if (token.cancelled || this.#geoRequestToken !== token || !this.#isMounted || !this.#isForeground)
			{
				return;
			}

			const status = await this.#readLocationPermission(createCancellationToken());

			if (token.cancelled || this.#geoRequestToken !== token)
			{
				return;
			}

			if (!Geo.isLocationPermissionGranted(status))
			{
				this.#watchPermissionGrant(token);

				return;
			}

			this.#onLocationPermissionGranted();
		}

		#stopWatchingPermissionGrant()
		{
			if (this.#permissionWatchTimer)
			{
				clearTimeout(this.#permissionWatchTimer);
				this.#permissionWatchTimer = null;
			}
		}

		/**
		 * Whether the request that follows may put a system dialog in front of the user, which is the
		 * only reason to measure a wait in minutes instead of seconds. A status the OS answered decides
		 * it outright: granted, no dialog of any kind can come up.
		 *
		 * A build too old to read the status answers none - never, not rarely - so the long bound there
		 * is not a cautious choice but the absence of one, and it is exactly these builds that the
		 * insurance against a native layer gone silent was written for. What the screen has already
		 * been answered decides for them instead: a fix that came back means the permission was granted
		 * and the dialog is behind us. Until such an answer the dialog stands, so the first request
		 * after a mount keeps the long bound and every resume after it gets the short one.
		 * @param {?object} status - null when the status could not be read
		 * @returns {boolean}
		 */
		#mayRaisePermissionDialog(status)
		{
			if (status)
			{
				return !Geo.isLocationPermissionGranted(status);
			}

			return this.geoStatus !== GeoStatus.SUCCESS;
		}

		/**
		 * The location permission as the OS holds it, which is what decides how long the request that
		 * follows may take: with it granted the request cannot raise a dialog of any kind, so the native
		 * layer is the only thing left to wait on. A status that is denied or that says the location
		 * services are off leaves a dialog possible.
		 *
		 * The read is a native call like any other and is bounded like one - nothing waits on a user here.
		 * It shares the attempt's token on purpose: a status the OS never returns is this attempt lapsing,
		 * so it retires the same way and the next one starts clean.
		 * @param {{ cancelled: boolean, cancel: function }} token
		 * @returns {Promise<?object>} null when the status could not be read
		 */
		async #readLocationPermission(token)
		{
			try
			{
				const status = await withDeadline(Geo.getLocationStatus(), this.getGeoRequestDeadline(), token);

				return status === NO_RESULT ? null : status;
			}
			catch (error)
			{
				console.error(error);

				return null;
			}
		}

		/**
		 * The bound the wait for a position fix is measured against. A single reading point, so the
		 * length of the wait is answered for in one place.
		 * @returns {number} milliseconds
		 */
		getGeoRequestDeadline()
		{
			return GEO_REQUEST_DEADLINE_MS;
		}

		/**
		 * The same, for the request that may put a dialog in front of the user first.
		 * @returns {number} milliseconds
		 */
		getGeoPermissionDeadline()
		{
			return GEO_PERMISSION_DEADLINE_MS;
		}

		/**
		 * @returns {number} milliseconds
		 */
		getPermissionPollInterval()
		{
			return GEO_PERMISSION_POLL_INTERVAL_MS;
		}

		// The attempt in flight, given up on. Backgrounding is what cancels the native request, so the
		// attempt it belongs to will never answer: it is marked cancelled - its late answer is then
		// dropped rather than acted upon - and the latch is handed back, so the way to the foreground
		// always starts a fresh attempt instead of being turned away by a wait nobody is waiting for.
		#retireGeoRequest()
		{
			this.#stopWatchingPermissionGrant();
			this.#geoRequestToken?.cancel();
			this.#geoRequestToken = null;
			this.#geoRequestInFlight = false;
		}

		async #requestGeo(reason)
		{
			if (!this.isBottomTabActive || !this.isTopTabActive)
			{
				return;
			}

			const result = await this.#requestPositionWithDeadline(reason);

			// The screen can be gone by the time the native layer answers. Nothing is read out of the
			// answer then: #init would arm the pull subscription and the slice observer that
			// componentWillUnmount has just taken away, and no unmount is left to take them away again.
			if (!this.#isMounted)
			{
				return;
			}

			// A failed attempt says nothing about the geo status, so nothing is written from it: a lapsed
			// wait must not be read as a denial and blank the map behind the geo-disabled view. The next
			// resume asks again.
			if (result === NO_RESULT)
			{
				return;
			}

			const { status, latitude, longitude } = result;

			// The answer carries a position, and it is used as one whether or not the permission status
			// changed with it. This is what puts the marker back onto the real position on the way in
			// from the background: the session was let go there, so the marker stands where it was left,
			// and the restarted session's first fix is a cold one - this answer is already here.
			this.#applyOneShotPosition(result);

			if (status !== this.geoStatus)
			{
				this.geoStatus = status;

				if (status === GeoStatus.SUCCESS)
				{
					this.geoPosition = { latitude, longitude };
					this.#initializeMapWhenPositionKnown();
					void this.#init();
				}
				else
				{
					this.#mapPageAwaitingInit = false;
					this.setState(
						{
							isDisabled: false,
							isGeoDisabled: true,
							// Same as the disable path: the geo-denied view unmounts the MapView, so the map
							// is no longer ready until a re-granted geo remounts it and it reports loaded.
							isMapReady: false,
						},
						() => {
							this.#setRightButtons();
							// Permission revoked mid-session leaves the subscription holding a session that
							// can no longer produce a fix; re-evaluating the gate releases it.
							this.#updateCurrentLocationTracking();
							this.#endMapReadyPoint();
						},
					);
				}
			}
			else if (status === GeoStatus.SUCCESS)
			{
				// Geo unchanged (typical app resume): the map stays mounted, but a resume after midnight
				// must re-sync the today view onto the new calendar day.
				this.#resyncTodayIfDayChanged();
			}
		}

		/**
		 * Feeds a one-shot answer into the realtime path, so it is subject to the same movement
		 * threshold and the same per-view rules as a session fix rather than drawing by rules of its
		 * own. Only while the screen holds the session: everywhere else the map does not stand on the
		 * live position at all, and a fix fed there would draw back what the tracking decision has just
		 * taken away - a closed workday, someone else's route, the app gone again by the time the
		 * native layer answered.
		 *
		 * And only while it still answers where the user is now: the session is raised before the
		 * request is made, so an answer served out of the native cache can be older than the fix already
		 * drawn (see shouldApplyOneShotFix).
		 * @param {{ status: string, latitude: number, longitude: number, timestamp?: number }} result
		 */
		#applyOneShotPosition({ status, latitude, longitude, timestamp })
		{
			if (status !== GeoStatus.SUCCESS || !this.#currentLocationSubscribed)
			{
				return;
			}

			const fix = { latitude, longitude, timestamp };
			const isDrawable = shouldApplyOneShotFix({
				fixTime: fixTimeOf(fix),
				shownFixTime: this.#currentLocationFixTime,
				now: Date.now(),
			});
			if (!isDrawable)
			{
				return;
			}

			this.#onCurrentLocationChange(fix);
		}

		async #init()
		{
			await this.loadMapData();

			this.dateFilter = new DateFilter({
				isWesternPortal: this.isWesternPortal,
				onSelect: () => this.#reloadMap(),
				onReset: () => this.#reloadMap(),
			});

			// Prefetch the route when the primary open lands straight on one employee, so its track is
			// already in flight by the time the map is ready and #loadAndRenderRoute can await it.
			const initialView = selectInitialView({
				employees: this.employees,
				selfId: Number(env.userId),
				hasSubordinates: this.hasSubordinates,
			});
			if (initialView.mode === VIEW_MODE.EMPLOYEE_ROUTE)
			{
				this.#initialRouteEmployeeId = initialView.employeeId;
				this.#initialRoutePromise = this.loadEmployeeRoute(initialView.employeeId);
			}
			else if (initialView.mode === VIEW_MODE.TEAM_ROUTES)
			{
				// Symmetric team prefetch: start every member's route in flight now so they are already
				// loading by the time the map is ready and #renderTeamRoutes can consume them once.
				this.#initialTeamRoutePromises = new Map(
					(Array.isArray(initialView.employeeIds) ? initialView.employeeIds : [])
						.map((id) => [id, this.loadEmployeeRoute(id)]),
				);
			}

			if (this.hasSubordinates)
			{
				this.search = new Search({
					layout: this.props.parentWidget,
					onShow: this.#onSearchShow,
					onHide: this.#onSearchHide,
					onSearch: this.#onSearchChange,
					onCancel: this.#onSearchReset,
				});
			}

			this.#refreshAutoCheckInTrackingIfVisible();

			subscribeToCheckInPullEvents();
			BX.removeCustomEvent('onPullEvent-stafftrack', this.handleCheckInPush);
			BX.addCustomEvent('onPullEvent-stafftrack', this.handleCheckInPush);
			// Own check-ins never arrive over pull on this device (auto sender / optimistic manual
			// write straight to the slice); observe the slice so they render live too. Others' adds
			// stay with #handleCheckInPush, so there is no double render. #init can run again (geo
			// returning to SUCCESS), so drop the previous observer before re-subscribing to avoid a
			// duplicate self-render.
			this.checkInListObserver?.unsubscribe();
			this.checkInListObserver = observeCheckInListChange(store, this.#onSelfCheckInSliceChange);

			const isMapReturningToScreen = this.state.isDisabled || this.state.isGeoDisabled;

			this.setState(
				{
					isDisabled: false,
					isGeoDisabled: false,
					isLoading: false,
				},
				() => {
					this.#setRightButtons();
					if (isMapReturningToScreen)
					{
						this.#startMapReadyPoint();
					}
					this.#showInitialView();
					this.#tryRunAhaMoments();
				},
			);
		}

		async #reloadMap()
		{
			const timestamp = this.dateFilter.isTodaySelected() ? 0 : this.dateFilter.getSelectedTimestamp();
			void Notify.showIndicatorLoading();
			try
			{
				await this.loadMapData(timestamp);
			}
			finally
			{
				Notify.hideCurrentIndicator();
			}

			this.#setRightButtons();
			this.#showInitialView();
			this.#tryRunAhaMoments();
		}

		// A session held "today" (the filter is calendar-based, so it still reports today after midnight)
		// keeps the previous day's map snapshot until something reloads it. On resume, reload live "today"
		// once the calendar day advanced past the last today-scoped load so the map re-syncs to the new day.
		#resyncTodayIfDayChanged()
		{
			if (!this.state.isMapReady || !this.dateFilter || !this.dateFilter.isTodaySelected())
			{
				return;
			}

			if (this.#todayMapDataLocalDate === null)
			{
				return;
			}

			const currentLocalDate = DateHelper.getLocalDateFromTimestamp(Math.floor(Date.now() / 1000));
			if (currentLocalDate !== this.#todayMapDataLocalDate)
			{
				void this.#reloadMap();
			}
		}

		#onSearchShow = () => {
			this.setState({ isSearchActive: true });
			this.mapRef?.updateSettings({ fitBoundsPadding: BoundsPaddingToFit.SEARCH });
		};

		#onSearchHide = () => {
			this.setState({ isSearchActive: false });
			this.mapRef?.updateSettings({ fitBoundsPadding: BoundsPaddingToFit.OVERVIEW });
		};

		#onSearchChange = () => {
			this.#setRightButtons();
			this.#showFilteredEmployees();
		};

		#onSearchReset = () => {
			// Query dropped below the min length while the panel is STILL open: reset the map to
			// the overview but keep isSearchActive (panel visibility) - do not call #onSearchHide,
			// which belongs to the panel-hide (onHide) path and would wrongly reveal the controls.
			this.#setRightButtons();
			this.mapRef?.updateSettings({ fitBoundsPadding: BoundsPaddingToFit.OVERVIEW });
			this.setState({ isSearchResultEmpty: false }, () => this.showEmployeeList());
		};

		#showFilteredEmployees(toFitBounds = true)
		{
			this.mapRef?.clearMarkers();
			this.mapRef?.clearLayers();
			this.mapRef?.disableClustering();

			const filteredEmployees = this.employees.filter((employee) => this.search.matchesEmployee(employee));
			if (!Type.isArrayFilled(filteredEmployees))
			{
				this.setState(
					{
						isSearchResultEmpty: true,
						viewMode: VIEW_MODE.EMPLOYEE_LIST,
						selectedEmployeeId: null,
						routeStatus: ROUTE_STATUS.IDLE,
					},
					() => {
						this.#updateCurrentLocationTracking();
						this.#tryRunAhaMoments();
					},
				);

				return;
			}

			this.mapRef?.addMarkers(filteredEmployees.map((employee) => this.#createEmployeeListMarker(employee)));
			this.mapRef?.enableClustering({ animated: true });
			if (toFitBounds)
			{
				this.#fitMapBounds(filteredEmployees.map((employee) => employee.lastCheckIn.coords));
			}

			this.setState(
				{
					isSearchResultEmpty: false,
					viewMode: VIEW_MODE.EMPLOYEE_LIST,
					selectedEmployeeId: null,
					routeStatus: ROUTE_STATUS.IDLE,
				},
				() => {
					this.#updateCurrentLocationTracking();
					this.#tryRunAhaMoments();
				},
			);
		}

		#onCheckInPush = (command, params) => {
			const push = selectMapPush(command, params, env.userId, this.#getViewedLocalDate());
			if (!push)
			{
				return;
			}

			this.#handleCheckInPush(push);
		};

		// The local day on screen, in the 'YYYY-MM-DD' scale the daily stats of the read path are keyed
		// by: a push delta states the day it counts and is matched against this one.
		#getViewedLocalDate()
		{
			return DateHelper.getLocalDateFromTimestamp(
				this.dateFilter ? this.dateFilter.getSelectedTimestamp() : Math.floor(Date.now() / 1000),
			);
		}

		// Both a manual check-in (CHECK_IN_ADD) and a batch of auto points (CHECK_IN_BATCH_ADD) reach
		// the map through here: selectMapPush() has already reduced them to one shape and dropped the
		// deltas counted for another local day.
		#handleCheckInPush(push)
		{
			if (!this.state.isMapReady || !this.#isViewingToday())
			{
				return;
			}

			const {
				userId,
				cnt,
				lastMarker,
				isTechnical,
				points,
				user,
			} = push;

			if (this.state.viewMode === VIEW_MODE.EMPLOYEE_ROUTE)
			{
				this.#handleRoutePush(userId, { isTechnical, points, lastMarker });

				return;
			}

			if (this.state.viewMode === VIEW_MODE.TEAM_ROUTES)
			{
				this.#handleTeamRoutePush(userId, { isTechnical, lastMarker, cnt, user });

				return;
			}

			if (isTechnical === true || !lastMarker)
			{
				return;
			}

			this.mapRenderer.applyMarkerFromPush({
				userId,
				marker: lastMarker,
				cnt,
				user,
			});
		}

		// Team map reaction to a check-in push. Recomputes the number of employees
		// with routes and either refreshes one member's layer, adds a newcomer's route, or falls back to
		// the clustered overview once a fourth employee gains a route. A push of an existing member (any
		// marker, incl. a technical track point) refreshes only that member; a newcomer joins only on a
		// significant check-in (full marker + count). While an employee is isolated the push is
		// ignored so it never re-adds the hidden team layers.
		#handleTeamRoutePush(userId, { isTechnical, lastMarker, cnt, user })
		{
			if (this.#isolatedEmployeeId !== null || !this.#teamRoutes)
			{
				return;
			}

			if (this.#teamRoutes.has(userId))
			{
				// Existing member: refresh only their own layer group (throttled). remove+add lands them
				// on top = freshest; nobody else is touched, so no other route blinks.
				this.#scheduleTeamRouteRefresh(userId);

				return;
			}

			if (isTechnical === true || !lastMarker)
			{
				return;
			}

			const transition = decideTeamRoutePush({
				pushedEmployeeId: userId,
				teamEmployeeIds: [...this.#teamRoutes.keys()],
			});

			if (transition === PUSH_TRANSITION.OVERVIEW)
			{
				this.#fallBackToOverview({ userId, marker: lastMarker, cnt, user });

				return;
			}

			void this.#addTeamRoute({ userId, marker: lastMarker, cnt, user });
		}

		// A fourth employee gained a route: the team map no longer applies. Materialise the newcomer
		// (same upsert the overview push uses) and rebuild the clustered overview; the team routes
		// vanish and the new employee shows as a list marker.
		#fallBackToOverview({ userId, marker, cnt, user })
		{
			upsertEmployeeInList(this.employees, { userId, marker, cnt, user });
			this.#teamRoutes = null;
			this.#teamFanout = null;
			this.#isolatedEmployeeId = null;
			this.#finishGroupMembers = null;
			this.#resetRouteRefreshThrottle();
			this.showEmployeeList();
		}

		// Adds a newcomer's route to a team that still fits within MAX_TEAM_ROUTES (the 2->3 case),
		// without redrawing the existing members (they must not blink). Colour and lane follow the next
		// free position, the same basis the initial render uses, so both stay stable across pushes.
		async #addTeamRoute({ userId, marker, cnt, user })
		{
			const renderToken = this.#renderGeneration.current();
			upsertEmployeeInList(this.employees, { userId, marker, cnt, user });
			const employee = this.getEmployeeById(userId);
			if (!employee)
			{
				return;
			}

			const routeData = await this.loadEmployeeRoute(userId);

			// The team may have changed while awaiting (another push, isolation, a mode switch); a failed
			// load leaves the newcomer out of the team rather than adding an empty lane. A newer render
			// (a date change reopens a team of the same shape) drops the lane too: it carries today's
			// track, which has no business on the day now drawn.
			if (
				!routeData
				|| this.#renderGeneration.isStale(renderToken)
				|| this.state.viewMode !== VIEW_MODE.TEAM_ROUTES
				|| this.#isolatedEmployeeId !== null
				|| !this.#teamRoutes
				|| this.#teamRoutes.has(userId)
			)
			{
				return;
			}

			if ((this.#teamRoutes.size + 1) > MAX_TEAM_ROUTES)
			{
				// A concurrent add already filled the team; fall back rather than overflow it.
				this.#fallBackToOverview({ userId, marker, cnt, user });

				return;
			}

			// Lane and colour follow the next free position; computed after the await so a concurrent add
			// cannot leave a stale lane that collides.
			const lane = this.#teamRoutes.size;
			const color = pickUnusedColor([...this.#teamRoutes.values()].map((entry) => entry.color));

			this.#redrawTeamRoute(employee, routeData, lane, color);
			this.#scheduleFreshnessTick();
			this.setState({});
		}

		// Clears the shared route-refresh throttle (pending timer, clock, queued ids) so a new
		// view/isolation state never inherits a flush scheduled for the previous one. Called on every
		// mode/isolation transition, which is what keeps the shared timer/clock fields safe to reuse.
		#resetRouteRefreshThrottle()
		{
			if (this.#routeRefreshTimer)
			{
				clearTimeout(this.#routeRefreshTimer);
				this.#routeRefreshTimer = null;
			}
			this.#routeRefreshLastAt = 0;
			this.#pendingTeamRefreshIds = null;
			this.#clearFreshnessTimer();
		}

		// Throttled single-member refresh scheduler. Reuses the route-refresh throttle budget
		// (ROUTE_REFRESH_THROTTLE_MS) and its timer/clock fields; #resetRouteRefreshThrottle clears them
		// on mode/isolation transitions, so the team and single-route modes can share them safely.
		// Accumulates every touched member id so a burst of pushes flushes once.
		#scheduleTeamRouteRefresh(employeeId)
		{
			(this.#pendingTeamRefreshIds ??= new Set()).add(employeeId);

			const now = Date.now();
			const elapsed = now - this.#routeRefreshLastAt;

			if (elapsed >= ROUTE_REFRESH_THROTTLE_MS)
			{
				this.#routeRefreshLastAt = now;
				void this.#flushTeamRouteRefresh();

				return;
			}

			if (this.#routeRefreshTimer)
			{
				return;
			}

			this.#routeRefreshTimer = setTimeout(() => {
				this.#routeRefreshTimer = null;
				this.#routeRefreshLastAt = Date.now();
				void this.#flushTeamRouteRefresh();
			}, ROUTE_REFRESH_THROTTLE_MS - elapsed);
		}

		// Reloads every pending member's route from the server and redraws each one in place. Guards the
		// mode/isolation both before and after the awaits, so a mode switch or isolation mid-flight does
		// not re-add hidden layers.
		async #flushTeamRouteRefresh()
		{
			const renderToken = this.#renderGeneration.current();
			const pending = this.#pendingTeamRefreshIds ? [...this.#pendingTeamRefreshIds] : [];
			this.#pendingTeamRefreshIds = null;

			if (
				this.state.viewMode !== VIEW_MODE.TEAM_ROUTES
				|| this.#isolatedEmployeeId !== null
				|| !this.#teamRoutes
				|| pending.length === 0
			)
			{
				return;
			}

			const point = new PerfPoint('StaffTrack Team Map Refresh', `${pending.length} members`).start();
			point.startPoint('Routes Load');
			// A member whose load failed is dropped from the batch: its cached trajectory stays as it was
			// and gets another chance on the next push, instead of being replaced by an empty day.
			const loaded = (await Promise.all(
				pending
					.filter((employeeId) => this.#teamRoutes?.has(employeeId) && this.getEmployeeById(employeeId))
					.map((employeeId) => this.loadEmployeeRoute(employeeId).then((routeData) => ({ employeeId, routeData }))),
			)).filter(({ routeData }) => routeData !== null);
			point.endPoint('Routes Load', { itemsCount: loaded.length });

			// A newer render started while the batch loaded (a date change reopens a team of the same
			// shape): these tracks belong to the day that was on screen when the flush began, so they are
			// dropped rather than written into the team now drawn.
			if (
				loaded.length === 0
				|| this.#renderGeneration.isStale(renderToken)
				|| this.state.viewMode !== VIEW_MODE.TEAM_ROUTES
				|| this.#isolatedEmployeeId !== null
				|| !this.#teamRoutes
			)
			{
				point.end();

				return;
			}

			// Refresh the cached tracks first so both the finish-group check and the single fan-out pass
			// below see the fresh geometry.
			loaded.forEach(({ employeeId, routeData }) => {
				const entry = this.#teamRoutes.get(employeeId);
				if (entry)
				{
					entry.data = routeData;
				}
			});

			// A refreshed member may have crossed the 30 m finish-group radius. The per-member redraw only
			// re-adds one member and cannot reconcile the shared FINISH_GROUP icon, so on a grouping change
			// fall back to a full redraw from cache, which recomputes the groups for the whole team. A push
			// arrives while the user is looking at the map, so this redraw keeps the current camera, exactly
			// as the per-member redraw it stands in for does.
			point.startPoint('Redraw');
			if (this.#finishGroupingChanged())
			{
				this.#renderTeamRoutesFromState({ toFitBounds: false });
				point.endPoint('Redraw', { source: 'full' });
				point.end();

				return;
			}

			// One fan-out pass for the whole team, not one per refreshed member: the detection is O(N^2),
			// so three members refreshing in one throttle window would otherwise run it three times.
			const shiftedByLane = this.#teamShiftedTracks();

			loaded.forEach(({ employeeId, routeData }) => {
				const entry = this.#teamRoutes.get(employeeId);
				const employee = this.getEmployeeById(employeeId);
				if (entry && employee)
				{
					this.#redrawTeamRoute(employee, routeData, entry.lane, entry.color, shiftedByLane.get(entry.lane) || null);
				}
			});
			point.endPoint('Redraw', { source: 'per-member' });
			point.end();

			this.#scheduleFreshnessTick();
			this.setState({});
		}

		// Rebuilds and re-adds one team member's layer/marker group in place: removes the member's
		// previous layers/markers, rebuilds the assets (palette colour, prefix, freshness, deck-of-cards
		// shift recomputed against the current team) and adds them last so the member sits on top. A
		// member folded into a FINISH_GROUP keeps their finish avatar hidden so the group icon stays.
		#redrawTeamRoute(employee, routeData, lane, color, precomputedShiftedTrack = undefined)
		{
			const nowSec = Math.floor(Date.now() / 1000);
			// A batch refresh passes the lane's shifted track from a single team-wide fan-out pass; a lone
			// redraw (a newcomer add) computes its own. undefined means "compute", null means "no shift".
			const shiftedTrack = precomputedShiftedTrack === undefined
				? this.#teamShiftedTrack(employee.id, lane, routeData.track)
				: precomputedShiftedTrack;

			const assets = buildRouteAssets(employee, routeData.markers, routeData.track, {
				isDayClosed: routeData.isDayClosed,
				liveActive: this.#isOwnLiveTeamLane(employee.id),
				routeConfig: this.routeConfig,
				prefix: `emp-${employee.id}-`,
				color,
				// A team in TEAM_ROUTES is always two or more, so freshness greying is on for an open day.
				stale: {
					enabled: routeData.isDayClosed !== true,
					nowSec,
					thresholdSec: POINT_STALE_THRESHOLD_SEC,
				},
				shiftedTrack,
				// Clean command view: lines + last-position marker only, no significant points or arrows.
				lastPositionOnly: true,
			});

			const previous = this.#teamRoutes.get(employee.id);
			const builtMarkers = this.#withoutGroupedFinish(employee.id, assets.checkInMarkers);
			const terminalMarker = findTerminalAvatar(builtMarkers);
			// The own lane redraws with its avatar already on the live position, so a push flush or the
			// freshness tick never snaps it back to the last server point.
			const markers = this.#isOwnLiveTeamLane(employee.id)
				? withLiveTerminalPosition(builtMarkers, this.#currentLocationPosition)
				: builtMarkers;

			this.#attachOwnLiveTeamLane(employee.id, assets, color, terminalMarker);

			// A delta of an existing member grows the line in place instead of remove+add, so the new leg
			// draws on smoothly. The engine grows from the stored geometry, so the layers must NOT be
			// removed first: only ids that vanished (a segment that merged away) are dropped, and the
			// new-position markers appear once the grow settles. A newcomer (no previous) draws fresh.
			const grow = previous && Type.isArrayFilled(previous.routeLayerIds);
			if (grow)
			{
				const staleLayerIds = previous.routeLayerIds.filter((id) => !assets.routeLayerIds.includes(id));
				if (staleLayerIds.length > 0)
				{
					this.mapRef?.removeLayers(staleLayerIds);
				}

				if (Type.isArrayFilled(assets.routeLayers))
				{
					this.mapRef?.addLayers(this.#growRouteLineLayers(assets.routeLayers));
				}

				this.#revealGrownRouteMarkers(
					previous.routeMarkerIds,
					markers,
					() => this.#isolatedEmployeeId === null
						&& this.state.viewMode === VIEW_MODE.TEAM_ROUTES
						&& this.#teamRoutes?.get(employee.id)?.routeMarkerIds === assets.routeMarkerIds,
				);
			}
			else
			{
				if (Type.isArrayFilled(assets.routeLayers))
				{
					this.mapRef?.addLayers(assets.routeLayers);
				}

				if (Type.isArrayFilled(markers))
				{
					this.mapRef?.addMarkers(markers);
				}
			}

			this.#teamRoutes.set(employee.id, {
				color,
				lane,
				routeLayerIds: assets.routeLayerIds,
				routeMarkerIds: assets.routeMarkerIds,
				// As built, i.e. on the server coordinate: this is what the own lane is restored to once
				// the live position goes away.
				terminalMarker,
				lastPointTime: this.#routeFreshness(routeData.track),
				data: routeData,
			});

			// The lane was just rebuilt from the server track, so its last segment lost the live tip; grow
			// it back at once instead of waiting for the next fix (up to a minute away).
			if (this.#isOwnLiveTeamLane(employee.id))
			{
				this.#updateLiveTail();
			}
		}

		// True while the command view is following the user's own live position, for the own lane only.
		// It is what turns the lane's live tail on and moves its terminal avatar; every other lane (and
		// every lane with no live fix) is drawn from the server data alone.
		#isOwnLiveTeamLane(employeeId)
		{
			return employeeId === Number(env.userId)
				&& this.state.viewMode === VIEW_MODE.TEAM_ROUTES
				&& this.#currentLocationPosition !== null;
		}

		// Hands the own lane's live-tail attachment (and its degenerate sole-point case) to the shared
		// live-tail machinery. The lane's line is a single coloured stroke, so the tail carries the lane's
		// own main-layer options and no white kant. Any other lane leaves the attachment alone: only one
		// lane - the user's own - can be live at a time. A lane folded into a shared FINISH_GROUP icon
		// draws no avatar of its own, so its line must not run off to the live position either.
		#attachOwnLiveTeamLane(employeeId, assets, color, terminalMarker)
		{
			if (!this.#isOwnLiveTeamLane(employeeId))
			{
				return;
			}

			this.#soleRoutePoint = assets.soleRoutePoint;
			this.#liveTail = buildTeamLaneLiveTail(assets, {
				terminalMarker,
				// A degenerate lane (the sole route point) draws no layer to copy the options off, so the
				// lane colour is applied to the shared style instead.
				laneMainStyle: { ...this.routeConfig.mainLayer, color },
			});
		}

		// Deck-of-cards fan-out over the whole team, substituting this employee's fresh track (and adding a
		// lane for a brand-new member), returning this employee's shifted polyline. The whole lane -> track
		// map is kept in the fan-out cache, so the redraw that follows reuses it instead of running the
		// detection again. Others are not re-added, so their drawn layers stay untouched.
		#teamShiftedTrack(employeeId, lane, track)
		{
			const entries = [];
			this.#teamRoutes.forEach((entry, id) => {
				entries.push({ lane: entry.lane, track: id === employeeId ? track : entry.data.track });
			});
			if (!this.#teamRoutes.has(employeeId))
			{
				entries.push({ lane, track });
			}

			return this.#fanoutByLane(entries).get(lane) || null;
		}

		// One deck-of-cards fan-out pass over the whole cached team, returning lane -> shifted polyline.
		// The batch refresh uses it so a burst of member pushes runs the O(N^2) detection once instead of
		// once per member. Empty for a team of one (no fan-out).
		#teamShiftedTracks()
		{
			if (!this.#teamRoutes || this.#teamRoutes.size < 2)
			{
				return new Map();
			}

			const entries = [];
			this.#teamRoutes.forEach((entry) => {
				entries.push({ lane: entry.lane, track: entry.data.track });
			});

			return this.#fanoutByLane(entries);
		}

		// lane -> shifted polyline for the given team geometry, computed once per geometry. A route reload
		// replaces the whole track array, so array identity per lane is what "the tracks changed" means
		// here; a member joining or leaving changes the entry count and misses the cache as well. The
		// freshness tick redraws the very same arrays, which is what this spares the O(N^2) detection.
		#fanoutByLane(entries)
		{
			const cached = this.#teamFanout;
			const isSameGeometry = cached
				&& cached.entries.length === entries.length
				&& cached.entries.every(
					(entry, index) => entry.lane === entries[index].lane && entry.track === entries[index].track,
				);

			if (isSameGeometry)
			{
				return cached.shiftedByLane;
			}

			const shiftedByLane = computeFanout(entries);
			this.#teamFanout = { entries, shiftedByLane };

			return shiftedByLane;
		}

		// True when the finish grouping recomputed from the cached team differs from the one drawn on the
		// map (#finishGroupMembers). A member that moved across the group radius flips it, and the
		// per-member redraw cannot reconcile the shared FINISH_GROUP icon, so the caller then does a full
		// redraw from cache (which recomputes the groups for the whole team). Same criterion as the render:
		// same radius, same includeClosedDays - otherwise the check and the drawn scene drift apart.
		#finishGroupingChanged()
		{
			const finishEntries = [];
			this.#teamRoutes.forEach((entry, employeeId) => {
				const coords = this.#finishAvatarCoords(entry.data);
				if (coords)
				{
					finishEntries.push({ id: employeeId, coords, isDayClosed: entry.data.isDayClosed });
				}
			});

			const nextGroupIds = groupFinishes(finishEntries, FINISH_GROUP_RADIUS_METERS, { includeClosedDays: true })
				.filter((group) => group.grouped)
				.map((group) => getFinishGroupMarkerId(group.memberIds));
			const prevGroupIds = this.#finishGroupMembers ? [...this.#finishGroupMembers.keys()] : [];

			if (nextGroupIds.length !== prevGroupIds.length)
			{
				return true;
			}

			const prevSet = new Set(prevGroupIds);

			return nextGroupIds.some((id) => !prevSet.has(id));
		}

		// The finish avatar coordinate, computed exactly as the render does (the END route point, which
		// always stands on the last track point), so the grouping check matches what is drawn. A closed day
		// counts too: in this view its terminal marker is the same avatar and groups by the same rule.
		#finishAvatarCoords(routeData)
		{
			if (!routeData)
			{
				return null;
			}

			const end = buildRoutePoints(routeData.markers, routeData.track, { isDayClosed: routeData.isDayClosed === true })
				.find((point) => point.kind === RoutePointKind.END);
			if (end && Number.isFinite(end.lat) && Number.isFinite(end.lng))
			{
				return [end.lat, end.lng];
			}

			return null;
		}

		// Freshness is computed from a Date.now() snapshot at draw time, so without a push the team map
		// would not grey once a point ages past the one-hour threshold. This schedules a single redraw at
		// the nearest such crossing (open-day team of two or more) and chains to the next one. Cleared on
		// any mode/isolation/unmount transition through #resetRouteRefreshThrottle. The tick only ages the
		// existing scene, so its redraw keeps the current camera and reuses the cached fan-out.
		#scheduleFreshnessTick()
		{
			this.#clearFreshnessTimer();

			if (!this.#teamRoutes || this.#teamRoutes.size < 2 || this.#isolatedEmployeeId !== null)
			{
				return;
			}

			const nowSec = Math.floor(Date.now() / 1000);
			let nextCrossingSec = Infinity;
			this.#teamRoutes.forEach((entry) => {
				if (entry.data?.isDayClosed === true)
				{
					return;
				}
				const points = [...(entry.data?.track || []), ...(entry.data?.markers || [])];
				points.forEach((point) => {
					const time = point?.time;
					if (Number.isFinite(time))
					{
						const staleAtSec = time + POINT_STALE_THRESHOLD_SEC;
						if (staleAtSec > nowSec && staleAtSec < nextCrossingSec)
						{
							nextCrossingSec = staleAtSec;
						}
					}
				});
			});

			if (!Number.isFinite(nextCrossingSec))
			{
				return;
			}

			// +1s so the point is strictly past the threshold (isStalePoint uses a strict >).
			const delayMs = ((nextCrossingSec - nowSec) * 1000) + 1000;
			this.#freshnessTimer = setTimeout(() => {
				this.#freshnessTimer = null;
				if (
					this.state.viewMode === VIEW_MODE.TEAM_ROUTES
					&& this.#isolatedEmployeeId === null
					&& this.#isViewingToday()
				)
				{
					const point = new PerfPoint(
						'StaffTrack Team Map Freshness Tick',
						`${this.#teamRoutes?.size ?? 0} routes`,
					).start();
					this.#renderTeamRoutesFromState({ toFitBounds: false });
					point.end();
				}
			}, delayMs);
		}

		#clearFreshnessTimer()
		{
			if (this.#freshnessTimer)
			{
				clearTimeout(this.#freshnessTimer);
				this.#freshnessTimer = null;
			}
		}

		// Drops the employee's finish avatar (EMPLOYEE_AVATAR) from a redraw when they are currently
		// folded into a FINISH_GROUP icon, so the group marker stays authoritative instead of a duplicate
		// avatar reappearing on top of it.
		#withoutGroupedFinish(employeeId, markers)
		{
			const isGrouped = this.#finishGroupMembers
				&& [...this.#finishGroupMembers.values()].some(({ memberIds }) => memberIds.includes(employeeId));
			if (!isGrouped)
			{
				return markers;
			}

			return markers.filter((marker) => marker.config?.markerIcon?.type !== MarkerType.EMPLOYEE_AVATAR);
		}

		#handleRoutePush(userId, { isTechnical, points, lastMarker })
		{
			if (userId !== this.state.selectedEmployeeId)
			{
				return;
			}

			if (isTechnical === true)
			{
				// A batch brings the whole accumulated track, so the tail grows by every point at once
				// and the line is redrawn a single time.
				this.appendRouteTrackPoints(points.map((point) => [point.lat, point.lon]));

				return;
			}

			if (lastMarker)
			{
				this.#scheduleRouteRefresh();
			}
		}

		// Own check-ins reach the slice without a pull event (auto sender / optimistic manual), so
		// only this observer renders them; others' adds are ignored here and stay with the pull
		// handler, which keeps the render single-sourced.
		#onSelfCheckInSliceChange = ({ addedCheckIns, state }) => {
			if (!this.state.isMapReady || !this.#isViewingToday())
			{
				return;
			}

			const selfId = Number(env.userId);
			const selfAdded = selectSelfAddedCheckIns(addedCheckIns, selfId);
			if (selfAdded.length === 0)
			{
				return;
			}

			if (this.state.viewMode === VIEW_MODE.EMPLOYEE_ROUTE && this.state.selectedEmployeeId === selfId)
			{
				// Own route is on screen: reload it from the server (the check-in is already saved).
				this.#scheduleRouteRefresh();

				return;
			}

			if (this.state.viewMode === VIEW_MODE.TEAM_ROUTES)
			{
				// Own check-ins reach the slice, not the pull path #handleTeamRoutePush watches. While
				// isolated they are ignored (the team is hidden). An existing member refreshes their own
				// layer; if self is not yet on the team (the manager starts their day amid subordinate
				// routes), materialise self and run the same ADD / 3->4 OVERVIEW transition a peer newcomer
				// would, otherwise self's own route never joins the team map until a reload.
				if (this.#isolatedEmployeeId !== null || !this.#teamRoutes)
				{
					return;
				}

				if (this.#teamRoutes.has(selfId))
				{
					this.#scheduleTeamRouteRefresh(selfId);
				}
				else
				{
					void this.#addSelfToTeam(selfId, state);
				}

				return;
			}

			if (this.state.viewMode === VIEW_MODE.EMPLOYEE_LIST && !this.search?.isActive())
			{
				this.#renderSelfListMarker(selfAdded, selfId, state);
			}
		};

		// Joins the manager's own freshly-started route to the team map. Own adds arrive via the slice, not
		// the pull path, so this mirrors #handleTeamRoutePush for a peer newcomer: load self's saved route
		// and either add a lane (still within MAX_TEAM_ROUTES) or fall back to the clustered overview on the
		// 3->4 transition. A day of nothing but technical move points has no significant markers and still
		// belongs on the team map as a bare line, so only an empty route (neither markers nor track), a
		// mid-flight view/isolation change or a newer render (a date change) aborts the join.
		async #addSelfToTeam(selfId, state)
		{
			const renderToken = this.#renderGeneration.current();
			if (!this.#teamRoutes || this.#teamRoutes.has(selfId))
			{
				return;
			}

			// Load before materialising self: #ensureSelfEmployee mutates this.employees, so creating it up
			// front would leave a placeholder self in the list if an await/guard below aborts the join.
			const routeData = await this.loadEmployeeRoute(selfId);

			if (
				this.#renderGeneration.isStale(renderToken)
				|| this.state.viewMode !== VIEW_MODE.TEAM_ROUTES
				|| this.#isolatedEmployeeId !== null
				|| !this.#teamRoutes
				|| this.#teamRoutes.has(selfId)
				|| !routeData
				|| (!Type.isArrayFilled(routeData.markers) && !Type.isArrayFilled(routeData.track))
			)
			{
				return;
			}

			const employee = this.#ensureSelfEmployee(selfId, state);

			// Reflect self's latest position on the list employee so a fall-back overview marker lands at the
			// real coordinate instead of the [0, 0] placeholder from #ensureSelfEmployee. A day without
			// significant markers takes it off the track tail.
			const position = lastRoutePosition(routeData);
			if (position)
			{
				employee.lastCheckIn = {
					coords: position.coords,
					address: position.address,
					time: DateHelper.formatTime(position.date),
					type: employee.lastCheckIn?.type || MarkerType.CHECK_IN,
					dateCreateTs: position.date.getTime() || 0,
				};
			}

			const transition = decideTeamRoutePush({
				pushedEmployeeId: selfId,
				teamEmployeeIds: [...this.#teamRoutes.keys()],
			});

			if (transition === PUSH_TRANSITION.OVERVIEW)
			{
				// Three subordinate routes + self = four: the team map no longer applies, fall back to list.
				this.#teamRoutes = null;
				this.#teamFanout = null;
				this.#isolatedEmployeeId = null;
				this.#finishGroupMembers = null;
				this.#resetRouteRefreshThrottle();
				this.showEmployeeList();

				return;
			}

			const lane = this.#teamRoutes.size;
			const color = pickUnusedColor([...this.#teamRoutes.values()].map((entry) => entry.color));
			this.#redrawTeamRoute(employee, routeData, lane, color);
			this.#scheduleFreshnessTick();
			// The own lane has just joined the team, which is what the command view gates live tracking on.
			this.#updateCurrentLocationTracking();
			this.setState({});
		}

		#renderSelfListMarker(selfAdded, selfId, state)
		{
			// A batch with nothing usable leaves the list alone rather than materialising a self placeholder.
			if (!pickLatestSelfCheckIn(selfAdded))
			{
				return;
			}

			const selfEmployee = this.#ensureSelfEmployee(selfId, state);
			// The monotonic guard lives with the model (nextSelfCheckIn): an out-of-order add never pulls
			// lastCheckIn back. The marker itself is redrawn either way - while the live position is tracked
			// it stands there regardless of the check-in that just arrived, and the check-in only refreshes
			// the card and the check-in type of the icon.
			const next = nextSelfCheckIn(selfEmployee, selfAdded);
			if (next)
			{
				selfEmployee.checkInId = next.checkInId;
				selfEmployee.lastCheckIn = next.lastCheckIn;
			}

			this.mapRef?.addMarkers([this.#createEmployeeListMarker(selfEmployee)]);
			this.setState({});
		}

		#ensureSelfEmployee(selfId, state)
		{
			const existing = this.getEmployeeById(selfId);
			if (existing)
			{
				return existing;
			}

			const user = usersSelector.selectById(state, selfId) || {};
			const employee = {
				id: selfId,
				checkInId: null,
				name: user.fullName || '',
				firstName: user.name || '',
				lastName: user.lastName || '',
				secondName: user.secondName || '',
				position: user.workPosition || '',
				avatar: user.avatarSize100 ? withCurrentDomain(user.avatarSize100) : '',
				lastCheckIn: { coords: [0, 0], address: '', time: '', type: MarkerType.CHECK_IN, dateCreateTs: 0 },
				checkIns: [],
				checkInsCount: 0,
				manualCheckInsCount: 0,
			};
			this.employees.push(employee);

			return employee;
		}

		#onManualCheckInAdded = ({ latitude, longitude } = {}) => {
			if (!this.#canPanMapToPoint(latitude, longitude))
			{
				return;
			}

			if (!this.#isViewingToday())
			{
				return;
			}

			if (this.#isSearchResultsViewActive())
			{
				return;
			}

			if (this.#isViewingOtherEmployeeRoute())
			{
				this.showEmployeeList(false);
			}

			// In the team overview do not recentre on the single new point: fitBounds on one coordinate
			// would collapse the whole-team frame. The added marker still appears via the push redraw.
			if (this.state.viewMode === VIEW_MODE.TEAM_ROUTES)
			{
				return;
			}

			this.#fitMapBounds([[latitude, longitude]], { animate: true });
		};

		#isViewingOtherEmployeeRoute()
		{
			return this.state.viewMode === VIEW_MODE.EMPLOYEE_ROUTE
				&& this.state.selectedEmployeeId !== Number(env.userId);
		}

		#canPanMapToPoint(latitude, longitude)
		{
			return this.state.isMapReady && Boolean(latitude) && Boolean(longitude);
		}

		#isViewingToday()
		{
			return !this.dateFilter || this.dateFilter.isTodaySelected();
		}

		#isSearchResultsViewActive()
		{
			return this.state.viewMode === VIEW_MODE.EMPLOYEE_LIST && Boolean(this.search?.isActive());
		}

		appendRouteTrackPoints(coordsList)
		{
			if (!Type.isArrayFilled(coordsList))
			{
				return;
			}

			this.routeTrackPoints.push(...coordsList);
			this.#renderRouteLine(this.routeTrackPoints);
		}

		#renderRouteLine(points)
		{
			this.mapRef?.removeLayers(['route-background', 'route-main']);

			if (!Type.isArrayFilled(points))
			{
				return;
			}

			this.mapRef?.addLayers([
				{
					id: 'route-background',
					config: {
						type: 'polyline',
						points,
						options: this.routeConfig.backgroundLayer,
					},
				},
				{
					id: 'route-main',
					config: {
						type: 'polyline',
						points,
						options: this.routeConfig.mainLayer,
					},
				},
			]);
		}

		#scheduleRouteRefresh()
		{
			const now = Date.now();
			const elapsed = now - this.#routeRefreshLastAt;

			if (elapsed >= ROUTE_REFRESH_THROTTLE_MS)
			{
				this.#routeRefreshLastAt = now;
				void this.#refreshOpenRoute();

				return;
			}

			if (this.#routeRefreshTimer)
			{
				return;
			}

			this.#routeRefreshTimer = setTimeout(() => {
				this.#routeRefreshTimer = null;
				this.#routeRefreshLastAt = Date.now();
				void this.#refreshOpenRoute();
			}, ROUTE_REFRESH_THROTTLE_MS - elapsed);
		}

		async #refreshOpenRoute()
		{
			const renderToken = this.#renderGeneration.current();
			if (this.state.viewMode !== VIEW_MODE.EMPLOYEE_ROUTE || !this.state.selectedEmployeeId)
			{
				return;
			}

			const employee = this.getEmployeeById(this.state.selectedEmployeeId);
			if (!employee)
			{
				return;
			}

			const point = new PerfPoint('StaffTrack Route Refresh', `employee ${employee.id}`).start();
			point.startPoint('Route Load');
			const routeData = await this.loadEmployeeRoute(employee.id);
			point.endPoint('Route Load', { itemsCount: routeData ? routeData.track.length : 0 });

			// A failed refresh leaves the drawn trajectory and the cached team snapshot as they are: the
			// toast already told the user, and the next push or reopen retries. A newer render started
			// meanwhile (a date change reopens the same employee's route on another day) drops the frame
			// too: it holds today's track, which would otherwise be drawn onto - and cached for - that day.
			if (
				!routeData
				|| this.#renderGeneration.isStale(renderToken)
				|| this.state.viewMode !== VIEW_MODE.EMPLOYEE_ROUTE
				|| this.state.selectedEmployeeId !== employee.id
			)
			{
				point.end();

				return;
			}

			// A trajectory opened from the team map keeps its team entry cached; hand the refresh back to it
			// (as the team's own batch refresh does), otherwise the return to the command view replays the
			// snapshot taken at open time (MICRO-04). Only the cached data changes - the lane, the colour and
			// the drawn ids stay as the hidden team left them, and #drawTeamRoutes rebuilds them on the return.
			const teamEntry = this.#isolatedEmployeeId === employee.id
				? this.#teamRoutes?.get(employee.id)
				: null;
			if (teamEntry)
			{
				teamEntry.data = routeData;
			}

			// A live refresh grows the line onto the delta instead of redrawing it from scratch.
			point.startPoint('Redraw');
			this.#drawRoute(employee, routeData, { toFitBounds: false, animated: true });
			point.endPoint('Redraw');
			point.end();
			this.setState({});
		}

		#renderSelfRoute(employee, markers, track, { isDayClosed = false, animated = false } = {})
		{
			this.mapRef?.disableClustering();

			const liveActive = employee.id === Number(env.userId) && this.#isOwnLiveRouteActive();
			const assets = buildRouteAssets(employee, markers, track, {
				isDayClosed,
				liveActive,
				routeConfig: this.routeConfig,
			});

			this.#liveTail = assets.liveTailAnchor;
			this.#soleRoutePoint = assets.soleRoutePoint;
			this.#terminalEventId = assets.terminalEventId;
			this.eventCoordsById = assets.eventCoordsById;
			this.eventMarkerById = assets.eventMarkerById;
			this.activeEventMarkerId = null;

			// A live refresh of the open route grows the existing line in place instead of clearing and
			// re-adding it (the engine grows from the stored geometry, so the line must not be removed
			// first). Fresh opens / isolation / live-location toggles keep the clean redraw.
			const grow = animated
				&& Type.isArrayFilled(this.#selfRouteLayerIds)
				&& Type.isArrayFilled(assets.routeLayers);

			if (grow)
			{
				// Drop the raw technical live-track line as the clean path's clearLayers did; the fresh
				// server track (grown asset line) supersedes it.
				this.mapRef?.removeLayers(['route-background', 'route-main']);

				const staleLayerIds = this.#selfRouteLayerIds.filter((id) => !assets.routeLayerIds.includes(id));
				if (staleLayerIds.length > 0)
				{
					this.mapRef?.removeLayers(staleLayerIds);
				}

				this.mapRef?.addLayers(this.#growRouteLineLayers(assets.routeLayers));

				this.#revealGrownRouteMarkers(
					this.#selfRouteMarkerIds,
					assets.checkInMarkers,
					() => this.state.viewMode === VIEW_MODE.EMPLOYEE_ROUTE
						&& this.#selfRouteMarkerIds === assets.routeMarkerIds,
				);
			}
			else
			{
				this.mapRef?.clearLayers();
				this.mapRef?.clearMarkers();
				this.#liveTailDrawn = false;

				if (Type.isArrayFilled(assets.routeLayers))
				{
					this.mapRef?.addLayers(assets.routeLayers);
				}
				this.mapRef?.addMarkers(assets.checkInMarkers);
			}

			this.#selfRouteLayerIds = assets.routeLayerIds;
			this.#selfRouteMarkerIds = assets.routeMarkerIds;

			this.#updateCurrentLocationTracking();
			this.#updateLiveTail();
		}

		// Re-tags the route's polyline layers with the animated grow flag so the engine grows each in
		// place (an existing id -> animated setLayerPath; a brand-new segment id -> instant create).
		// Arrows and any non-polyline layers pass through unchanged. options is cloned, never mutated,
		// so the shared routeConfig style objects (referenced by several layers) stay intact.
		#growRouteLineLayers(layers)
		{
			return layers.map((layer) => {
				if (layer.config?.type !== 'polyline')
				{
					return layer;
				}

				return {
					...layer,
					config: {
						...layer.config,
						options: {
							...layer.config.options,
							animated: true,
							duration: ROUTE_GROW_ANIMATION_MS,
						},
					},
				};
			});
		}

		// Reveals the new-position markers in sync with the end of the line grow, so a marker never
		// floats ahead of the still-growing line. The whole set is swapped (remove previous + add next)
		// to keep the marker layout single-sourced in buildRouteAssets. isStillValid guards against the
		// view changing (or a newer redraw superseding) during the grow window.
		#revealGrownRouteMarkers(previousMarkerIds, nextMarkers, isStillValid)
		{
			setTimeout(() => {
				if (!isStillValid())
				{
					return;
				}

				if (Type.isArrayFilled(previousMarkerIds))
				{
					this.mapRef?.removeMarkers(previousMarkerIds);
				}

				if (Type.isArrayFilled(nextMarkers))
				{
					this.mapRef?.addMarkers(nextMarkers);
				}
			}, ROUTE_GROW_ANIMATION_MS);
		}

		// Freshness of a route = its most recent track point time. Used to order the team routes so
		// the freshest one is drawn last and therefore lands on top at crossings (z-order without a
		// moveLayer engine command).
		#routeFreshness(track)
		{
			return (Array.isArray(track) ? track : []).reduce(
				(latest, point) => (Number.isFinite(point.time) && point.time > latest ? point.time : latest),
				0,
			);
		}

		// Renders 1..MAX_TEAM_ROUTES employee routes at once: each route gets a palette colour and a
		// lane by its position, its layers are namespaced by an `emp-{id}-` prefix, and the routes are
		// added freshest-last so the most recent one sits on top. For a team of two or more, shared
		// near-parallel stretches are fanned out (deck-of-cards lane offset) and stale parts grey out;
		// a lone route stays a solid single colour with exact geometry.
		async #renderTeamRoutes(employeeIds)
		{
			const renderToken = this.#renderGeneration.next();

			const employees = (Array.isArray(employeeIds) ? employeeIds : [])
				.map((id) => this.getEmployeeById(id))
				.filter(Boolean);

			const point = new PerfPoint('StaffTrack Team Map Open', `${employees.length} routes`).start();

			// Consume the routes prefetched by #init (once); fall back to a fresh load for any member not
			// prefetched (e.g. the team changed between #init and the map becoming ready).
			const prefetched = this.#initialTeamRoutePromises;
			this.#initialTeamRoutePromises = null;
			point.startPoint('Routes Load');
			const routes = (await Promise.all(
				employees.map((employee) => (prefetched && prefetched.get(employee.id)) || this.loadEmployeeRoute(employee.id)),
			)).map((routeData) => routeData ?? emptyRouteData());
			point.endPoint('Routes Load', { itemsCount: routes.length });

			// Drop this frame if a newer render started while the routes loaded (e.g. a second date change),
			// so an out-of-order resolve cannot overwrite the latest day. The viewMode guard still stands.
			if (this.#renderGeneration.isStale(renderToken) || this.state.viewMode !== VIEW_MODE.TEAM_ROUTES)
			{
				point.end();

				return;
			}

			point.startPoint('Draw');
			this.#drawTeamRoutes(employees, routes);
			point.endPoint('Draw');
			point.end();
		}

		// Redraws the whole team from the state cached in #teamRoutes, without a getEmployeeRoute reload.
		// Used to restore the team after an isolation is closed: colour and lane are a pure function
		// of position, so replaying the employees in lane order reproduces the exact same team view.
		// toFitBounds is passed through to #drawTeamRoutes: only a redraw the user did not ask for
		// (the freshness tick, a push flush) leaves the camera alone.
		#renderTeamRoutesFromState({ toFitBounds = true } = {})
		{
			if (!this.#teamRoutes || this.#teamRoutes.size === 0)
			{
				return;
			}

			const ordered = [...this.#teamRoutes.entries()].sort((a, b) => a[1].lane - b[1].lane);
			const employees = [];
			const routes = [];
			ordered.forEach(([employeeId, entry]) => {
				const employee = this.getEmployeeById(employeeId);
				if (employee)
				{
					employees.push(employee);
					routes.push(entry.data);
				}
			});

			this.#drawTeamRoutes(employees, routes, { toFitBounds });
		}

		// Draws a resolved team (employees + their already-loaded route data) onto the map: palette
		// colour and lane by position, `emp-{id}-` layer prefix, freshest-last z-order, deck-of-cards
		// fan-out and freshness greying for a team of two or more, and one FINISH_GROUP icon per cluster
		// of open-day finishes. Rebuilds the #teamRoutes state used for isolation, z-order and pushes.
		// toFitBounds frames the drawn team; a redraw of geometry the user is already looking at (the
		// freshness tick, a push flush) passes false so the camera stays where the user left it.
		#drawTeamRoutes(employees, routes, { toFitBounds = true } = {})
		{
			// Drawing the full team clears any single-employee isolation currently on screen and the
			// route-refresh throttle carried over from the previous view.
			this.#isolatedEmployeeId = null;
			this.#resetRouteRefreshThrottle();

			this.mapRef?.disableClustering();
			this.mapRef?.clearLayers();
			this.mapRef?.clearMarkers();

			// The whole scene is rebuilt: any live attachment of the previous one (a route left behind, or a
			// team the user is no longer part of) is gone from the map. #attachOwnLiveTeamLane re-arms it
			// below for the own lane, if there is one.
			this.#liveTail = null;
			this.#liveTailDrawn = false;
			this.#soleRoutePoint = null;

			// Freshness greying is a team-of-two-or-more affordance: it disambiguates who moved
			// recently. A lone route (or an isolated one) stays fully coloured, and a closed day is
			// a finished route with nothing to age, so its own greying is off per route.
			const teamStaleEnabled = employees.length >= 2;
			const nowSec = Math.floor(Date.now() / 1000);

			// Fan-out (deck-of-cards shift) reads the whole team's tracks at once and returns a
			// shifted polyline per lane. It only kicks in for a team of two or more, so a lone route (and
			// an isolated one) keeps exact geometry. Lane is the employee's position, the same basis as
			// the palette colour, which keeps the shift stable across pushes.
			const shiftedTracks = employees.length >= 2
				? this.#fanoutByLane(employees.map((employee, lane) => ({ lane, track: routes[lane].track })))
				: new Map();

			const usedColors = [];
			const rendered = employees.map((employee, lane) => {
				const routeData = routes[lane];
				const color = pickUnusedColor(usedColors);
				usedColors.push(color);

				const assets = buildRouteAssets(employee, routeData.markers, routeData.track, {
					isDayClosed: routeData.isDayClosed,
					liveActive: this.#isOwnLiveTeamLane(employee.id),
					routeConfig: this.routeConfig,
					prefix: `emp-${employee.id}-`,
					color,
					stale: {
						enabled: teamStaleEnabled && routeData.isDayClosed !== true,
						nowSec,
						thresholdSec: POINT_STALE_THRESHOLD_SEC,
					},
					shiftedTrack: shiftedTracks.get(lane) || null,
					// Clean command view: lines + last-position marker only, no significant points or arrows.
					lastPositionOnly: true,
				});

				return {
					employee,
					lane,
					color,
					assets,
					routeData,
					lastPointTime: this.#routeFreshness(routeData.track),
				};
			});

			rendered.sort((a, b) => a.lastPointTime - b.lastPointTime);

			// Group the finish avatars that land within FINISH_GROUP_RADIUS_METERS of each other into one
			// FINISH_GROUP icon. The finish avatar rides as an EMPLOYEE_AVATAR marker, which in this view
			// is every employee's terminal marker (drawn on a closed day too), so the grouping ignores
			// the day status - includeClosedDays - and the distance is its only criterion. Grouped members'
			// individual finish markers are dropped in favour of the single grouped marker; every route line
			// stays visible.
			const finishMarkerIdByEmployee = new Map();
			const finishEntries = [];
			rendered.forEach((entry) => {
				const finishMarker = entry.assets.checkInMarkers.find(
					(marker) => marker.config?.markerIcon?.type === MarkerType.EMPLOYEE_AVATAR,
				);
				if (!finishMarker)
				{
					return;
				}

				finishMarkerIdByEmployee.set(entry.employee.id, finishMarker.id);
				finishEntries.push({
					id: entry.employee.id,
					coords: finishMarker.config.coords,
					avatarUrl: finishMarker.config.markerIcon.data.avatarUrl,
					name: finishMarker.config.markerIcon.data.name,
					isDayClosed: entry.routeData.isDayClosed,
				});
			});

			const groupedFinishMarkerIds = new Set();
			const finishGroupMarkers = [];
			this.#finishGroupMembers = new Map();
			groupFinishes(finishEntries, FINISH_GROUP_RADIUS_METERS, { includeClosedDays: true }).forEach((group) => {
				if (!group.grouped)
				{
					return;
				}

				group.memberIds.forEach((employeeId) => {
					const markerId = finishMarkerIdByEmployee.get(employeeId);
					if (markerId)
					{
						groupedFinishMarkerIds.add(markerId);
					}
				});

				const groupMarkerId = getFinishGroupMarkerId(group.memberIds);
				// The icon's own coordinate is kept with its members: it is the centroid of their track
				// ends, which a tap has to frame - their last check-ins can be somewhere else entirely.
				this.#finishGroupMembers.set(groupMarkerId, { memberIds: group.memberIds, coords: group.coords });
				finishGroupMarkers.push({
					id: groupMarkerId,
					config: {
						coords: group.coords,
						markerIcon: { type: MarkerType.FINISH_GROUP, data: { members: group.members } },
						zIndex: FINISH_GROUP_Z_INDEX,
					},
				});
			});

			this.#teamRoutes = new Map();
			const drawnLayers = [];
			const drawnMarkers = [];

			rendered.forEach((entry) => {
				if (Type.isArrayFilled(entry.assets.routeLayers))
				{
					this.mapRef?.addLayers(entry.assets.routeLayers);
					drawnLayers.push(...entry.assets.routeLayers);
				}

				const builtMarkers = groupedFinishMarkerIds.size > 0
					? entry.assets.checkInMarkers.filter((marker) => !groupedFinishMarkerIds.has(marker.id))
					: entry.assets.checkInMarkers;
				const terminalMarker = findTerminalAvatar(builtMarkers);
				this.#attachOwnLiveTeamLane(entry.employee.id, entry.assets, entry.color, terminalMarker);

				// The own lane is drawn with its avatar already on the live position, so opening the command
				// view does not show it standing on the last server point until the next fix.
				const markers = this.#isOwnLiveTeamLane(entry.employee.id)
					? withLiveTerminalPosition(builtMarkers, this.#currentLocationPosition)
					: builtMarkers;
				if (Type.isArrayFilled(markers))
				{
					this.mapRef?.addMarkers(markers);
					drawnMarkers.push(...markers);
				}

				this.#teamRoutes.set(entry.employee.id, {
					color: entry.color,
					lane: entry.lane,
					routeLayerIds: entry.assets.routeLayerIds,
					routeMarkerIds: entry.assets.routeMarkerIds,
					// As built, i.e. on the server coordinate (see #redrawTeamRoute).
					terminalMarker,
					lastPointTime: entry.lastPointTime,
					data: entry.routeData,
				});
			});

			if (Type.isArrayFilled(finishGroupMarkers))
			{
				this.mapRef?.addMarkers(finishGroupMarkers);
				drawnMarkers.push(...finishGroupMarkers);
			}

			// No pixel clustering here: in this view two employees merge only when they really stand in
			// the same place, which is what the 30 m groupFinishes above decides. The engine's clustering
			// works in screen pixels and recomputes on every zoomend, so zooming out folded people who were
			// kilometres apart. The view holds at most MAX_TEAM_ROUTES lanes, one terminal marker each, so
			// nothing needs thinning out either. Clustering stays off from the disableClustering() above.

			// The own lane's line ends at the last server point; grow the live leg onto it right away so the
			// avatar is not left hanging off its own lane until the next fix.
			this.#updateLiveTail();

			if (toFitBounds)
			{
				// The frame is built from what was actually added to the map, not from the raw tracks: the
				// command view cuts the line to the freshness window, so the full track would frame a stale
				// stretch nobody sees. The markers keep an all-stale employee (no line left) in the frame.
				const bounds = collectDrawnBounds(drawnLayers, drawnMarkers);
				this.#fitFrameOrOwnPosition(bounds, BoundsPaddingToFit.ROUTE);
			}

			this.#scheduleFreshnessTick();
			this.setState({ routeStatus: ROUTE_STATUS.READY }, () => {
				this.#updateCurrentLocationTracking();
				this.#tryRunAhaMoments();
			});
		}

		// Opens one employee's full trajectory from the team command view (MICRO-03): reuses the single
		// route render (#drawRoute) on the cached team data, so the significant points and the live tail
		// come back exactly as in the individual view (this replaces the old static isolation). The team
		// stays cached in #teamRoutes and the close button replays it without a reload (MICRO-04);
		// #isolatedEmployeeId marks the team-opened state and #drawTeamRoutes clears it on the return.
		#openEmployeeFromTeam(employeeId)
		{
			const entry = this.#teamRoutes?.get(employeeId);
			const employee = this.getEmployeeById(employeeId);
			if (!entry || !employee)
			{
				return;
			}

			// Interactive open: show the local over-marker loader, not the full-screen shimmer.
			this.#holdMapShimmerForRouteLoad = false;
			const renderToken = this.#renderGeneration.next();
			this.#isolatedEmployeeId = employeeId;
			this.#resetRouteRefreshThrottle();
			this.search?.close();

			this.setState(
				{
					viewMode: VIEW_MODE.EMPLOYEE_ROUTE,
					selectedEmployeeId: employeeId,
					routeStatus: ROUTE_STATUS.LOADING,
				},
				() => {
					// A newer transition (a second tap, a mode switch) supersedes this one; the viewMode
					// guard backs up the render-generation token after the setState hop.
					if (this.#renderGeneration.isStale(renderToken) || this.state.viewMode !== VIEW_MODE.EMPLOYEE_ROUTE)
					{
						return;
					}

					this.#updateCurrentLocationTracking();
					this.#drawRoute(employee, entry.data, { toFitBounds: true });
				},
			);
		}

		// Returns from a team-opened trajectory back to the team command view (MICRO-04): replays the team
		// from the #teamRoutes cache (no getEmployeeRoute reload, no date change) and leaves the camera where
		// the trajectory left it - closing a trajectory is not a request to reframe the whole team.
		// #drawTeamRoutes clears #isolatedEmployeeId as part of the redraw.
		#returnToTeamFromEmployee()
		{
			const renderToken = this.#renderGeneration.next();
			this.#openRouteData = null;
			this.#openRouteFrame = null;
			this.#selfRouteLayerIds = null;
			this.#selfRouteMarkerIds = null;

			this.setState(
				{
					viewMode: VIEW_MODE.TEAM_ROUTES,
					selectedEmployeeId: null,
					routeStatus: ROUTE_STATUS.LOADING,
				},
				() => {
					if (this.#renderGeneration.isStale(renderToken) || this.state.viewMode !== VIEW_MODE.TEAM_ROUTES)
					{
						return;
					}

					this.#updateCurrentLocationTracking();
					this.#renderTeamRoutesFromState({ toFitBounds: false });
				},
			);
		}

		// Route-line tap in the team command view (MICRO-03, EVENT-01 'layerClicked'). The engine emits only
		// the host layer id; the orchestrator maps its `emp-{id}-` prefix to the employee and opens their
		// full trajectory. Ignored outside the team view (a single-view line tap has no defined action).
		async handleLayerClick(data)
		{
			this.#userHasInteracted = true;

			if (this.state.viewMode !== VIEW_MODE.TEAM_ROUTES)
			{
				return;
			}

			const employeeId = this.#employeeIdFromLayerId(data?.layerId);
			if (employeeId === null || !this.#teamRoutes?.has(employeeId))
			{
				return;
			}

			this.#openEmployeeFromTeam(employeeId);
		}

		// Resolves the employee id from a team route layer id's `emp-{id}-` prefix (EVENT-01). Null for any
		// id without it (an individual route's layers, the live tail, a malformed payload).
		#employeeIdFromLayerId(layerId)
		{
			if (typeof layerId !== 'string')
			{
				return null;
			}

			const match = /^emp-(\d+)-/.exec(layerId);

			return match ? Number(match[1]) : null;
		}

		async #openFinishGroupList(groupMarkerId)
		{
			const group = this.#finishGroupMembers?.get(groupMarkerId);
			const memberIds = group?.memberIds;
			if (!Array.isArray(memberIds) || memberIds.length === 0)
			{
				return;
			}

			const employees = memberIds.map((id) => this.getEmployeeById(id)).filter(Boolean);
			if (employees.length === 0)
			{
				return;
			}

			const knownAddress = employees.find((employee) => employee.lastCheckIn?.address)?.lastCheckIn?.address;

			// Framed on the icon itself, not on its members: they stand on it as one group, while their
			// last check-ins can lag behind the track ends it was built from.
			this.#focusOnClusterFrame([group.coords]);

			await ClusterEmployeesBox.open({
				employees,
				coords: employees[0]?.lastCheckIn?.coords,
				address: knownAddress,
				widget: this.props.parentWidget,
				onEmployeeSelect: (employeeId) => this.#openEmployeeFromTeam(employeeId),
			});
		}

		// Drives the camera to the members of a tapped cluster while their list is opening, so the two
		// read as one motion. The frame is built from the coordinates the members' markers actually stand
		// on - the own one may be on the live position - and is pushed up out from under the sheet.
		#focusOnClusterMembers(employees)
		{
			const context = this.#employeeMarkerContext();

			this.#focusOnClusterFrame(employees.map((employee) => employeeMarkerCoords(employee, context)));
		}

		// The camera move itself, over whatever points stand for the tapped group: the members' markers in
		// the list, the single icon coordinate for a finish group.
		#focusOnClusterFrame(points)
		{
			const focus = buildClusterFocus(points, {
				sheetHeight: CLUSTER_EMPLOYEES_SHEET_HEIGHT,
				bottomChrome: MAP_BOTTOM_CHROME,
			});

			if (focus)
			{
				this.#fitMapBounds(focus.bounds, focus.options);
			}
		}

		// The own marker follows the live position whenever one is tracked (the list has no separate
		// "you are here" overlay - see live-position), everyone else stands on their last check-in.
		#employeeMarkerContext()
		{
			return {
				selfId: Number(env.userId),
				livePosition: this.#currentLocationPosition,
			};
		}

		#createEmployeeListMarker(employee)
		{
			return buildEmployeeListMarker(employee, this.#employeeMarkerContext());
		}

		async loadMapData(timestamp = 0)
		{
			const point = new PerfPoint(
				'StaffTrack CheckIn Map Data',
				timestamp === 0 ? 'today' : 'selected date',
			).start();
			point.startPoint('Fetch');
			const mapData = await getMapData(timestamp);
			point.endPoint('Fetch', { itemsCount: Array.isArray(mapData?.checkIns) ? mapData.checkIns.length : 0 });

			// A failed action must not read as "nobody checked in": report it the same way a failed route
			// load does and keep what is already on screen (employees, rollout flags, the persisted stats
			// slice) instead of overwriting it with empty defaults.
			if (!mapData)
			{
				showErrorToast(
					{ message: Loc.getMessage('M_STAFFTRACK_CHECK_IN_TOAST_ERROR') },
					this.props.parentWidget,
				);
				point.end();

				return;
			}

			const {
				checkIns = [],
				stats = {},
				manualStats = {},
				users = [],
				hasSubordinates = false,
				isWesternPortal = false,
				checkInRolloutEnabled = {},
			} = mapData;

			point.startPoint('Apply');
			this.checkInRolloutEnabled = Type.isPlainObject(checkInRolloutEnabled) ? checkInRolloutEnabled : {};

			const isToday = timestamp === 0;
			const actions = [];
			if (isToday)
			{
				const localDate = DateHelper.getLocalDateFromTimestamp(Math.floor(Date.now() / 1000));
				this.#todayMapDataLocalDate = localDate;
				actions.push(upsertCheckIns(checkIns), setStatsByUser({ date: localDate, stats: stats || {} }));
			}

			if (Array.isArray(users) && users.length > 0)
			{
				actions.push(usersUpserted(users));
			}

			if (actions.length > 0)
			{
				dispatch(batchActions(actions));
			}

			const state = store.getState();

			this.employees = checkIns.map((checkIn) => {
				const date = new Date(checkIn.dateCreate);
				const time = DateHelper.formatTime(date);
				const type = checkIn.entityType === ENTITY_TYPE_MANUAL ? MarkerType.CHECK_IN : MarkerType.AUTO_CHECK_IN;
				const user = usersSelector.selectById(state, checkIn.userId);
				if (!user || !user.id)
				{
					return null;
				}

				return {
					id: user.id,
					checkInId: checkIn.id,
					name: user.fullName,
					firstName: user.name || '',
					lastName: user.lastName || '',
					secondName: user.secondName || '',
					position: user.workPosition || '',
					avatar: user.avatarSize100 ? withCurrentDomain(user.avatarSize100) : '',
					lastCheckIn: {
						coords: [checkIn.latitude, checkIn.longitude],
						address: checkIn.address || '',
						time,
						type,
						dateCreateTs: date.getTime(),
					},
					checkIns: [],
					checkInsCount: stats?.[checkIn.userId] ?? 0,
					manualCheckInsCount: manualStats?.[checkIn.userId] ?? 0,
				};
			}).filter(Boolean);
			this.hasSubordinates = hasSubordinates;
			this.isWesternPortal = isWesternPortal;
			point.endPoint('Apply', { itemsCount: this.employees.length });
			point.end();
		}

		render()
		{
			if (!Feature.isCheckinMapSupported())
			{
				return new UnsupportedMapView();
			}

			const { isDisabled, isGeoDisabled, isMapReady, isSearchActive } = this.state;

			if (isDisabled)
			{
				this.#releaseBottomButtonRefs();

				return new DisabledCheckInView({ onCheckInEnabled: this.#onCheckInEnabled });
			}

			if (isGeoDisabled)
			{
				this.#releaseBottomButtonRefs();

				return new DisabledGeoView();
			}

			return View(
				{
					testId: this.getTestId('root'),
					style: {
						height: '100%',
						overflow: 'visible',
					},
					resizableByKeyboard: true,
				},
				View(
					{
						style: {
							flex: 1,
						},
					},
					MapView({
						ref: this.bindMapRef,
						mapUrl: '/mobile/location/check-in-map.php?mapEngine=maplibre',
						// Hold the shimmer past PAGE_WITH_MAP_LOADED until the primary route/team render lands,
						// so the map is never revealed empty while its routes are still loading.
						isLoading: !isMapReady || this.#shouldHoldMapShimmer(),
						loadingOverlayImageUri: stubImageUri,
						onReceiveEvent: this.onReceiveEvent,
						// Hide "focus on me" while viewing someone else's route (own last check-in is
						// irrelevant there) or while search is open; keep it in the team overview and on
						// your own route.
						onFitToMeClick: (this.#isViewingOtherEmployeeRoute() || isSearchActive)
							? undefined
							: this.#fitToMe,
						// Also hide the fit-to-all control while search is open.
						showFitToLayers: !isSearchActive,
					}),
					this.renderAhaAnchor(),
				),
				this.shouldShowSearchEmptyState() && SearchEmptyState(),
				this.renderBottomButtons(),
				this.renderWorktimePill(),
			);
		}

		bindMapRef = (ref) => {
			this.mapRef = ref;
		};

		renderAhaAnchor()
		{
			return View(
				{
					clickable: false,
					style: {
						position: 'absolute',
						top: 0,
						left: 0,
						right: 0,
						bottom: 0,
						justifyContent: 'center',
						alignItems: 'center',
					},
				},
				View({
					testId: this.getTestId('aha-anchor'),
					ref: (ref) => {
						this.mapAhaAnchorRef = ref;
					},
					clickable: false,
					style: {
						width: 1,
						height: 1,
					},
					onLayout: this.#onAhaAnchorLayout,
				}),
			);
		}

		#onAhaAnchorLayout = () => {
			this.#tryRunAhaMoments();
		};

		isAhaScreenReady()
		{
			const { isDisabled, isGeoDisabled, isMapReady, isLoading } = this.state;

			return isDisabled === false
				&& isGeoDisabled === false
				&& isMapReady === true
				&& isLoading === false
				&& this.#isMounted
				&& this.isBottomTabActive
				&& this.isTopTabActive
				&& !this.#shouldHoldMapShimmer()
				&& Boolean(this.addCheckInButtonRef);
		}

		#tryRunAhaMoments()
		{
			if (this.#ahaTriggered || !this.isAhaScreenReady())
			{
				return;
			}

			this.#ahaTriggered = true;
			void AhaMomentsOrchestrator.runIfNeeded(this).then((result) => {
				if (result === AhaRunResult.ABORTED)
				{
					this.#ahaTriggered = false;
				}
			});
		}

		// Whether the over-map shimmer should stay up. #isInitialViewPending covers the gap between the
		// map becoming ready and the first view being dispatched; after that the route/team view holds it
		// until routeStatus reaches READY (drawn), closing via the standard LOADING -> READY transition.
		// EMPLOYEE_LIST (routeStatus IDLE) is never held, so the list gates exactly as before. An
		// interactive open clears #holdMapShimmerForRouteLoad, so its load shows the local over-marker
		// loader instead of the full-screen shimmer.
		#shouldHoldMapShimmer()
		{
			if (!this.state.isWorkdayStateSettled)
			{
				return true;
			}

			if (this.#isInitialViewPending)
			{
				return true;
			}

			// A re-initialised map (geo recovery) whose style has not finished loading: hold the shimmer
			// so the deferred primary render is never revealed as an empty map. #isInitialViewPending
			// already covers the very first open; this covers later instances where it is no longer pending.
			if (!this.#mapStyleReady)
			{
				return true;
			}

			const isRouteView = this.state.viewMode === VIEW_MODE.EMPLOYEE_ROUTE
				|| this.state.viewMode === VIEW_MODE.TEAM_ROUTES;

			return isRouteView
				&& this.state.routeStatus !== ROUTE_STATUS.READY
				&& this.#holdMapShimmerForRouteLoad;
		}

		onReceiveEvent = async (event) => {
			const { data, eventType } = event;

			switch (eventType)
			{
				case EventType.PAGE_WITH_MAP_LOADED:
					this.#markMapPageConfirmed();
					this.#mapPageAwaitingInit = true;
					this.#initializeMapWhenPositionKnown();
					break;
				// Style 'load': the engine has flushed its queued addLayers, so the route line now draws
				// synchronously alongside the markers. Only now run the deferred primary render.
				case EventType.MAP_LOADED:
					this.#onMapStyleReady();
					break;
				case EventType.MARKER_CLICKED:
					await this.handleMarkerClick(data);
					break;
				// EVENT-01 wire value. layout/ui/map forwards every engine event verbatim but its EventType
				// enum has no LAYER_CLICKED, so the literal is matched here (location.core owns the name).
				case 'layerClicked':
					await this.handleLayerClick(data);
					break;
				case EventType.CLUSTER_CLICKED:
					await this.handleClusterClick(data);
					break;
				default:
			}
		};

		#hasMapCentre()
		{
			return Boolean(this.geoPosition);
		}

		#initializeMapWhenPositionKnown()
		{
			if (!this.#mapPageAwaitingInit || !this.#hasMapCentre())
			{
				return;
			}

			this.#mapPageAwaitingInit = false;
			this.initializeMap();
		}

		initializeMap()
		{
			const mapProps = {
				fitBoundsPadding: BoundsPaddingToFit.OVERVIEW,
				grayscale: this.#resolveInitialGrayscale(),
			};
			if (this.#hasMapCentre())
			{
				mapProps.mapCenter = [this.geoPosition.latitude, this.geoPosition.longitude];
			}

			// New map instance: its style has not loaded yet. Re-arm the style gate so the primary render
			// waits for MAP_LOADED (see #showInitialView / #onMapStyleReady); the fallback covers a remount
			// whose webview keeps a loaded style and never re-fires 'load'. The render is then driven by
			// #onMapStyleReady (MAP_LOADED / fallback) together with #init, whichever readies last.
			this.#mapStyleReady = false;
			this.#ownPositionFramingPending = true;
			this.#armInitialViewFallback();

			this.#markMapBuildStarted();

			this.#mapStyleLoadPoint?.end();
			this.#mapStyleLoadPoint = new PerfPoint(
				'StaffTrack Map Style Load',
				mapProps.grayscale ? 'grayscale' : 'colour',
			).start();

			this.mapRef?.initMap(mapProps);
			this.#updateMapGrayscale(this.#workdayState);
			// isMapReady is an input of the live-position decision, so it is answered where it changes.
			// The primary render that normally follows recomputes on its own, but holding the state by
			// the route the code usually takes rather than by the input is the shape the change removes.
			this.setState({ isMapReady: true }, () => {
				this.#updateCurrentLocationTracking();
				this.#tryRunAhaMoments();
			});
		}

		// The map style finished loading (engine MAP_LOADED) or the fallback fired: unblock and drive the
		// deferred primary render. Idempotent - the first call wins (a duplicate MAP_LOADED or a late
		// fallback is a no-op), and #showInitialView is itself guarded by isLoading/isMapReady, so the
		// render lands exactly once, when network data and the map style are both ready.
		#onMapStyleReady(source = 'style')
		{
			if (this.#mapStyleReady)
			{
				return;
			}

			this.#clearInitialViewFallbackTimer();
			this.#endMapReadyPoint(source);
			this.#mapStyleReady = true;
			this.#mapStyleLoadPoint?.end();
			this.#mapStyleLoadPoint = null;
			this.#showInitialView();
			this.#tryRunAhaMoments();
		}

		#armInitialViewFallback()
		{
			this.#clearInitialViewFallbackTimer();
			this.#initialViewFallbackTimer = setTimeout(() => {
				this.#initialViewFallbackTimer = null;
				this.#onMapStyleReady('fallback');
			}, INITIAL_VIEW_STYLE_FALLBACK_MS);
		}

		#clearInitialViewFallbackTimer()
		{
			if (this.#initialViewFallbackTimer)
			{
				clearTimeout(this.#initialViewFallbackTimer);
				this.#initialViewFallbackTimer = null;
			}
		}

		#isMapOnScreen()
		{
			return Feature.isCheckinMapSupported() && !this.state.isDisabled && !this.state.isGeoDisabled;
		}

		#isMapVisible()
		{
			return this.#isMapOnScreen() && this.#isForeground && this.isBottomTabActive && this.isTopTabActive;
		}

		#startMapReadyPoint()
		{
			this.#endMapReadyPoint();

			if (!this.#isMapOnScreen())
			{
				return;
			}

			this.#mapReadyPoint = new PerfPoint(
				'StaffTrack CheckIn Map Ready',
				this.#isInitialViewPending ? 'first open' : 'map remount',
			).start();
			this.#mapReadyPoint.startPoint('Page Confirm');
		}

		#markMapPageConfirmed()
		{
			this.#mapReadyPoint?.endPoint('Page Confirm', { source: 'signal' });

			if (!this.#hasMapCentre())
			{
				this.#mapReadyPoint?.startPoint('Position Wait');
			}
		}

		#markMapBuildStarted()
		{
			this.#mapReadyPoint?.endPoint('Position Wait', { source: 'fix' });
			this.#mapReadyPoint?.startPoint('Style Load');
		}

		#endMapReadyPoint(source = 'unconfirmed')
		{
			this.#mapReadyPoint?.endPoint('Page Confirm', { source });
			this.#mapReadyPoint?.endPoint('Position Wait', { source });
			this.#mapReadyPoint?.endPoint('Style Load', { source });
			this.#mapReadyPoint?.end();
			this.#mapReadyPoint = null;
		}

		// Entry framing by role: a manager lands on the whole-team overview (all markers),
		// a plain executor lands directly on their own route framed to the full trajectory.
		#showInitialView(toFitBounds = true)
		{
			// Also wait for the map style to finish loading: the engine queues the route line (addLayers)
			// behind the style 'load' while markers draw immediately, so rendering before #mapStyleReady
			// shows markers seconds before their line. #onMapStyleReady drives this once the style is ready
			// (or the fallback fires). A date reload runs with the style long-loaded, so it is not gated.
			if (this.state.isLoading || !this.state.isMapReady || !this.#mapStyleReady)
			{
				return;
			}

			// Programmatic open / date reload: hold the shimmer through the load.
			this.#holdMapShimmerForRouteLoad = true;

			const isInitial = this.#isInitialViewPending;
			this.#isInitialViewPending = false;

			const { mode, employeeId, employeeIds } = selectInitialView({
				employees: this.employees,
				selfId: Number(env.userId),
				hasSubordinates: this.hasSubordinates,
			});

			if (mode === VIEW_MODE.EMPLOYEE_ROUTE)
			{
				this.showEmployeeRoute(employeeId, { isInitial });

				return;
			}

			if (mode === VIEW_MODE.TEAM_ROUTES)
			{
				this.setState(
					{
						viewMode: VIEW_MODE.TEAM_ROUTES,
						selectedEmployeeId: null,
						routeStatus: ROUTE_STATUS.LOADING,
					},
					() => {
						this.#updateCurrentLocationTracking();
						void this.#renderTeamRoutes(employeeIds);
					},
				);

				return;
			}

			this.showEmployeeList(toFitBounds);
		}

		showEmployeeList(toFitBounds = true)
		{
			if (this.state.isLoading || !this.state.isMapReady)
			{
				return;
			}

			this.#resetRouteRefreshThrottle();
			// The open route is left behind: its frame must not outlive the screen it framed, and neither
			// must its sole-point coincidence - the list marker of a user standing on last route's only
			// point would otherwise read as "covered by the route marker" and hide.
			this.#openRouteFrame = null;
			this.#soleRoutePoint = null;
			this.#liveTail = null;
			this.#liveTailDrawn = false;

			if (this.search?.isActive())
			{
				this.#showFilteredEmployees(toFitBounds);

				return;
			}

			this.mapRef?.clearMarkers();
			this.mapRef?.clearLayers();
			this.mapRef?.enableClustering({ animated: false });

			const employeeMarkers = [];
			const employeeCoords = [];

			// Frame what is actually drawn: the own marker may stand on the live position rather than on its
			// last check-in, and a frame built from the raw check-ins would leave it outside the screen.
			this.employees.forEach((employee) => {
				const marker = this.#createEmployeeListMarker(employee);
				employeeMarkers.push(marker);
				employeeCoords.push(marker.config.coords);
			});

			if (Type.isArrayFilled(employeeMarkers))
			{
				this.mapRef?.addMarkers(employeeMarkers);
			}
			this.mapRef?.enableClustering({ animated: true });
			if (toFitBounds)
			{
				this.#fitFrameOrOwnPosition(employeeCoords, BoundsPaddingToFit.OVERVIEW);
			}

			this.setState(
				{
					viewMode: VIEW_MODE.EMPLOYEE_LIST,
					selectedEmployeeId: null,
					isMapReady: true,
					// Clear any LOADING left by a route load that resolves after the list is shown: that late
					// #loadAndRenderRoute bails on the viewMode/selectedEmployeeId guard BEFORE it sets READY,
					// so without this the status stays LOADING and swallows the next list marker tap.
					routeStatus: ROUTE_STATUS.IDLE,
				},
				() => {
					this.#updateCurrentLocationTracking();
					this.#tryRunAhaMoments();
				},
			);
		}

		// Framing fits before the first user interaction (map just opened) jump instantly so the
		// map appears already focused; interactive re-frames afterwards animate.
		#fitDurationOption()
		{
			return this.#userHasInteracted ? {} : { duration: 0 };
		}

		#fitOptions(padding)
		{
			return { padding, ...this.#fitDurationOption() };
		}

		#fitFrameOrOwnPosition(frame, padding)
		{
			if (!Type.isArrayFilled(frame))
			{
				this.#fitToOwnPositionOnEmptyFrame();

				return;
			}

			this.mapRef?.updateSettings({ fitBoundsPadding: padding });
			this.#fitMapBounds(frame, this.#fitOptions(padding));
		}

		#fitToOwnPositionOnEmptyFrame()
		{
			const position = this.#currentLocationPosition ?? this.geoPosition;
			if (!this.#ownPositionFramingPending || !position)
			{
				return;
			}

			if (!this.#isViewingToday())
			{
				return;
			}

			this.#fitMapBounds(
				[[position.latitude, position.longitude]],
				{
					maxZoom: FIT_TO_ME_MAX_ZOOM,
					skipClusterTransition: true,
					...this.#fitDurationOption(),
				},
			);
		}

		#fitMapBounds(bounds, options = {})
		{
			if (Type.isArrayFilled(bounds))
			{
				this.#ownPositionFramingPending = false;
			}

			this.mapRef?.fitBounds(bounds, options);
		}

		#findSelfLastCheckInCoords()
		{
			const selfId = Number(env.userId);
			const selfEmployee = this.getEmployeeById(selfId);
			const coords = selfEmployee?.lastCheckIn?.coords;

			return Array.isArray(coords) && coords.length === 2 ? coords : null;
		}

		#fitToMe = () => {
			if (this.#currentLocationPosition !== null)
			{
				const liveCoords = [this.#currentLocationPosition.latitude, this.#currentLocationPosition.longitude];
				this.#fitMapBounds([liveCoords], { maxZoom: FIT_TO_ME_MAX_ZOOM, skipClusterTransition: true });

				return;
			}

			const selfCoords = this.#findSelfLastCheckInCoords();
			if (selfCoords)
			{
				this.#fitMapBounds([selfCoords], { maxZoom: FIT_TO_ME_MAX_ZOOM, skipClusterTransition: true });
			}
		};

		showEmployeeRoute(employeeId, { clusterMarkerIds, isInitial = false } = {})
		{
			const employee = this.getEmployeeById(employeeId);
			if (!employee)
			{
				return;
			}

			// Snapshot of where the tapped marker stands, taken before the transition. The placeholder
			// wears the same id, so a coordinate built any later - after anything on the way (a tab
			// switch, a closing workday) dropped the live position - would pin it to the last check-in
			// and the marker would travel there under the loader.
			const loadingMarker = buildEmployeeLoadingMarker(employee, this.#employeeMarkerContext());

			this.#resetRouteRefreshThrottle();
			this.search?.close();

			this.setState(
				{
					viewMode: VIEW_MODE.EMPLOYEE_ROUTE,
					selectedEmployeeId: employeeId,
					routeStatus: ROUTE_STATUS.LOADING,
				},
				() => {
					this.#updateCurrentLocationTracking();
					this.#loadAndRenderRoute(employee, { clusterMarkerIds, isInitial, loadingMarker });
				},
			);
		}

		async #loadAndRenderRoute(employee, { clusterMarkerIds, isInitial = false, loadingMarker } = {})
		{
			const renderToken = this.#renderGeneration.next();
			this.routeTrackPoints = [];
			this.mapRef?.clearLayers();
			// The map is cleared for a fresh open, so there is no line to grow onto: forget the previous
			// route's ids so a refresh racing this load falls back to a clean draw instead of growing stale ids.
			this.#selfRouteLayerIds = null;
			this.#selfRouteMarkerIds = null;
			this.#liveTailDrawn = false;
			this.#soleRoutePoint = null;
			this.#terminalEventId = null;
			this.#openRouteFrame = null;

			// The placeholder avatar gives a tap instant feedback while the route loads. The primary
			// programmatic open has no preceding marker, so it would only flash a lone pin before the
			// track fits; skip it there and reuse the request prefetched in #init instead.
			if (clusterMarkerIds)
			{
				this.mapRef?.updateClusterIcon(clusterMarkerIds, true);
			}
			else if (!isInitial && Array.isArray(loadingMarker?.config?.coords))
			{
				this.mapRef?.addMarkers([loadingMarker]);
			}

			const point = new PerfPoint('StaffTrack Route Open', `employee ${employee.id}`).start();
			point.startPoint('Route Load');
			const routeData = (await this.#consumeRouteData(employee.id, isInitial)) ?? emptyRouteData();
			point.endPoint('Route Load', { itemsCount: routeData.track.length });

			// Drop this frame if a newer render started while the route loaded (e.g. a rapid re-selection or
			// date change), so an out-of-order resolve cannot overwrite the latest one. The
			// viewMode/selectedEmployeeId guards still stand as complementary checks.
			if (
				this.#renderGeneration.isStale(renderToken)
				|| this.state.viewMode !== VIEW_MODE.EMPLOYEE_ROUTE
				|| this.state.selectedEmployeeId !== employee.id
			)
			{
				point.end();

				return;
			}

			point.startPoint('Draw');
			this.#drawRoute(employee, routeData, { toFitBounds: true });
			point.endPoint('Draw');
			point.end();

			this.setState({ routeStatus: ROUTE_STATUS.READY });
		}

		// Primary programmatic open reuses the route request prefetched in #init (consumed once); every
		// other open (tap, cluster, reload) loads fresh.
		#consumeRouteData(employeeId, isInitial)
		{
			const prefetched = isInitial && this.#initialRouteEmployeeId === employeeId
				? this.#initialRoutePromise
				: null;

			this.#initialRoutePromise = null;
			this.#initialRouteEmployeeId = null;

			return prefetched ?? this.loadEmployeeRoute(employeeId);
		}

		#drawRoute(employee, { markers, track, isDayClosed }, { toFitBounds = true, animated = false } = {})
		{
			this.#openRouteData = { employee, markers, track, isDayClosed };
			this.#renderSelfRoute(employee, markers, track, { isDayClosed, animated });

			if (toFitBounds)
			{
				const frame = track.map((point) => [point.lat, point.lon]);
				// The live overlay is not in this frame - it goes up after the fit (right below with a live
				// position at hand, on the first fix otherwise). #frameLivePositionOnOpen pulls it in and
				// reads nothing but the corners, so only those are kept waiting for it.
				this.#openRouteFrame = boundsCorners(frame);
				this.#fitFrameOrOwnPosition(frame, BoundsPaddingToFit.ROUTE);
			}

			// The assets have just handed the terminal avatar over to the "you are here" overlay, so the
			// overlay goes up in the same pass as the route rather than a state hop later, which would
			// leave the route avatarless meanwhile. After the fit on purpose: #frameLivePositionOnOpen
			// completes that very frame with the live point. Re-adding the overlay is a move in place, so
			// the READY callback below repeating it costs nothing.
			if (this.#isOwnLiveRouteActive())
			{
				this.#renderCurrentLocationMarker();
			}

			this.setState({ routeStatus: ROUTE_STATUS.READY }, () => {
				this.#updateCurrentLocationTracking();
				this.#tryRunAhaMoments();
			});
		}

		#redrawOpenRoute()
		{
			if (!this.#openRouteData || this.state.viewMode !== VIEW_MODE.EMPLOYEE_ROUTE)
			{
				return;
			}

			const { employee, markers, track, isDayClosed } = this.#openRouteData;
			this.#renderSelfRoute(employee, markers, track, { isDayClosed });
		}

		/**
		 * Null means the load failed, the same failure contract the api layer keeps. A day with no route
		 * is an empty markers/track pair instead, so callers can tell the two apart and never cache or
		 * draw a network error as an empty day.
		 *
		 * @return {Promise<{ markers: Array<object>, track: Array<object>, isDayClosed: boolean } | null>}
		 */
		async loadEmployeeRoute(employeeId)
		{
			const timestamp = this.dateFilter.getSelectedTimestamp();
			const response = await getEmployeeRoute(employeeId, timestamp);
			if (!response)
			{
				showErrorToast(
					{ message: Loc.getMessage('M_STAFFTRACK_CHECK_IN_TOAST_ERROR') },
					this.props.parentWidget,
				);

				return null;
			}

			const employee = this.getEmployeeById(Number(employeeId));
			if (employee && response.stats && Number.isFinite(response.stats[employee.id]))
			{
				employee.checkInsCount = response.stats[employee.id];
			}

			if (employee && response.manualStats && Number.isFinite(response.manualStats[employee.id]))
			{
				employee.manualCheckInsCount = response.manualStats[employee.id];
			}

			const markers = Array.isArray(response.markers) ? response.markers : [];
			const track = Array.isArray(response.track) ? response.track : [];

			return { markers, track, isDayClosed: response.isDayClosed === true };
		}

		async handleMarkerClick(data)
		{
			this.#userHasInteracted = true;

			// Race guard for the single-route mode only: while a route is loading, ignore taps so a
			// second one cannot start a competing load. It must NOT fire in the list or team overview,
			// where a stale LOADING (from a route load that never reached READY) would swallow taps.
			if (this.state.viewMode === VIEW_MODE.EMPLOYEE_ROUTE && this.state.routeStatus === ROUTE_STATUS.LOADING)
			{
				return;
			}

			const { markerId } = data;

			if (this.#isCurrentLocationMarker(markerId))
			{
				// The "you are here" overlay has no check-in id to parse - it is not part of the route
				// marker set. It does stand for the route terminal though (while live, a synthetic END
				// draws no marker of its own), so a tap opens the same timeline on that terminal row.
				// A route with no terminal event (a day that has not moved yet) opens it unselected
				// rather than highlighting a foreign row.
				this.openTimelineAtEvent(this.#terminalEventId, this.state.selectedEmployeeId);

				return;
			}

			// Team map: a marker tap isolates the tapped employee (or opens the member list of a finish
			// group) instead of switching to the single-route mode.
			if (this.state.viewMode === VIEW_MODE.TEAM_ROUTES)
			{
				await this.#handleTeamMarkerClick(markerId);

				return;
			}

			if (isEmployeeMarker(markerId))
			{
				const employeeId = parseInt(markerId.replace('employee-', ''), 10);
				// Interactive open: show the local over-marker loader, not the full-screen shimmer.
				this.#holdMapShimmerForRouteLoad = false;
				await this.showEmployeeRoute(employeeId);
			}
			else
			{
				// Single-route mode: the tapped check-in belongs to the isolated employee, so the id
				// comes straight from state rather than parsing the marker id. This keeps the timeline
				// userId correct for the START / finish endpoints (their marker id carries a synthetic
				// track-N check-in id, not a real one).
				const employeeId = this.state.viewMode === VIEW_MODE.EMPLOYEE_ROUTE
					? this.state.selectedEmployeeId
					: getEmployeeIdFromCheckInMarker(markerId);
				await this.#onCheckInsButtonClick(markerId, employeeId);
			}
		}

		async #handleTeamMarkerClick(markerId)
		{
			if (isFinishGroupMarker(markerId))
			{
				await this.#openFinishGroupList(markerId);

				return;
			}

			const employeeId = getEmployeeIdFromCheckInMarker(markerId);
			if (!this.#teamRoutes?.has(employeeId))
			{
				return;
			}

			// A tap on the last-position marker opens the same full trajectory as a route-line tap (MICRO-03).
			this.#openEmployeeFromTeam(employeeId);
		}

		async handleClusterClick(data)
		{
			this.#userHasInteracted = true;

			// No TEAM_ROUTES branch: the command view runs without the engine's pixel clustering, so no
			// cluster marker exists there to tap. Its own "same place" icon is the FINISH_GROUP marker, and a
			// tap on it arrives as an ordinary marker click (#handleTeamMarkerClick -> #openFinishGroupList).
			const { markerIds } = data;
			const { parentWidget } = this.props;

			const employeeMarkerIds = markerIds.filter((id) => isEmployeeMarker(id));

			if (employeeMarkerIds.length > 0)
			{
				const employees = employeeMarkerIds
					.map((id) => this.employees.find((emp) => emp.id === parseInt(id.replace('employee-', ''), 10)))
					.filter(Boolean);

				if (employees.length === 0)
				{
					return;
				}

				const knownAddress = employees.find((emp) => emp.lastCheckIn?.address)?.lastCheckIn?.address;

				this.#focusOnClusterMembers(employees);

				await ClusterEmployeesBox.open({
					employees,
					coords: employees[0]?.lastCheckIn?.coords,
					address: knownAddress,
					widget: parentWidget,
					onEmployeeSelect: (employeeId) => {
						// Interactive open: show the local over-marker loader, not the full-screen shimmer.
						this.#holdMapShimmerForRouteLoad = false;
						this.showEmployeeRoute(employeeId, { clusterMarkerIds: markerIds });
					},
				});

				return;
			}

			// Check-in markers cluster (route mode): open timeline scrolled to the first check-in
			const firstMarkerId = markerIds[0];
			if (!firstMarkerId)
			{
				return;
			}

			// Single-route mode: the clustered check-ins belong to the isolated employee, so the id
			// comes from state rather than parsing the marker id (which carries a synthetic track-N
			// check-in id for the START / finish endpoints).
			const employeeId = this.state.viewMode === VIEW_MODE.EMPLOYEE_ROUTE
				? this.state.selectedEmployeeId
				: getEmployeeIdFromCheckInMarker(firstMarkerId);
			const selectedItemId = getCheckInIdFromMarker(firstMarkerId);

			this.openTimelineAtEvent(selectedItemId, employeeId);
		}

		getCurrentLocationMarkerId()
		{
			return `current-location-${Number(env.userId)}`;
		}

		#isCurrentLocationMarker(markerId)
		{
			return markerId === this.getCurrentLocationMarkerId();
		}

		/**
		 * Moves forward only. This is the time a one-shot answer is measured against, and the session is
		 * raised before that request is made - so the answer may come out of the native cache older than
		 * a fix already received here. A time that could step back would hand such an answer the marker
		 * and the live tail, walking both onto a position the user has already left.
		 * @param {{ timestamp?: number }} point normalized geoposition
		 */
		#rememberFixTime(point)
		{
			const fixTime = fixTimeOf(point);

			if (!Number.isFinite(fixTime))
			{
				return;
			}

			if (!Number.isFinite(this.#currentLocationFixTime) || fixTime > this.#currentLocationFixTime)
			{
				this.#currentLocationFixTime = fixTime;
			}
		}

		/**
		 * Realtime position subscriber. Ignores jitter under MIN_MARKER_MOVE_METERS so the
		 * marker does not shake while the user is standing still.
		 * @param {{ latitude?: number, longitude?: number }} point normalized geoposition
		 */
		#onCurrentLocationChange = (point) => {
			const latitude = point?.latitude;
			const longitude = point?.longitude;
			if (!Type.isNumber(latitude) || !Type.isNumber(longitude))
			{
				return;
			}

			const previous = this.#currentLocationPosition;
			if (
				previous
				&& Geo.isWithinRadius(previous.latitude, previous.longitude, latitude, longitude, MIN_MARKER_MOVE_METERS)
			)
			{
				// Not drawn, but received all the same: the time of a fix is what a one-shot answer is
				// judged against, and an answer served out of the native cache can be older than this very
				// fix. Dropped along with the jitter, it would leave that stale answer looking like the
				// newer of the two.
				this.#rememberFixTime(point);

				return;
			}

			const justAppeared = this.#currentLocationPosition === null;
			this.#currentLocationPosition = { latitude, longitude };
			this.#rememberFixTime(point);

			if (this.state.viewMode !== VIEW_MODE.EMPLOYEE_ROUTE)
			{
				if (justAppeared && this.state.viewMode === VIEW_MODE.TEAM_ROUTES)
				{
					// The lane was built before the first fix, so it has no live-tail attachment yet.
					this.#rebuildOwnTeamLane();
				}

				this.#renderOwnMarkerAtLivePosition();

				return;
			}

			// A fix arriving while the route is still opening is only stored: the render below would draw
			// the overlay and grow the tail onto the geometry the open is about to throw away. The route
			// is built from this position anyway (liveActive) and the overlay follows on READY.
			if (!this.#isViewingOwnTodayRoute())
			{
				return;
			}

			this.#renderCurrentLocationMarker();

			if (justAppeared)
			{
				this.#redrawOpenRoute();
			}
			else
			{
				this.#updateLiveTail();
			}
		};

		// Brings the geoposition session in line with the current conditions. Called from every input
		// that takes part in the decision, so the state is a derivative of those conditions rather than
		// the sum of the events that happened; it is idempotent, so calling it too often costs nothing.
		// The outcome is three-valued: letting the session go and forgetting the position are separate
		// steps, and the background takes only the first.
		#updateCurrentLocationTracking()
		{
			const desired = desiredLiveState(this.#liveTrackingContext());

			if (desired === LIVE_STATE.TRACK)
			{
				this.#subscribeToCurrentLocation();
				this.#renderLivePosition();

				return;
			}

			this.#releaseCurrentLocation();

			if (desired === LIVE_STATE.RELEASE_AND_FORGET)
			{
				this.#forgetLivePosition();
			}
		}

		// The own route draws the live position as a separate "you are here" overlay marker; the overview
		// modes have none (clustering would fold it together with the ordinary own marker) and move that
		// ordinary marker instead.
		#renderLivePosition()
		{
			if (this.state.viewMode === VIEW_MODE.EMPLOYEE_ROUTE)
			{
				// Nothing to overlay until the route is drawn - the scene on screen is still the one the
				// open is replacing. #drawRoute renders the overlay from its READY callback right after,
				// which is also what pulls the live point into the frame it has just set.
				if (this.#isViewingOwnTodayRoute())
				{
					this.#renderCurrentLocationMarker();
				}

				return;
			}

			// A route left behind may have drawn the overlay; the overview cleared its markers, so only the
			// drawn flag is left to reconcile before the own ordinary marker takes over.
			this.#hideCurrentLocationMarker();
			this.#renderOwnMarkerAtLivePosition();
		}

		// Rebuilds the own command-view lane in place from the cached route data (no reload, no reframe),
		// so it is re-assembled with the live tail attached. Used when the first fix arrives after the team
		// was already drawn.
		#rebuildOwnTeamLane()
		{
			const selfId = Number(env.userId);
			const entry = this.#teamRoutes?.get(selfId);
			const employee = this.getEmployeeById(selfId);
			if (!entry || !employee)
			{
				return;
			}

			this.#redrawTeamRoute(employee, entry.data, entry.lane, entry.color);
		}

		// Moves the own marker of an overview mode onto the live position. Re-adding a marker with the same
		// id replaces it in place, so its id (and with it cluster resolution and the tap handler) is
		// unchanged - which is why no extra live marker is introduced here.
		#renderOwnMarkerAtLivePosition()
		{
			if (!this.#currentLocationPosition)
			{
				return;
			}

			const selfEmployee = this.getEmployeeById(Number(env.userId));
			if (!selfEmployee)
			{
				return;
			}

			if (this.state.viewMode === VIEW_MODE.TEAM_ROUTES)
			{
				const terminalMarker = this.#teamRoutes?.get(selfEmployee.id)?.terminalMarker;
				if (terminalMarker)
				{
					this.mapRef?.addMarkers(withLiveTerminalPosition([terminalMarker], this.#currentLocationPosition));
				}

				// Keeps the avatar attached to its own lane: the live leg is grown onto the lane's last
				// solid segment exactly as it is on an individual route.
				this.#updateLiveTail();

				return;
			}

			this.mapRef?.addMarkers([this.#createEmployeeListMarker(selfEmployee)]);
		}

		// Puts the own lane's terminal avatar (and the tail below) back onto the server coordinate the
		// route data carries, after the live position is gone. Point updates only: no setState and no
		// reload, so it is safe on an unmount path too.
		#dropLivePositionFromOverview(tail)
		{
			if (this.state.viewMode === VIEW_MODE.TEAM_ROUTES)
			{
				const terminalMarker = this.#teamRoutes?.get(Number(env.userId))?.terminalMarker;
				if (terminalMarker)
				{
					this.mapRef?.addMarkers([terminalMarker]);
				}

				this.#restoreLiveTailBase(tail);

				return;
			}

			if (this.state.viewMode !== VIEW_MODE.EMPLOYEE_LIST)
			{
				return;
			}

			const selfEmployee = this.getEmployeeById(Number(env.userId));
			// A filtered list only holds the employees that match, so the own marker is put back exactly
			// where it is on screen - re-adding a filtered-out employee would add a marker, not move one.
			const isOnMap = selfEmployee
				&& (!this.search?.isActive() || this.search.matchesEmployee(selfEmployee));
			if (isOnMap)
			{
				this.mapRef?.addMarkers([this.#createEmployeeListMarker(selfEmployee)]);
			}
		}

		// The decision itself is a pure function (live-position/desiredLiveState); this only reads the
		// orchestrator's state into its context.
		#liveTrackingContext()
		{
			return {
				isForeground: this.#isForeground,
				isMapReady: this.state.isMapReady === true,
				areTabsActive: this.isBottomTabActive && this.isTopTabActive,
				isWorkdayOpened: this.#isWorkdayOpened(),
				isViewingToday: this.#isViewingToday(),
				viewMode: this.state.viewMode,
				isRouteReady: this.state.routeStatus === ROUTE_STATUS.READY,
				selectedEmployeeId: this.state.selectedEmployeeId,
				selfId: Number(env.userId),
				isAutoCheckInTracking: this.#isAutoCheckInTracking,
				isSearchActive: Boolean(this.search?.isActive()),
				isSelfOnTeamMap: Boolean(this.#teamRoutes?.has(Number(env.userId))),
			};
		}

		#isWorkdayOpened()
		{
			return Boolean(WorkdayState) && this.#workdayState === WorkdayState.OPENED;
		}

		#isViewingOwnTodayRoute()
		{
			return isViewingOwnTodayRoute(this.#liveTrackingContext());
		}

		// The own today route is the current screen, drawn or still opening. The geoposition session
		// follows this one, so an open never stops and restarts it; everything that renders follows
		// #isViewingOwnTodayRoute instead.
		#isOwnTodayRouteSelected()
		{
			return isOwnTodayRouteSelected(this.#liveTrackingContext());
		}

		// True when the own today route is the current screen AND a live position exists - i.e. the
		// terminal check-in is demoted to an ordinary route point (.marker-point-circle), the avatar sits
		// on the "you are here" overlay marker, and the live tail is drawn. The route counts while it is
		// being drawn too: its very first render has to hand the avatar over to the overlay, or the
		// terminal one appears on the server coordinate and the tapped marker jumps aside.
		#isOwnLiveRouteActive()
		{
			return this.#isOwnTodayRouteSelected() && this.#currentLocationPosition !== null;
		}

		#subscribeToCurrentLocation()
		{
			if (this.#currentLocationSubscribed)
			{
				return;
			}

			this.#currentLocationSubscribed = true;
			CurrentLocation.getInstance().subscribe(this.#onCurrentLocationChange);
		}

		// Gives up the screen's share of the shared geoposition source and nothing else. What is on the
		// map stays exactly as it was drawn - the marker, the live tail, the route built around them.
		// This alone is what going into the background costs: the session must not be held there, but
		// the scene behind the app switcher has no reason to move, and the position it stands on is
		// answered for again by the recompute that runs on the way back.
		#releaseCurrentLocation()
		{
			if (!this.#currentLocationSubscribed)
			{
				return;
			}

			this.#currentLocationSubscribed = false;
			CurrentLocation.getInstance().unsubscribe(this.#onCurrentLocationChange);
		}

		// Undraws everything the live position stands for: the "you are here" overlay, the live tail and
		// the terminal avatar that was handed over to them, and puts the scene back onto the server
		// coordinate. For the cases where the position is no longer the answer to what is on screen at
		// all - a closed workday, another day, another tab, search, someone else's route.
		#forgetLivePosition()
		{
			if (this.#currentLocationPosition === null)
			{
				return;
			}

			const drawnTail = this.#liveTailDrawn ? this.#liveTail : null;
			this.#currentLocationPosition = null;
			this.#currentLocationFixTime = null;
			this.#hideCurrentLocationMarker();
			this.#liveTail = null;
			this.#liveTailDrawn = false;

			// The live position was grown onto the last solid segment (route-main-<n>); the clean
			// redraw below rebuilds that segment from the server track, dropping the live tip.
			if (this.#isViewingOwnTodayRoute())
			{
				this.#redrawOpenRoute();

				return;
			}

			this.#dropLivePositionFromOverview(drawnTail);
		}

		/**
		 * True while the live overlay would stand on the route's only marker: the day has not moved
		 * anywhere yet (one check-in, one track vertex) and the current position is still inside the
		 * endpoint coincidence radius. Recomputed on every position tick, so a step out of the radius
		 * brings the avatar back and a step in hides it again.
		 */
		#isLiveMarkerOnSoleRoutePoint()
		{
			const point = this.#soleRoutePoint;
			const position = this.#currentLocationPosition;
			if (!point || !position)
			{
				return false;
			}

			return Geo.isWithinRadius(point[0], point[1], position.latitude, position.longitude, COINCIDE_METERS);
		}

		#renderCurrentLocationMarker()
		{
			if (!this.#currentLocationPosition)
			{
				return;
			}

			// The route point wins the overlap: the avatar would cover the sole route marker whole (see
			// soleRoutePoint in route-assets), so the route shows just its own marker until the user moves.
			if (this.#isLiveMarkerOnSoleRoutePoint())
			{
				this.#hideCurrentLocationMarker();

				return;
			}

			const selfEmployee = this.getEmployeeById(Number(env.userId));
			if (!selfEmployee)
			{
				return;
			}

			this.mapRenderer.renderCurrentLocation(selfEmployee, this.#currentLocationPosition);
			this.#currentLocationMarkerDrawn = true;
			this.#frameLivePositionOnOpen();
		}

		#hideCurrentLocationMarker()
		{
			if (!this.#currentLocationMarkerDrawn)
			{
				return;
			}

			this.#currentLocationMarkerDrawn = false;
			this.mapRenderer.removeCurrentLocationMarker();
		}

		/**
		 * Completes the frame of the route that was just opened with the live "you are here" overlay, the
		 * first time that overlay is actually drawn. The open fits the camera on the route track alone -
		 * the overlay goes up after the fit, on the READY callback or on the first fix - so a route that
		 * has not moved anywhere yet frames a single vertex at the maximum zoom and leaves the overlay far
		 * outside the screen. While the overlay stands on the sole route point it is not drawn at all
		 * (#renderCurrentLocationMarker), so nothing is reframed until the user steps away from it.
		 *
		 * Runs once per open: a position that is already framed (every ordinary route, where the overlay
		 * sits on the trajectory) and every later tick leave the camera alone.
		 */
		#frameLivePositionOnOpen()
		{
			const frame = this.#openRouteFrame;
			if (!frame)
			{
				return;
			}

			this.#openRouteFrame = null;

			const { latitude, longitude } = this.#currentLocationPosition;
			const extendedFrame = extendBoundsWithPoint(frame, [latitude, longitude]);
			if (!extendedFrame)
			{
				return;
			}

			this.mapRef?.updateSettings({ fitBoundsPadding: BoundsPaddingToFit.ROUTE });
			this.#fitMapBounds(extendedFrame, this.#fitOptions(BoundsPaddingToFit.ROUTE));
		}

		/**
		 * Grows the live tail onto the LAST SOLID segment of the main line: re-adds its
		 * background/main layers with the segment's base vertices plus the current position as the
		 * final vertex. Folding the live position into the same feature (instead of a separate
		 * 2-point tail) makes the former tail/line junction an inner vertex, so the engine's round
		 * line-join closes the bend and no micro-gap remains. Re-adding an existing layer id replaces
		 * it in place (no cluster rebuild), so the base segment keeps its z-order and the rest of the
		 * route is untouched. The full route rebuild stays the source of truth - it overwrites this
		 * segment from the server track on the next refresh. No-op without a live position or a
		 * live-tail attachment.
		 *
		 * On a route that has not moved anywhere yet the attachment is the sole route point (see
		 * soleTailAnchor in route-assets), so this draws the whole connector. It is dropped while the
		 * overlay marker itself is hidden - there is nothing left to join it to.
		 */
		#updateLiveTail()
		{
			const position = this.#currentLocationPosition;
			const tail = this.#liveTail;
			if (!position || !tail)
			{
				return;
			}

			if (this.#isLiveMarkerOnSoleRoutePoint())
			{
				this.#hideLiveTail(tail);

				return;
			}

			this.mapRef?.addLayers(this.#liveTailLayers(tail, withLiveTailPoint(tail.basePoints, position)));
			this.#liveTailDrawn = true;
		}

		#liveTailLayers(tail, points)
		{
			return buildLiveTailLayers(tail, points, {
				backgroundStyle: this.routeConfig.backgroundLayer,
				mainStyle: this.routeConfig.mainLayer,
			});
		}

		// Rewinds a drawn tail to the geometry it was attached to, so the line ends at the last server point
		// again. A degenerate attachment (the sole route point, whose layer pair is free) has no line of
		// its own to keep, so it is removed outright.
		#restoreLiveTailBase(tail)
		{
			if (!tail)
			{
				return;
			}

			if (tail.basePoints.length < 2)
			{
				this.mapRef?.removeLayers([tail.backgroundLayerId, tail.mainLayerId].filter(Boolean));

				return;
			}

			this.mapRef?.addLayers(this.#liveTailLayers(tail, tail.basePoints));
		}

		#hideLiveTail(tail)
		{
			if (!this.#liveTailDrawn)
			{
				return;
			}

			this.#liveTailDrawn = false;
			this.mapRef?.removeLayers([tail.backgroundLayerId, tail.mainLayerId].filter(Boolean));
		}

		renderWorktimePill()
		{
			if (!WorkDayPill)
			{
				return null;
			}

			return View(
				{
					testId: this.getTestId('worktime-pill'),
					style: {
						position: 'absolute',
						top: Indent.XL3.toNumber(),
						right: Indent.XL3.toNumber(),
						alignItems: 'flex-start',
					},
				},
				WorkDayPill({}),
			);
		}

		#releaseBottomButtonRefs()
		{
			this.checkInsButtonRef = null;
			this.addCheckInButtonRef = null;
		}

		renderBottomButtons()
		{
			const { viewMode, selectedEmployeeId, routeStatus } = this.state;
			const isRouteView = viewMode === VIEW_MODE.EMPLOYEE_ROUTE;

			let leftButton = null;
			if (isRouteView && selectedEmployeeId && routeStatus === ROUTE_STATUS.READY)
			{
				leftButton = this.renderCheckInsButton(selectedEmployeeId);
			}

			if (!leftButton)
			{
				this.checkInsButtonRef = null;
			}

			const isAddCheckInButtonRendered = !this.dateFilter || this.dateFilter.isTodaySelected();
			const rightBottomButton = isAddCheckInButtonRendered
				? this.renderAddCheckInButton()
				: this.renderDateButton();

			if (!isAddCheckInButtonRendered)
			{
				this.addCheckInButtonRef = null;
			}

			if (!leftButton && !rightBottomButton)
			{
				return null;
			}

			const children = [];
			if (leftButton && rightBottomButton)
			{
				children.push(leftButton, rightBottomButton);
			}
			else if (rightBottomButton)
			{
				children.push(View({ style: { flex: 1 } }), rightBottomButton);
			}
			else if (leftButton)
			{
				children.push(leftButton);
			}

			return View(
				{
					testId: this.getTestId('bottom-buttons'),
					style: {
						position: 'absolute',
						left: Indent.XL3.toNumber(),
						right: Indent.XL3.toNumber(),
						bottom: Indent.XL3.toNumber(),
						flexDirection: 'row',
						justifyContent: 'space-between',
						alignItems: 'flex-end',
					},
				},
				...children,
			);
		}

		renderCheckInsButton(selectedEmployeeId)
		{
			const selectedEmployee = this.getEmployeeById(selectedEmployeeId);
			if (!selectedEmployee)
			{
				return null;
			}

			const { avatar, name, lastCheckIn } = selectedEmployee;
			const openMarkers = this.#openRouteData?.employee?.id === selectedEmployeeId
				? this.#openRouteData.markers
				: null;
			const checkInsCount = countSignificantEvents(openMarkers);

			return View(
				{
					ref: (ref) => {
						this.checkInsButtonRef = ref;
					},
					testId: this.getTestId('check-ins-button'),
					style: {
						overflow: 'visible',
						paddingTop: 4,
						paddingRight: 3,
						flexShrink: 0,
					},
				},
				View(
					{
						style: {
							position: 'relative',
							flexDirection: 'row',
							alignItems: 'center',
							overflow: 'visible',
							height: BOTTOM_BUTTON_HEIGHT,
							paddingHorizontal: Indent.XL.toNumber(),
							borderRadius: Component.popupCorner.toNumber(),
							borderWidth: 1,
							borderColor: Color.base7.toHex(),
							backgroundColor: Color.bgContentPrimary.toHex(),
						},
						onClick: () => this.#onCheckInsButtonClick(null, selectedEmployeeId),
					},
					Avatar({
						testId: this.getTestId('check-ins-button-avatar'),
						size: BOTTOM_BUTTON_AVATAR_SIZE,
						uri: avatar,
						name,
						entityType: AvatarEntityType.USER,
						withRedux: false,
						style: {
							marginRight: Indent.M.toNumber(),
						},
					}),
					View(
						{
							style: {
								flexDirection: 'column',
								flexShrink: 1,
							},
						},
						View(
							{
								style: {
									flexDirection: 'row',
									alignItems: 'center',
									flexShrink: 1,
								},
							},
							BBCodeText({
								text: Loc.getMessage('M_STAFFTRACK_CHECKIN_SHIFTS_CHECKINS').replace(
									'#CHECKINS_COUNT#',
									`[COLOR=${Color.base3.toHex()}][SIZE=14]${checkInsCount}[/SIZE][/COLOR]`,
								),
								size: 3,
								color: Color.base1,
								numberOfLines: 1,
								ellipsize: 'end',
								style: {
									flexShrink: 1,
								},
							}),
							IconView({
								icon: Icon.CHEVRON_TO_THE_RIGHT,
								color: Color.base2,
								size: 20,
							}),
						),
						BBCodeText({
							text: Loc.getMessage('M_STAFFTRACK_CHECKIN_SHIFTS_LAST').replace(
								'#TIME#',
								`[COLOR=${Color.base2.toHex()}][SIZE=14]${lastCheckIn.time}[/SIZE][/COLOR]`,
							),
							size: 6,
							color: Color.base3,
							numberOfLines: 1,
							ellipsize: 'end',
						}),
					),
				),
				Shadow(
					{
						radius: 1,
						color: Color.base7.toHex(),
						offset: { x: -1, y: 1 },
						style: {
							position: 'absolute',
							top: 0,
							right: 0,
							zIndex: 3,
							borderRadius: BadgeButtonSize.XL / 2,
						},
					},
					BadgeButton({
						testId: this.getTestId('close'),
						icon: Icon.CROSS,
						design: BadgeButtonDesign.LIGHT,
						size: BadgeButtonSize.XL,
						stroke: false,
						onClick: this.onCheckInsButtonClose,
					}),
				),
			);
		}

		// Open the timeline scrolled to the event, immediately center the map on that point
		// within the visible (not covered by the sheet) area, and highlight its marker (stage 4).
		openTimelineAtEvent(eventId, employeeId)
		{
			const { parentWidget } = this.props;

			const sheet = TimelineBottomSheet.open({
				userId: employeeId,
				timestamp: this.dateFilter.getSelectedTimestamp(),
				isToday: this.dateFilter.isTodaySelected(),
				widget: parentWidget,
				selectedItemId: eventId,
				onChatClick: this.#handleChatClick,
				// Timeline tap: keep the sheet open, only center the map.
				onEventTap: (tappedEventId) => this.centerMapOnEvent(tappedEventId),
			});

			this.centerMapOnEvent(eventId);

			return sheet;
		}

		// Animate the map to center the event in the visible (above the sheet) map area and
		// highlight its marker. Called only while the timeline sheet is open.
		centerMapOnEvent(eventId)
		{
			const coords = this.#resolveEventCoords(eventId);
			if (!coords)
			{
				return;
			}

			this.#setActiveEvent(eventId);
			// The sheet covers the bottom half of the map. Shift the point UP by half the
			// sheet height via offset (a one-off pixel shift) so it ends up centered in the
			// visible area. IMPORTANT: offset, NOT padding: easeTo padding is sticky (kept as
			// map state) and broke the subsequent fitToLayers.
			// Do NOT set duration: the engine uses ANIMATION_CONFIG (~700ms).
			this.#fitMapBounds([coords], {
				animate: true,
				maxZoom: 16,
				offset: [0, -Math.round(Math.max(0, getTimelineSheetHeight() - MAP_BOTTOM_CHROME) / 2)],
			});
		}

		#resolveEventCoords(eventId)
		{
			return this.eventCoordsById?.[String(eventId)] ?? null;
		}

		// Highlight the active event: redraw its marker with data.active (enlarge + halo) and
		// reset the previous one to normal. Icons support active (stage 3).
		#setActiveEvent(eventId)
		{
			const targetMarker = (eventId === null || eventId === undefined)
				? null
				: (this.eventMarkerById?.[String(eventId)] ?? null);
			const targetId = targetMarker ? targetMarker.id : null;

			if (this.activeEventMarkerId === targetId)
			{
				return;
			}

			if (this.activeEventMarkerId)
			{
				const prev = Object.values(this.eventMarkerById ?? {})
					.find((marker) => marker.id === this.activeEventMarkerId);
				if (prev)
				{
					this.mapRef?.addMarkers([this.#markerWithActive(prev, false)]);
				}
			}

			if (targetMarker)
			{
				this.mapRef?.addMarkers([this.#markerWithActive(targetMarker, true)]);
			}

			this.activeEventMarkerId = targetId;
		}

		#markerWithActive(marker, active)
		{
			return {
				id: marker.id,
				config: {
					...marker.config,
					markerIcon: {
						type: marker.config.markerIcon.type,
						data: { ...marker.config.markerIcon.data, active },
					},
				},
			};
		}

		#onCheckInsButtonClick = async (markerId, employeeId) => {
			const selectedItemId = getCheckInIdFromMarker(markerId);

			return this.openTimelineAtEvent(selectedItemId, employeeId);
		};

		#handleChatClick = (dialogParams) => {
			DialogOpener.open(dialogParams);
		};

		onCheckInsButtonClose = () => {
			// A trajectory opened from the team command view returns to the team (MICRO-04): replay from
			// the #teamRoutes cache, no reload and no date change. #isolatedEmployeeId marks that state.
			if (this.#isolatedEmployeeId !== null && this.#teamRoutes && this.#teamRoutes.size > 0)
			{
				this.#returnToTeamFromEmployee();

				return;
			}

			if (this.search?.isActive())
			{
				this.#showFilteredEmployees();
			}
			else
			{
				this.showEmployeeList(false);
			}
		};

		shouldShowSearchEmptyState()
		{
			return this.state.isSearchResultEmpty
				|| (this.dateFilter?.isActive() && !Type.isArrayFilled(this.employees));
		}

		renderDateButton()
		{
			return View(
				{
					style: {
						overflow: 'visible',
						paddingTop: 4,
						paddingRight: 3,
						flexShrink: 1,
						marginLeft: Indent.XL.toNumber(),
					},
				},
				View(
					{
						testId: this.getTestId('date-button'),
						style: {
							position: 'relative',
							flexDirection: 'row',
							alignItems: 'center',
							height: BOTTOM_BUTTON_HEIGHT,
							paddingLeft: Indent.XL.toNumber(),
							paddingRight: Indent.XL3.toNumber(),
							borderRadius: Component.popupCorner.toNumber(),
							borderWidth: 1,
							borderColor: Color.base7.toHex(),
							backgroundColor: Color.bgContentPrimary.toHex(),
							flexShrink: 1,
						},
						onClick: () => this.dateFilter?.openPicker(),
					},
					IconView({
						icon: Icon.CALENDAR_WITH_SLOTS,
						color: Color.accentMainPrimary,
						size: 26,
					}),
					Text3({
						text: this.dateFilter.getFormattedSelectedDate(),
						accent: true,
						color: Color.base1,
						numberOfLines: 1,
						ellipsize: 'end',
						style: {
							marginLeft: Indent.M.toNumber(),
							flexShrink: 1,
						},
					}),
				),
				Shadow(
					{
						radius: 1,
						color: Color.base7.toHex(),
						offset: { x: -1, y: 1 },
						style: {
							position: 'absolute',
							top: 0,
							right: 0,
							borderRadius: BadgeButtonSize.XL / 2,
						},
					},
					BadgeButton({
						testId: this.getTestId('date-close'),
						icon: Icon.CROSS,
						design: BadgeButtonDesign.LIGHT,
						size: BadgeButtonSize.XL,
						stroke: false,
						onClick: () => this.dateFilter.reset(),
					}),
				),
			);
		}

		renderAddCheckInButton()
		{
			return View(
				{
					ref: (ref) => {
						this.addCheckInButtonRef = ref;
						this.#tryRunAhaMoments();
					},
					style: {
						flexShrink: 1,
						marginLeft: Indent.XL.toNumber(),
					},
				},
				View(
					{
						testId: this.getTestId('add-checkin'),
						style: {
							position: 'relative',
							flexDirection: 'row',
							alignItems: 'center',
							height: BOTTOM_BUTTON_HEIGHT,
							paddingLeft: Indent.XL.toNumber(),
							paddingRight: Indent.XL3.toNumber(),
							borderRadius: Component.popupCorner.toNumber(),
							backgroundColor: Color.accentMainPrimary.toHex(),
							flexShrink: 1,
						},
						onClick: () => CheckInForm.openInBottomSheet({
							parentWidget: this.props.parentWidget,
							onCheckInAdded: this.#onManualCheckInAdded,
							shouldShowSuccessToast: false,
						}),
					},
					IconView({
						icon: Icon.LOCATION_PLUS,
						color: Color.baseWhiteFixed,
						size: 32,
					}),
					Text2({
						text: Loc.getMessage('M_STAFFTRACK_CHECKIN_SHIFTS_CHECKIN'),
						accent: true,
						color: Color.baseWhiteFixed,
						numberOfLines: 1,
						ellipsize: 'end',
						style: {
							marginLeft: Indent.M.toNumber(),
							flexShrink: 1,
						},
					}),
				),
			);
		}

		getEmployeeById(employeeId)
		{
			return this.employees.find((employee) => employee.id === employeeId) || null;
		}
	}

	Content.defaultProps = {
		preloadData: {},
	};

	Content.propTypes = {
		preloadData: PropTypes.object.isRequired,
		parentWidget: PropTypes.object.isRequired,
		tabsWidget: PropTypes.object.isRequired,
	};

	module.exports = {
		Content: (props) => new Content(props),
	};
});
