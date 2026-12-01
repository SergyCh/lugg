/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content', (require, exports, module) => {
	const { Map: MapView, EventType, CommandType } = require('layout/ui/map');
	const AppTheme = require('apptheme');
	const { AhaMomentsOrchestrator, AhaRunResult, AhaRunMode } = require('stafftrack/check-in-v3/aha-moments');
	const { Indent, Color, Component } = require('tokens');
	const { IconView, Icon } = require('ui-system/blocks/icon');
	const { BadgeButton, BadgeButtonDesign, BadgeButtonSize } = require('ui-system/blocks/badges/button');
	const { Avatar, AvatarEntityType } = require('ui-system/blocks/avatar');
	const { Text2, Text3 } = require('ui-system/typography/text');
	const { BBCodeText } = require('ui-system/typography/bbcodetext');
	const { Loc } = require('loc');
	const { PropTypes } = require('utils/validation');
	const { createTestIdGenerator } = require('utils/test');
	const { MarkerType } = require('stafftrack/layout/check-in-v3/marker-type');
	const { MarkerKind } = require('stafftrack/check-in-v3/enums');
	const {
		TimelineBottomSheet,
		getTimelineSheetHeight,
		STAY_VERDICT_EVENT,
	} = require('stafftrack/check-in-v3/timeline');
	const {
		ClusterEmployeesBox,
		CLUSTER_EMPLOYEES_SHEET_HEIGHT,
	} = require('stafftrack/check-in-v3/cluster-employees');
	const { PresenceStore, PresenceWidget } = require('stafftrack/check-in-v3/presence');
	const {
		buildRoutePoints,
		nextStayVerdict,
		RoutePointKind,
		StayVerdict,
		COINCIDE_METERS,
		LIVE_ROUTE_POINT_ID,
	} = require('stafftrack/check-in-v3/significant-events');
	const { CheckInForm } = require('stafftrack/layout/check-in-v3/form');
	const { DisabledCheckInView } = require('stafftrack/layout/check-in-v3/disabled-view');
	const { DisabledGeoView } = require('stafftrack/layout/check-in-v3/disabled-geo-view');
	const {
		GeoUnavailableView,
		GeoUnavailableReason,
	} = require('stafftrack/layout/check-in-v3/geo-unavailable-view');
	const { UnsupportedMapView } = require('stafftrack/layout/check-in-v3/unsupported-map-view');
	const { GeoEncryptionUnavailableView } = require('stafftrack/layout/check-in-v3/geo-encryption-unavailable-view');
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
	const { SearchEmptyState } = require('stafftrack/layout/check-in-v3/search-empty-state');
	const { DateFilter } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/date-filter');
	const { getMapData, getEmployeeRoute } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/api');
	const {
		isEmployeeMarker,
		getEmployeeIdFromCheckInMarker,
		getCheckInIdFromMarker,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/marker-ids');
	const { buildRouteAssets, POINT_STALE_THRESHOLD_SEC } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-assets');
	const {
		DEFAULT_GAP_THRESHOLD_SEC,
		DEFAULT_GAP_DISTANCE_METERS,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-segmenter');
	// Palette indexing A - positional: first free color per lane. Intentional divergence; do not unify.
	const { pickUnusedColor } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/employee-palette');
	const { computeFanoutReport } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-fanout');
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
		applyLivePoint,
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
		latestLivePoint,
		LIVE_STATE,
		shouldApplyOneShotFix,
		timelineLivePosition,
		withAnimatedMove,
		withLiveTerminalPosition,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/live-position');
	const {
		appendLivePathFix,
		buildLiveTailBridgeLayer,
		buildLiveTailGrowthLayers,
		buildLiveTailLayers,
		buildTeamLaneLiveTail,
		clipObservedToFresh,
		isLiveTailBridged,
		liveTailGrowth,
		splitLiveTailAtBridge,
		withLiveTailPoint,
		LIVE_PATH_GAP_METERS,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/live-tail');
	const {
		livePathUncovered,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/live-path-coverage');
	const {
		boundLivePath,
		livePathRecordKey,
		readLivePath,
		writeLivePath,
		flushLivePath,
		clearLivePath,
		MAX_POINT_AGE_SEC: LIVE_PATH_BUFFER_MAX_AGE_SEC,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/live-path-store');
	const {
		smoothPath,
		SPEED_CHORD_SEC,
		MAX_WINDOW_SEC: SMOOTH_MAX_WINDOW_SEC,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/path-smoothing');

	/**
	 * The age at which a growing smooth has settled a vertex for good: both the median window and the
	 * speed chord have closed behind it (their halves - the gate smoothPath holds raw vertices by), and
	 * from then on its smoothed point is a pure function of raw vertices no append can reach.
	 */
	const SMOOTH_SETTLED_AGE_SEC = Math.max(SMOOTH_MAX_WINDOW_SEC, SPEED_CHORD_SEC) / 2;

	/**
	 * How far behind the settled boundary a re-smooth must begin so that every vertex it recomputes sees
	 * the whole of its window and its speed chord: half of each, plus a second against the edge.
	 */
	const SMOOTH_REACH_SEC = ((SMOOTH_MAX_WINDOW_SEC + SPEED_CHORD_SEC) / 2) + 1;
	const { selectMapPush } = require('stafftrack/check-in-v3/check-in-push');
	const { buildClusterFocus } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/cluster-focus');
	const { buildFitToMe } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/fit-to-me');
	const {
		metresPerPixel,
		stackRadiusMeters,
		zoomToFrame,
		widestPairMeters,
		MAX_MAP_ZOOM,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/stack-zoom');
	const { distanceMeters } = require('stafftrack/check-in-v3/geo-distance');
	const {
		getLocationPermissionPopupState,
	} = require('stafftrack/check-in-v3/location-permission-popup/api');
	const {
		LOCATION_PERMISSION_GRANTED_EVENT,
		LOCATION_PERMISSION_GRANTED_REMEMBERED,
	} = require('stafftrack/check-in-v3/location-permission-popup/const');
	const { showAccessHintIfDue, AccessHintResult } = require('stafftrack/geo-access');
	const { Tourist } = require('tourist');
	const { createRenderGeneration } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/render-generation');
	const { PerfPoint } = require('debug/prism');
	const { MemoryStorage } = require('native/memorystore');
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
	const {
		countOpenRouteCheckIns,
		isPendingOwnManualCheckIn,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/open-route-check-ins-count');
	const {
		project,
		toSelfCheckInEntry,
		SHIFT_BOUND_UNKNOWN,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/own-track-projection');
	const {
		needsRouteRefresh,
		workdayChangeNeedsRouteRefresh,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-refresh-policy');
	const { readOutbox, OUTBOX_CHANGED_EVENT } = require('stafftrack/check-in-v3/outbox');
	const { MAX_POINT_AGE_SEC } = require('stafftrack/check-in-v3/auto-check-in/const');
	const { selectCheckInEntities } = require('stafftrack/statemanager/redux/slices/check-in/selector');
	const { usersUpserted, usersSelector } = require('statemanager/redux/slices/users');
	const { batchActions } = require('statemanager/redux/batched-actions');
	const {
		CheckInV3Analytics,
		DrawerOpenSectionEnum,
		DrawerOpenElementEnum,
		CheckinSentElementEnum,
	} = require('stafftrack/check-in-v3/analytics');
	let WorkDayPill = null;
	let subscribeToWorkDayState = null;
	let WorkdayState = null;
	// The current record of the working day, off the very slice the pill and the preload of this tab
	// already stand on. It is read where it is needed rather than followed: the screen is subscribed to
	// that state anyway, and the projection is recomputed on every render.
	let selectWorktimeRecord = null;
	let selectWorkdayState = null;
	let selectIsLoaded = null;
	try
	{
		const workdayPill = require('timeman/workday-pill');
		WorkDayPill = workdayPill.WorkDayPill;
		subscribeToWorkDayState = workdayPill.subscribeToWorkDayState;
		WorkdayState = workdayPill.WorkdayState;

		const worktimeSlice = require('timeman/statemanager/redux/slices/worktime');
		selectWorktimeRecord = worktimeSlice.selectRecord;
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

	// The route line's own thickness and the white kant on each side of it.
	const ROUTE_LINE_WEIGHT = 6;
	const ROUTE_LINE_KANT = 2;

	// Route appearance: opened by a tap, the day is delivered as choreography - the camera flies
	// to the frame, the dots fall onto the map (the page holds them from the add and drops them on
	// command, the intro's own mechanics), and the line grows out of the day's start, segment by
	// segment, bridges included, each one's pace set by its share of the day's length.
	const ROUTE_APPEAR_FIT_WAIT_MS = 750;
	const ROUTE_APPEAR_DROP_SETTLE_MS = 220;
	const ROUTE_APPEAR_GROW_TOTAL_MS = 1400;
	const ROUTE_APPEAR_MIN_SEGMENT_MS = 120;

	// A person picked in the presence list is found on the map before their day opens: the camera flies onto
	// the marker wearing the loader, and the day waits for it to land. The flight is the one the appear above
	// waits out, so the wait is the same - MapLibre eases for 700 ms, Leaflet flies for 500.
	const PICKED_MARKER_FLIGHT_MS = 750;
	// The page reports the zoom the engine settled at, and the end of an ease is the zoom it was asked for up to the
	// rounding of the steps of the ease.
	const SETTLED_ZOOM_EPSILON = 1e-6;

	/**
	 * Whether a fit of the camera to this frame is sure to stop under this zoom, whatever the insets of the fit and
	 * however the map is turned: at that zoom the frame, turned its narrowest way, is wider than the screen along its
	 * longer side - a box turned any way spans at least the root mean square of its sides - and by a zoom step more,
	 * for a tilted map and for the metres of a degree read at the middle of the frame.
	 *
	 * @param {?Array<[number, number]>} corners the south-west and the north-east corners of the frame
	 * @param {number} zoom
	 * @returns {boolean}
	 */
	const isFramedBelowZoom = (corners, zoom) => {
		const screen = (typeof device === 'undefined' ? null : device)?.screen;
		const screenSide = Math.max(screen?.width, screen?.height);
		if (!Array.isArray(corners) || !Number.isFinite(screenSide) || screenSide <= 0)
		{
			return false;
		}

		const [[south, west], [north, east]] = corners;
		const middleLat = (south + north) / 2;
		const width = distanceMeters([middleLat, west], [middleLat, east]);
		const height = distanceMeters([south, west], [north, west]);
		const extentPx = Math.sqrt(((width ** 2) + (height ** 2)) / 2) / metresPerPixel(zoom, middleLat);

		return Number.isFinite(extentPx) && extentPx > 2 * screenSide;
	};

	// A map from an older mobile module has none of the hold commands, and the modules are updated independently:
	// over such a map the page is asked for no hold, and the markers go up at once.
	const IS_MARKER_HOLD_SUPPORTED = Boolean(
		CommandType?.INTRO_REVEAL
		&& CommandType?.MARKERS_HOLD
		&& CommandType?.MARKERS_DROP,
	);

	// The worktime pill's accent states demand the eye: while the day SHOULD have been closed
	// (EXPIRED) or has not begun (NOT_STARTED), a halo of the state's own colour breathes behind the
	// pill and a glance of light sweeps across it every few seconds. All of it is drawn AROUND
	// timeman's pill from here - the pill itself is untouched.
	const PILL_RADIUS = 19; // ChipButtonSize.L: 38 tall, fully rounded
	// How far the halo reaches beyond the pill. It is PADDING of the effect's own box, not negative
	// insets past it: whatever hangs outside the box gets clipped by the native container, which is
	// exactly how the first cut lost its glow's edges.
	const PILL_GLOW_BLEED = 14;
	const PILL_GLOW_BREATH_MS = 1100;
	// The breath's two ends, and they differ by theme for the same reason the pin's halo does. These
	// numbers were tuned against a DARKENED map, where the state colour is the brightest thing around
	// and needs the strength to register at all. A light map gives it near-white to sit on: nothing
	// absorbs it, the halo stops reading as light behind the pill and starts reading as a coloured
	// smear around it, and the pill it is meant to serve gets harder to read rather than easier.
	// Slightly over a third of the strength is where it goes back to being an accent. Read through a
	// function rather than frozen at module load, so a theme change picks it up on the next mount.
	const isLightMap = () => !String(AppTheme.id).includes('dark');
	const pillGlowMin = () => (isLightMap() ? 0.14 : 0.35);
	const pillGlowMax = () => (isLightMap() ? 0.32 : 0.8);
	const PILL_GLANCE_EVERY_MS = 6000;
	const PILL_GLANCE_SWEEP_MS = 650;
	const PILL_GLANCE_WIDTH = 26;
	// Where the sweep ends: safely past the widest pill the states render, so no measuring is needed -
	// the bar simply leaves through the clipped edge.
	const PILL_GLANCE_TRAVEL = 240;

	/**
	 * The halo and the glance around the worktime pill. A component of its own so the screen's
	 * re-renders never touch the running animations (shouldComponentUpdate lets only a colour change
	 * through), and so the timers live and die with exactly this piece of UI.
	 * @extends {LayoutComponent<CheckInV3PillAccentFxProps, CheckInV3PillAccentFxState>}
	 */
	class PillAccentFx extends LayoutComponent
	{
		#haloRef = null;
		#glanceRef = null;
		#glanceTimer = null;
		#isAlive = false;

		/**
		 * @param {CheckInV3PillAccentFxProps} nextProps
		 * @return {boolean}
		 */
		shouldComponentUpdate(nextProps)
		{
			return nextProps.color !== this.props.color;
		}

		componentDidMount()
		{
			this.#isAlive = true;
			this.#breathe(true);
			this.#glanceTimer = setInterval(() => this.#sweep(), PILL_GLANCE_EVERY_MS);
		}

		componentWillUnmount()
		{
			this.#isAlive = false;
			clearInterval(this.#glanceTimer);
			this.#glanceTimer = null;
		}

		/**
		 * @param {boolean} up
		 * @return {void}
		 */
		#breathe(up)
		{
			if (!this.#isAlive)
			{
				return;
			}

			// The ref can lag the mount by a frame; wait it out rather than skip the breath.
			if (!this.#haloRef)
			{
				setTimeout(() => this.#breathe(up), 300);

				return;
			}

			this.#haloRef.animate(
				{ opacity: up ? pillGlowMax() : pillGlowMin(), duration: PILL_GLOW_BREATH_MS },
				() => this.#breathe(!up),
			);
		}

		#sweep()
		{
			if (!this.#isAlive || !this.#glanceRef)
			{
				return;
			}

			this.#glanceRef.animate(
				{ left: PILL_GLANCE_TRAVEL, duration: PILL_GLANCE_SWEEP_MS },
				() => this.#glanceRef?.animate({ left: -PILL_GLANCE_WIDTH, duration: 16 }),
			);
		}

		render()
		{
			const { color } = this.props;

			return View(
				// The bleed is padding of this box: the halo lives INSIDE it and nothing sticks out to
				// be clipped by whoever contains the pill. The caller shifts the pill's anchor by the
				// same amount, so the pill itself stands exactly where it always did.
				{ style: { alignItems: 'flex-start', padding: PILL_GLOW_BLEED } },
				// The halo: stacked translucent rings of the state colour, each a little wider and a
				// little fainter, breathing as one. There is no native blur to lean on, so the softness
				// is a staircase - three steps are where it stops reading as a border. Insets are from
				// the padded box, i.e. each ring reaches (bleed - inset) beyond the pill.
				View(
					{
						ref: (ref) => {
							this.#haloRef = ref;
						},
						clickable: false,
						style: {
							position: 'absolute',
							top: 0,
							left: 0,
							right: 0,
							bottom: 0,
							opacity: pillGlowMin(),
						},
					},
					...[
						{ reach: 12, alpha: 0.18 },
						{ reach: 7, alpha: 0.3 },
						{ reach: 3, alpha: 0.55 },
					].map(({ reach, alpha }) => View({
						clickable: false,
						style: {
							position: 'absolute',
							top: PILL_GLOW_BLEED - reach,
							left: PILL_GLOW_BLEED - reach,
							right: PILL_GLOW_BLEED - reach,
							bottom: PILL_GLOW_BLEED - reach,
							borderRadius: PILL_RADIUS + reach,
							backgroundColor: color,
							opacity: alpha,
						},
					})),
				),
				// The stage: the pill itself with the glance riding over it, clipped to the pill's
				// rounded box so the bar enters and leaves through its edges.
				View(
					{ style: { borderRadius: PILL_RADIUS, overflow: 'hidden' } },
					WorkDayPill({ analytics: this.props.analytics }),
					View({
						ref: (ref) => {
							this.#glanceRef = ref;
						},
						clickable: false,
						style: {
							position: 'absolute',
							top: 0,
							bottom: 0,
							left: -PILL_GLANCE_WIDTH,
							width: PILL_GLANCE_WIDTH,
							backgroundColor: '#ffffff',
							opacity: 0.22,
						},
					}),
				),
			);
		}
	}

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

	const PENDING_OWN_ROUTE_STORAGE_ID = 'stafftrack.check-in';
	const PENDING_OWN_ROUTE_KEY = 'pendingOwnRoute';
	const PENDING_OWN_ROUTE_TTL = 60000;

	const BOTTOM_BUTTON_HEIGHT = 58;
	const BOTTOM_BUTTON_AVATAR_SIZE = 32;

	// Ignore "you are here" marker moves smaller than this: the watch session lets a fix through every
	// WATCH_DISTANCE_FILTER_METERS (10 m of current-location), and the noise of the receiver clears that
	// distance while the user stands still, so smaller shifts would make the marker shake.
	const MIN_MARKER_MOVE_METERS = 5;

	// A fix DECLARING an error worse than this may move the verdict of the end stop toward the EXIT
	// alone. The exit threshold follows the declared error, so such a fix opens it to three times its
	// floor: a reading past even THAT band is a departure being walked, while one inside it is the error
	// looking like the stop and must not reset what the precise fixes have counted or take a called
	// departure back (movesVerdictOutward). Kept out of the verdict whole, a receiver that declares a
	// coarse error for minutes on end (a city plateau of 30-40 m is ordinary) held INSIDE through a real
	// departure - marker and tail suppressed, the way of it kept as one transient tip - until the first
	// precise fix. Measured on the virtual bench: zero false departures with the one-way gate at every
	// threshold tried. The fix is DRAWN like any other either way - the marker, the camera, the observed
	// path all follow it - because a gate on drawing blinds the screen whole for as long as the plateau
	// lasts, which reads as a frozen map. The number is the domain's own definition of an accurate fix
	// (ACTUALIZE_ACCURACY_LIMIT_METERS of check-in-v3/auto-check-in), copied and not imported: the tracker
	// is the write path, and no surface drawing a day carries it in its bundle (see the note on #8 in
	// src/map-thresholds). A fix declaring NO error at all is not turned away - silence about the error is
	// not a claim of a bad one.
	const LIVE_FIX_ACCURACY_LIMIT_METERS = 25;

	// Whether the verdict a fix produced stands farther off the stop than the one it replaces: a departure
	// confirmed once more, or called outright. The one direction a coarse fix may move the verdict in -
	// anything else it produces (a reset of the count, a return onto the stop) reads the inflated band as
	// if it were knowledge, and is left to the precise fixes (#advanceStayVerdict).
	const movesVerdictOutward = (previous, next) => {
		if (next.verdict === StayVerdict.OUTSIDE)
		{
			return previous.verdict !== StayVerdict.OUTSIDE;
		}

		return next.verdict === StayVerdict.INSIDE
			&& previous.verdict === StayVerdict.INSIDE
			&& next.confirmations > previous.confirmations;
	};

	// The verdict of a screen that has judged no fix against the stop yet: nothing to carry, nothing
	// counted, no error remembered. The one state where a single fix decides alone (nextStayVerdict).
	const NO_STAY_VERDICT = Object.freeze({ verdict: null, confirmations: 0, exitAccuracyMeters: null });

	// Bottom map chrome (tab bar + safe area): map viewport is shorter than the screen
	// (~608 of ~844), so the sheet (half screen) covers that much LESS map height. Estimate, tunable.
	const MAP_BOTTOM_CHROME = 84;

	// Street level, for a framing that has nothing to frame and falls back to the own position. Short of
	// the map's ceiling on purpose: that ceiling belongs to the "focus on me" control, which is a request
	// to look as closely as the map can, and this is not one - it only says where the user is.
	const OWN_POSITION_FRAME_MAX_ZOOM = 16;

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

	// The coverage memo before anything has been measured, written out once: four lifecycles put it back -
	// the working day closed, the measuring base changed, the way restored from the buffer, the render let
	// go of - and a field one of them forgot would carry a run measured on another line over a way it never
	// saw.
	const emptyLivePathCoverage = () => ({
		geometry: null,
		length: 0,
		lastFix: null,
		blockedFix: null,
		vertexCount: 0,
		cursor: 0,
		judged: 0,
		judgedFix: null,
		run: null,
	});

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
		RETRY: 'retry',
	};

	const GEO_FAILURE = Object.freeze({
		DENIED: 'denied',
		LOCATION_SERVICE_DISABLED: 'location service disabled',
		POSITION_UNAVAILABLE: 'position unavailable',
	});

	// The button of three dots on the navigation panel, by the id it is registered under there. The
	// hint about the geo access is hung on that id, so the button and the hint name it from one place.
	const MORE_BUTTON_ID = 'shifts-more-button';

	// A view with a footer takes the whole tab: the footer stands at the bottom of the box of the view.
	const STRETCHED_VIEW_STYLE = { flex: 1, alignSelf: 'stretch' };

	// The events a layout widget of a sheet reports its closing with.
	const SHEET_CLOSE_EVENTS = ['onViewHidden', 'onViewRemoved'];

	/**
	 * @extends {LayoutComponent<CheckInV3ContentProps, CheckInV3ContentState>}
	 */
	class Content extends LayoutComponent
	{
		#worktimeUnsubscribe = null;
		#workdayState = null;
		#initialFocusApplied = false;
		// The single show of the hint about the geo access: one attempt in the air at a time, and
		// no attempts at all once it settled either way.
		#accessHintPending = false;
		#accessHintSettled = false;
		#ahaTriggered = false;
		// Whether a run of the tour is on the screen right now. Told apart from #ahaTriggered, which is
		// a latch of the whole session: it stays up long after the tour is done, and the hint about the
		// geo access - the other reader of the single semaphore of the moments - would then be turned
		// away for the rest of the screen's life.
		#isAhaRunInFlight = false;
		#isDeferredGeoStepPending = false;
		#currentLocationSubscribed = false;
		/** @type {{ latitude: number, longitude: number, accuracyMeters?: number|null }|null} */
		#currentLocationPosition = null;
		/**
		 * Native time of the fix the map currently stands on, or null when that fix carried none. It is
		 * what tells an answer about now from one about a moment already drawn (the one-shot gate), and
		 * what the timeline's terminal row is dated by when it stands on the live position.
		 * @type {number | null}
		 */
		#currentLocationFixTime = null;
		/**
		 * When the screen last heard from the receiver - every fix, including the jitter the marker stays
		 * put through. The native time is optional, so it is what dates the position for a reader that has
		 * to tell one fix from the next: dated by the moment of the read instead, one and the same fix
		 * comes out different every time it is read.
		 * @type {number | null}
		 */
		#currentLocationFixSeenAt = null;
		/**
		 * The stop the live fix is judged against - the END route point of the day, restored from the very
		 * points the route is drawn from (#syncStayBase). Its coordinate is RAW: the lane shift of the
		 * fan-out is applied at drawing time, and a metric verdict must not depend on how many colleagues
		 * walked alongside. Null where there is no stop to stand on at all - a route ending on the bare
		 * tip of the track, the employee list, any surface that is not the user's own live route or lane.
		 * @type {CheckInV3StayBase|null}
		 */
		#stayBase = null;
		/**
		 * The last restored stay base, held against the very arrays it was restored from. The walk over the
		 * day it saves is O(markers x track) (markersToEvents counts the gap of every marker over the whole
		 * track) plus a date parsed per marker, and it used to be paid on every accepted fix - one or two a
		 * second in a moving car, where the distance filter of the receiver is ten metres.
		 *
		 * Keyed by IDENTITY, which is what makes the hold safe: the projection is still recomputed on every
		 * call - it has to be, or a point leaving the queue would never come off the map - and it hands the
		 * very same track array back for as long as it holds the very same points (own-track-projection,
		 * holdTrackIdentity). A queue that moved, an answer read back from the server and a point aged out of
		 * the window each give a different array, and there is nothing else the end of the day can change by.
		 * The employee fields are in the key because the END point carries them.
		 *
		 * A property of the ROUTE and not of the live session, so #forgetLivePosition leaves it alone: what
		 * that reset takes away is the verdict, and the stop the day ends at is where it was.
		 * @type {CheckInV3HeldStayBase|null}
		 */
		#heldStayBase = null;
		/**
		 * Whether the employee still stands on #stayBase, carried from one fix to the next. The predicate
		 * is pure (nextStayVerdict of significant-events), so this screen is what holds its state between
		 * fixes and what resets it - two different ways, see #syncStayBase and #forgetLivePosition.
		 * @type {CheckInV3StayVerdictState}
		 */
		#stayVerdict = NO_STAY_VERDICT;
		/**
		 * The verdict as the timeline sheet last heard it. The sheet is told on every CHANGE and not on
		 * every fix: it is state and not news, and a redraw of a row of text per fix would be the map
		 * paying for the sheet's rhythm.
		 * @type {?string}
		 */
		#publishedStayVerdict = null;
		/**
		 * The second the published verdict took its current value. The sheet reads it at mount: a sheet
		 * opened AFTER a departure owes the row the stretch between the server's last number and that
		 * moment, and only this screen remembers when the turn happened.
		 */
		#stayVerdictTurnedAtSec = null;
		/**
		 * Insurance: the open sheet's own receiver, handed over by it at mount and taken back at
		 * unmount. The named bus is not proven to deliver inside one JS context, so the verdict goes both
		 * ways at once; the sheet applies it as state, so twice is the same as once.
		 * TO REMOVE once the bus is confirmed on device: this field, the line beside the publication and
		 * the onStayVerdictReceiver prop below.
		 * @type {?function({ verdict: ?string }): void}
		 */
		#stayVerdictReceiver = null;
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
		 * @type {CheckInV3LiveTail|null}
		 */
		#liveTail = null;
		/** Whether the live tail's layer pair is on the map; gates its removal the same way. */
		#liveTailDrawn = false;
		/**
		 * The geometry the tail was last sent with, and the pair of layers it went into: a growth is measured
		 * against it, so only a line still on the map can be grown by the difference. Written by the sends and
		 * by nothing else - a geometry only the screen knows about would grow a line onto unreceived vertices.
		 * @type {CheckInV3LiveTailSent|null}
		 */
		#liveTailSent = null;
		/**
		 * The way the marker has actually gone, as this screen saw it: every fix of the session, in the order
		 * they arrived. Drawn is the part the server line does not already run along (livePathUncovered), so
		 * the line repeats the movement instead of swinging on a chord.
		 * @type {Array<CheckInV3LivePathFix>}
		 */
		#livePath = [];
		/**
		 * The covered prefix of that path, memoised: the prefix only ever grows against one geometry, so the
		 * measuring walks the new fixes alone instead of the whole path on every tick.
		 *
		 * Held together with what it was measured on, because neither input is stable. The geometry is built
		 * anew by every route render, and the path is reallocated by every fix, restarted over a gap and cut
		 * at its bounds - a length carried across any of those would call an uncovered fix covered, which is
		 * the very way the observed track used to be lost. `lastFix` is the fix the prefix ends on: while it
		 * is still standing at that place, the path in front of it is the path the length was measured on.
		 *
		 * What ends the count is a RUN of fixes the line is silent about, so the memo carries that run
		 * beside the length. A run can still be OPEN - inside the joint noise of the two receivers, waiting
		 * to see whether the way comes back onto the line - and a fix arriving now can close it and move the
		 * answer forward; only a run marked `final` has settled it. `judged` is the first fix nothing has
		 * been decided about yet, which is not the length any more: an open run lies between the two, and
		 * resuming at the length would judge that run over again on every fix.
		 * @type {CheckInV3LivePathCovered}
		 */
		#livePathCovered = emptyLivePathCoverage();
		/**
		 * The settled prefix of the smoothed observed way (#smoothedObservedPoints). Pins itself by element
		 * identity, so no lifecycle reset needs to know about it: any change of the way - the head eaten by
		 * coverage, a cut, a thinning, a day rolled over - changes the elements and drops the memo by itself.
		 * @type {CheckInV3LiveTailSmoothMemo|null}
		 */
		#liveTailSmoothMemo = null;
		/**
		 * The record the path in memory belongs to. The path outlives a single fix and the buffer is keyed
		 * by the day, so without this the two part company at midnight: the context follows the clock into
		 * the new day while the array still holds yesterday, and the first fix past midnight would be
		 * appended to it and the mixture written down as the way of the new day.
		 * @type {?string}
		 */
		#livePathRecord = null;
		/**
		 * The shift the path in memory was walked under (shiftStartSec of the record's binding; null =
		 * no shift). The record key alone carries user and day - a shift closed and reopened the same
		 * day changes THIS mark, and the memory goes the way it goes at midnight.
		 */
		#livePathShiftMark = null;
		/**
		 * The time of the newest observed fix at the moment the stop the day ends at became the base the
		 * verdict is measured against. Fixes up to it are the way that LED to that stop; fixes past it,
		 * while the verdict reads the stop, are drift around it or an excursion out of it and back.
		 *
		 * Moved when the BASE changes and not when the verdict turns, and that is the whole of the rule. A
		 * check-in sent at the end of a drive makes the end of that drive a new stop, so the drive lands
		 * before the mark and is kept. An employee who steps off their stop and comes back changes no base,
		 * so the mark stays where it was and the excursion falls past it - which is what the cut is for.
		 *
		 * A TIME and not an index, because the array under an index does not hold still: the path is
		 * restarted over a gap, thinned at its ceiling and cut at its bounds, and an index carried across
		 * any of those points at the wrong fixes - a mark past a restarted path's length would stop the
		 * cut from firing at all. The time of a fix survives every one of those reshapes.
		 * @type {?number}
		 */
		#livePathStayMarkTimeSec = null;
		/**
		 * Coordinate of the only marker of a route that has not moved anywhere yet (a single check-in on
		 * a one-vertex track), or null for every other route. See #isLiveMarkerOnSoleRoutePoint.
		 * @type {[number, number] | null}
		 */
		#soleRoutePoint = null;
		/**
		 * The open route's terminal last-position avatar as it was BUILT, i.e. on the server coordinate.
		 * It is the marker that stands for where the employee is, so a batch of technical points moves it;
		 * the descriptor kept here is what such a move is built from, every field but the coordinate
		 * included. Null while the route draws none - a closed day ends in a finish flag, the own live
		 * route hands the position to the "you are here" overlay, and an END folded into a stack is drawn
		 * by the stack.
		 * @type {CheckInV3MapMarker|null}
		 */
		#openRouteTerminalMarker = null;
		/**
		 * Corners of the frame the camera was fit to when the current route opened. Held until
		 * #frameLivePositionOnOpen consumes it; null outside an open route.
		 * @type {Array<[number, number]> | null}
		 */
		#openRouteFrame = null;
		/** @type {CheckInV3OpenRouteData|null} */
		#openRouteData = null;
		/** @type {Set<string>} */
		#pendingOwnManualIds = new Set();
		/**
		 * The projected track the open route is currently drawn from. An unchanged projection hands back
		 * the very array it handed back last time (own-track-projection, holdTrackIdentity), so this is
		 * what a redraw asked for by the queue is measured against.
		 * @type {Array<CheckInV3TrackPoint>|null}
		 */
		#drawnOwnRouteTrack = null;
		// The zoom the open route's stacks are grouped for. Null is the geographic ceiling - what every
		// route opens with and what the map drew before a tap could push it in. A tap on a stack that can
		// come apart sets it, and so does the camera settling at a zoom that groups the day otherwise; the
		// markers are regrouped against it, and it goes back to null when a route is opened afresh.
		#stackZoomForRender = null;
		#stackSplitZoomByMarkerId = {};
		#stackMemberCoordsByMarkerId = {};
		/**
		 * The band of grouping radii the open route AS DRAWN holds for - [from, until), handed over with
		 * its assets (route-assets stackRadiusBand). A camera whose radius falls inside it groups the day
		 * exactly the way the map already shows it, and a camera outside it groups the day otherwise;
		 * that is the whole of what #onCameraZoomChanged has to decide. Null until a route is drawn.
		 * @type {?{ from: number, until: number }}
		 */
		#stackRadiusBand = null;
		/**
		 * The report of the camera a flight onto a person picked in the presence list still owes. The page tells
		 * where the camera settled a while after it has, past a debounce of its own, and the day of the person is
		 * framed as soon as the flight has landed: the report of the flight often comes after that, with the zoom
		 * of a camera already on its way onto the whole day, and a regroup for it would take the stacks of the day
		 * apart only to fold them back on the report of the frame. Superseded once the frame of the day is sure to
		 * move the zoom, which then comes in a report of its own; the next report takes it, whichever it is. Null
		 * where no such report is owed.
		 * @type {?{ zoom: number, isSuperseded: boolean }}
		 */
		#flightCameraReport = null;
		/**
		 * First shown view is the primary programmatic open (no preceding tap): it skips the loading
		 * placeholder avatar and reuses the route request prefetched in #init. Every later
		 * #showInitialView (e.g. a date reload) is a plain open.
		 */
		#isInitialViewPending = true;
		#initialRouteEmployeeId = null;
		/** @type {Promise<CheckInV3RouteData|null>|null} */
		#initialRoutePromise = null;
		/**
		 * Team routes prefetched by #init when the primary open lands on the whole-team view, keyed by
		 * employee id. #renderTeamRoutes consumes them once instead of re-issuing the loads, mirroring
		 * the single-route #initialRoutePromise prefetch. Null when the primary open is not the team view.
		 * @type {Map<number, Promise<CheckInV3RouteData|null>>|null}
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
		 * Whether the day was closed when the own single route was last drawn. A closed day paints its whole
		 * line another colour, while a grow hands the engine new geometry for the layers it holds and nothing
		 * else - so a day that closed or resumed since is redrawn clean instead of grown. Null until drawn.
		 * @type {?boolean}
		 */
		#selfRouteDayClosed = null;
		/**
		 * Whether the own single route was last drawn with the live position handed to the overlay. What the
		 * route ends on is drawn by it, so a regroup that finds it changed is no regroup (#regroupOpenRoute).
		 * @type {?boolean}
		 */
		#selfRouteLiveActive = null;
		/**
		 * The check-in markers the open route was last BUILT with, before any path restyled or moved one of
		 * them on the map. A regroup measures the new grouping against these, so it sends only what the
		 * grouping changed.
		 * @type {Array<CheckInV3MapMarker>|null}
		 */
		#selfRouteBuiltMarkers = null;
		/**
		 * The event the user chose on the open route, while its marker wears the outline. The marker alone
		 * cannot carry the choice through a regroup: a stack coming apart hands the event a marker of its own.
		 * @type {?string}
		 */
		#activeEventId = null;
		/**
		 * Per-employee render state of the team map, keyed by employee id. Kept so the map can
		 * isolate one employee and refresh a single route on push without a full reload.
		 * terminalMarker is the lane's last-position avatar as it was BUILT (server coordinate), which
		 * is what the own lane is restored to once the live position goes away; it is null for a lane
		 * folded into a shared FINISH_GROUP icon.
		 * @type {Map<number, CheckInV3TeamRoute>|null}
		 */
		#teamRoutes = null;
		/**
		 * Fan-out cached together with the tracks it was computed from, keyed by lane so the order the caller
		 * built the pairs in does not matter. On a live day the freshness tick redraws the same geometry every
		 * few seconds, so the O(N^2) detection is skipped while the tracks are the same arrays as when cached.
		 * @type {CheckInV3TeamFanout|null}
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
		 * Throttle of the rebuild of the own projection, asked for by the queue of the sender and by the batch
		 * the server confirmed. Borrows the length of the window from the route refresh - two rhythms of one map
		 * would only argue - but keeps its own timer and clock, so neither path can swallow the other's turn.
		 */
		#outboxRebuildTimer = null;
		#outboxRebuildLastAt = 0;
		/**
		 * The rebuild a shrink of the queue is owed when nothing confirms it. A shrink normally reaches the
		 * screen as a change of the slice a moment later, and redrawing on the shrink itself would retract the
		 * tail and snap it back - but a batch the server refused whole, dropped by age or given up on after
		 * terminal refusals puts nothing into the slice at all. Then the only thing that would ever take those
		 * points off the line is the next notice of the queue, and a queue nobody adds to has none.
		 */
		#lateRebuildTimer = null;
		/**
		 * Throttle of the live tail going over the bridge: the tail carries the whole segment it is attached
		 * to, so one send per fix is tens of kilobytes several times a second. Postponed, never dropped - the
		 * marker moves on every fix and followMarker keeps the tip of the line on it.
		 */
		#liveTailTimer = null;
		#liveTailLastAt = 0;
		/**
		 * The reveals of grown markers still on their way. A set rather than a field: a team refresh grows
		 * every lane it touched in one pass, and one field would drop the reveal of all but the last. They
		 * are put out on unmount, so no callback reaches a map that is gone.
		 * @type {Set<number>}
		 */
		#revealMarkerTimers = new Set();
		/**
		 * The timeline sheet on screen, or null when there is none. Held as the token of ONE open: a tap
		 * on a marker in the uncovered half opens the next sheet before the previous one is taken down, so
		 * the close of an older sheet must not report the newer one gone.
		 * @type {Record<string, never>|null}
		 */
		#openTimelineSheet = null;
		// The sheets of the screen other than the timeline one, each held until its layout widget closes.
		#openSheets = new Set();
		/**
		 * The length the queue had when this screen last read it, which is how a queue that grew is told
		 * from one that gave its points to the server. Starts at zero, so the first notice of a session is
		 * answered whatever it says.
		 * @type {number}
		 */
		#lastOutboxSize = 0;
		/**
		 * The queue of the sender as this screen last read it. Reading it goes to the shared storage over
		 * the bridge, synchronously and on the main thread, and a shift of it is up to a megabyte of JSON;
		 * done on every projection that is dozens of times a minute on a live day. The tracker owns the
		 * queue and lives in another JS context, and OUTBOX_CHANGED_EVENT is the whole of what it can tell
		 * this one with - so the record is read there and at mount, and every projection in between works
		 * off this field.
		 * @type {Array<OutboxPoint>}
		 */
		#outboxPoints = [];
		/**
		 * The own projection held for the length of one pass over the team, keyed by the answer it was
		 * laid over. Null outside a pass, and every projection is then computed where it is asked for.
		 * @type {CheckInV3HeldOwnProjection|null}
		 */
		#heldOwnProjection = null;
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
		#mapDataGeneration = createRenderGeneration();
		/** @type {Array<CheckInV3SearchEntity>|null} */
		#selectedMapEntities = null;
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
		#isGeoRetrying = false;
		#presence = null;
		// The inset the worktime pill was last drawn at. The pill is measured against it rather than the state
		// of the day: the pill redraws itself on a change of the day, the halo comes with the next render.
		#pillAnchorInset = Indent.XL3.toNumber();
		#permissionWatchTimer = null;
		#pendingOwnRouteStorage = null;
		#ownRouteAwaitedSince = null;
		static #pendingOwnRouteScreen = null;
		// The intro cover is the stub's (shifts/stub). This screen is under it from the moment the tabs hand
		// it to the stub, and only reports through the run when its day is ready; the cover coming off is
		// what lets the held markers and the tour out (#onIntroChanged).
		#isIntroCoverUp = false;
		#unsubscribeFromIntro = null;
		// Whether the hold on the markers of the current page has been let go of yet (#deliverHeldMarkers).
		#markersDelivered = false;
		// Whether the page of the map has reported in (PAGE_WITH_MAP_LOADED): it takes commands from then
		// on. A reveal asked for before that is kept (#isRevealPending) and sent when it does.
		#isMapPageUp = false;
		#isRevealPending = false;
		// The opening route's delivery (see #playRouteAppear): the token names the run every timer
		// belongs to, so a newer render cancels the choreography mid-flight.
		#routeAppearToken = null;
		#routeAppearTimers = [];

		/**
		 * @param {CheckInV3ContentProps} props
		 */
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				prefix: 'shifts',
			});

			// No alert: the disabled geo view shown instead leads to the settings the same way.
			this.geo = new Geo({ shouldShowAlert: false });
			this.geoStatus = null;
			this.geoFailure = null;
			this.geoPosition = null;

			this.state = {
				isDisabled: this.props.preloadData.isEnabled !== true,
				isGeoEncryptionAvailable: true,
				isGeoDisabled: false,
				geoFailure: null,
				isGeoRetrying: false,
				isLoading: true,
				isSearchResultEmpty: false,
				isTextSearchApplied: false,
				viewMode: VIEW_MODE.EMPLOYEE_LIST,
				selectedEmployeeId: null,
				isMapReady: false,
				routeStatus: ROUTE_STATUS.IDLE,
				isSearchActive: false,
				isFitToMeActive: false,
				isWorkdayStateSettled: !canReadWorkdayState() || isWorkdayStateLoaded(),
			};

			/** @type {MapView|null} */
			this.mapRef = null;

			/** @type {AhaStepTarget} */
			this.mapAhaAnchorRef = null;

			/** @type {AhaStepTarget} */
			this.addCheckInButtonRef = null;

			/** @type {AhaStepTarget} */
			this.checkInsButtonRef = null;

			/** @type {Search|null} */
			this.search = null;

			/** @type {DateFilter|null} */
			this.dateFilter = null;

			this.employees = [];
			this.hasSubordinates = false;
			this.isWesternPortal = true;
			this.checkInRolloutEnabled = {};
			this.subscribedUserIds = [];
			this.isCheckInV3StaffSelectorEnabled = false;
			this.routeTrackPoints = [];
			this.mapRenderer = new CheckInMapRenderer(this);
			try
			{
				this.#pendingOwnRouteStorage = new MemoryStorage(PENDING_OWN_ROUTE_STORAGE_ID);
			}
			catch (error)
			{
				console.error(error);
			}
			this.handleCheckInPush = this.#onCheckInPush.bind(this);
			this.checkInListObserver = null;
			this.#presence = new PresenceWidget({
				store: new PresenceStore(),
				parentWidget: this.props.parentWidget,
				onEmployeeSelect: (employeeId) => this.#openEmployeeFromPresence(employeeId),
				// the popup points at the card over the map, which a sheet or the panel covers
				canOfferAha: () => this.#canOfferPresenceAha(),
			});

			this.routeConfig = {
				// Taken from the segmenter and not written out again: the screen passes them into
				// buildRouteSegments, so a second copy here is the same rule stated twice, and the two
				// drew one pause as a dashed bridge and as a solid line depending on which of them applied.
				gapThresholdSec: DEFAULT_GAP_THRESHOLD_SEC,
				gapDistanceMeters: DEFAULT_GAP_DISTANCE_METERS,
				// The line tells the day's story by colour: it starts in the start disc's green and
				// arrives at the route's own colour, and a CLOSED day is green end to end - the whole
				// path reads as done. Both applied by route-assets to full routes only; the clean
				// command view keeps its per-employee colour and freshness fade.
				dayGradientFromColor: Color.accentMainSuccess.toHex(),
				dayClosedColor: Color.accentMainSuccess.toHex(),
				backgroundLayer: {
					// The kant under the line follows the theme, like every marker kant on this map: white over
					// a light basemap, near-black over a darkened one. It used to be a fixed white, which over
					// the dark theme drew a bright outline around the route - the one thing on the map that got
					// lighter as everything else went dark.
					color: Color.base8.toHex(),
					weight: ROUTE_LINE_WEIGHT + (ROUTE_LINE_KANT * 2),
					opacity: 1,
					lineCap: 'round',
					lineJoin: 'round',
				},
				mainLayer: {
					color: Color.accentMainPrimary.toHex(),
					weight: ROUTE_LINE_WEIGHT,
					opacity: 1,
					lineCap: 'round',
					lineJoin: 'round',
				},
				// A gap bridge spans a stretch where the geo data was lost WHILE MOVING: the app knows the two
				// ends and not the way between them, and the dashes are what says so - the timeline rail breaks
				// in the same places. It stays a touch thinner than the solid line so the two never read as one
				// continuous path.
				dashLayer: {
					color: Color.accentMainPrimary.toHex(),
					weight: ROUTE_LINE_WEIGHT - 1,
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
			// The container of the observed way is claimed at the door, not at the first fix: the store
			// rotates another context's record out on the first touch of a new one (claimContainer), and a
			// screen mounted with geo denied - no fix, no write - would otherwise leave the previous
			// user's trajectory on the device until one finally arrives. The reading itself is discarded:
			// the restore stays lazy on the first accepted fix, and a same-context touch costs one get.
			// Ahead of the workday gate this is a no-op (null context) - the claim is repeated by
			// #settleWorkdayStateGate the moment the identity of the shift is known.
			readLivePath(this.#livePathContext());
			this.#setRightButtons();

			this.#followIntroCover();
			// Views with no day to wait for - a check-in switched off (or a preload that failed, which reads the
			// same) and a device without the map: nothing is going to load behind the cover.
			if (this.state.isDisabled || !Feature.isCheckinMapSupported())
			{
				this.#reportIntroReady();
			}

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
			// The queue of the sender lives in another JS context, so its changes reach the map as an
			// event and nothing more; the queue itself is re-read here. Armed for as long as the screen
			// is mounted rather than from #init, which can run again and would leave a second listener.
			BX.addCustomEvent(OUTBOX_CHANGED_EVENT, this.#onOutboxChanged);
			// After the subscription and not before it: a point written in between is announced to a
			// listener that is already there, so nothing of the queue can slip past both.
			this.#refreshOutboxPoints();
			BX.addCustomEvent(LOCATION_PERMISSION_GRANTED_EVENT, this.#onLocationPermissionGranted);

			this.#subscribeToPendingOwnRoute();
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
			this.#syncPresenceVisibility();
			// The last moment this JS context is known to be alive: the write window may never come due
			// after it, and what it would have carried is the part of the way the server has no points for.
			flushLivePath(this.#livePathContext());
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
			this.#refreshPresenceIfVisible();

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
				// Read before it is overwritten: the field IS the previous state at this point, and the
				// refresh below is the only thing that asks what the state was a moment ago.
				const previousState = this.#workdayState;
				this.#workdayState = widgetState;
				this.#forgetLivePathOnWorkdayClose(widgetState);
				// Any change of the working day may be a change of the SHIFT the path in memory was walked
				// under - a day started over what was walked before it, a shift reopened - and the memory
				// rolls the way it rolls at midnight, ahead of any redraw of the tail.
				this.#rollLivePathOnDayTurn();
				this.#updateMapGrayscale(widgetState);
				this.#updateCurrentLocationTracking();
				this.#refreshRouteOnWorkdayChange(previousState, widgetState);
			});
		}

		/**
		 * The buffer of the observed way goes when the working day is closed, and only then. The route of a
		 * closed day belongs to the server whole: whatever the screen saw of it, the track is what the day
		 * is read back as from here on, and a buffer outliving it would draw the way over its own record.
		 *
		 * The buffer is deliberately NOT dropped where the live position is forgotten. That happens on every
		 * step off the own today route - a colleague's route opened, a past day picked out of the filter -
		 * and the way of the day is still being walked after any of them. Dropping it there would empty the
		 * buffer exactly on leaving the section, which is one of the three ways this feature exists to stop
		 * losing the way by.
		 *
		 * @param {string} widgetState
		 */
		#forgetLivePathOnWorkdayClose(widgetState)
		{
			if (Boolean(WorkdayState) && widgetState === WorkdayState.CLOSED)
			{
				clearLivePath(this.#livePathContext());
				// The memory goes with the store, or the cleared record resurrects: a CLOSED arriving in the
				// background reaches no #forgetLivePosition (the render is kept), so the array would still
				// hold the closed day's way under the same record key - #restoreLivePath would skip the
				// read, and the first fix of a reopened day would write the old trajectory straight back.
				this.#livePath = [];
				this.#livePathCovered = emptyLivePathCoverage();
				this.#livePathStayMarkTimeSec = null;
				this.#livePathRecord = null;
			}
		}

		// The finish of a closed day is drawn from the answer taken under the state of that day, so a day
		// resumed keeps the chequered marker until the route is read back - and nothing else reads it back,
		// the state comes over pull. Through the same limiter as the pushes; #refreshOpenRoute has the last word.
		#refreshRouteOnWorkdayChange(previousState, nextState)
		{
			const needsRefresh = workdayChangeNeedsRouteRefresh({
				previousState,
				nextState,
				isOwnTodayRoute: this.#isOwnTodayRouteSelected(),
			});

			if (needsRefresh)
			{
				this.#scheduleRouteRefresh();
			}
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
			const loaded = isWorkdayStateLoaded();
			if (loaded)
			{
				this.#stopWatchingWorkdayState();
				this.#applyLoadedWorkdayStateToMap();
				// The door-claim the mount deferred: the record is loaded, so the shift is known and the
				// container is claimed under the true identity - another context's record rotates out
				// now, this shift's own is left standing (the reading itself is discarded, as at mount).
				readLivePath(this.#livePathContext());
			}
			else if (this.#workdayStateGateTimer !== null)
			{
				// The fallback fired before the load: the GATE opens - the map cannot grey-wait forever -
				// but the watcher stays up, because the identity of the record is not a thing to open on
				// a guess. The load, however late, comes back here through the subscription and runs the
				// branch above once.
				clearTimeout(this.#workdayStateGateTimer);
				this.#workdayStateGateTimer = null;
			}

			if (this.state.isWorkdayStateSettled)
			{
				return;
			}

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
			this.#stopFollowingIntroCover();
			this.#cancelRouteAppear();
			this.#syncPresenceVisibility();
			this.#unsubscribeFromEvents();
			// Heard until the screen is gone: check-in can be switched off again once switched back on.
			BX.removeCustomEvent('check-in-settings:enabled', this.#onCheckInEnabled);
			BX.removeCustomEvent('check-in-settings:disabled', this.#onCheckInDisabled);
			BX.removeCustomEvent('onTabsSelected', this.#onBottomTabSelected);
			BX.removeCustomEvent('stafftrack.check-in-v2.tabs:onTabSelected', this.#onTopTabSelected);
			// The app-state handlers outlive every other teardown of this screen (a disabled check-in
			// unsubscribes the rest), so they are dropped here and nowhere else.
			BX.removeCustomEvent('onAppPaused', this.#onAppPaused);
			BX.removeCustomEvent('onAppActive', this.#onAppActive);
			BX.removeCustomEvent(OUTBOX_CHANGED_EVENT, this.#onOutboxChanged);
			BX.removeCustomEvent(LOCATION_PERMISSION_GRANTED_EVENT, this.#onLocationPermissionGranted);
			this.#releasePendingOwnRoute();
			this.#clearOutboxRebuildTimer();
			this.#clearLateRebuildTimer();
			this.#clearLiveTailTimer();
			this.#clearRevealMarkerTimers();
			// The window of the buffer is closed here for the same reason it is closed on a backgrounding:
			// this is the last moment the screen is known to be alive. Left to its timer, the write would
			// be inherited by whichever screen is built next - the store holds one window at a time - and
			// the fixes of this one would be replaced by its path under the same key, unwritten. Leaving
			// the section would then still lose the last stretch of the way.
			flushLivePath(this.#livePathContext());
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
			BX.removeCustomEvent('onPullEvent-stafftrack', this.handleCheckInPush);
			unsubscribeFromCheckInPullEvents();
			this.checkInListObserver?.unsubscribe();
			this.checkInListObserver = null;
		}

		#setRightButtons()
		{
			const { parentWidget } = this.props;
			const { isDisabled, isGeoDisabled, isGeoEncryptionAvailable, isLoading } = this.state;
			const isMapShown = !isDisabled && !isGeoDisabled && isGeoEncryptionAvailable && !isLoading;

			parentWidget.setRightButtons(
				[
					isMapShown && this.search?.getSearchButton(),
					isMapShown && this.dateFilter?.getDateFilterButton(),
					{
						// The id and the badge code are what the native side finds the button by when a popup
						// is hung on it; the hint about the geo access is hung on this one. The testId is the
						// same string on purpose - one name for the button wherever it is looked for - and it
						// is written out instead of asked of the generator of the screen: a button named apart
						// from the popup hung on it is the very thing this name was made to prevent.
						id: MORE_BUTTON_ID,
						badgeCode: MORE_BUTTON_ID,
						testId: MORE_BUTTON_ID,
						type: Icon.MORE.getIconName(),
						callback: () => {
							this.moreMenu ??= new MoreMenu({ layoutWidget: parentWidget });
							this.moreMenu.show();
						},
					},
				].filter(Boolean),
			);

			this.#tryShowAccessHint();
		}

		/**
		 * The hint about where the access to the geoposition is granted. It hangs on the button of
		 * three dots of the navigation panel, by the id that button is registered under there - so it
		 * is asked for from the very place the button is described.
		 *
		 * Asked only off a screen that is ready to carry a popup at all. Readiness is not guessed at
		 * again here: it is the very question the tour of the aha moments asks of this screen, asked
		 * through the same method - and ready in either shape the screen has, not in the full one
		 * alone. The employee who denied the geoposition is left on a view with no map, which the full
		 * shape will never call ready, and that employee is the one this hint was written for. The
		 * button of three dots is on the panel of that view all the same: the search and the filter of
		 * dates are the ones dropped without the geo.
		 *
		 * The tour has the priority and is given the screen whole: while it runs, or while it still
		 * owes the geo step it put off, no attempt is made at all. Both hold the single semaphore of
		 * the moments, and a hint that loses that race is a show spent on nothing.
		 *
		 * A show that did not reach the screen leaves the mark of the debt where it was: the single
		 * show the employee ever gets must not be spent on a popup they never saw. Every point the
		 * screen reaches its readiness through asks again, and so does the selection of a tab.
		 */
		#tryShowAccessHint()
		{
			if (this.#accessHintSettled
				|| this.#accessHintPending
				|| this.#isAhaTourHoldingScreen()
				|| !this.#resolveAhaRunMode())
			{
				return;
			}

			this.#accessHintPending = true;

			void showAccessHintIfDue({
				targetRef: MORE_BUTTON_ID,
				grantedMarker: LOCATION_PERMISSION_GRANTED_REMEMBERED,
				// The check above is taken whole ticks before the popup is measured - two reads of
				// the marks and the delay of the moment itself - and the employee can leave the tab
				// inside any of them. This is the same question asked last, right before the native
				// show, and it is what keeps the hint off the panel of another tab.
				canShow: () => this.isBottomTabActive && this.isTopTabActive,
			})
				.catch((error) => {
					console.error('Content.#tryShowAccessHint', error);

					return AccessHintResult.DEFERRED;
				})
				.then((result) => {
					this.#accessHintPending = false;
					this.#accessHintSettled = result !== AccessHintResult.DEFERRED;
				})
			;
		}

		#onBottomTabSelected = (tabId) => {
			this.isBottomTabActive = tabId === 'check-in';
			this.#tryFlushPendingCheckInEnabled();
			this.#tryFlushPendingGeoRetry();
			this.#tryRunAhaMoments();
			this.#updateCurrentLocationTracking();
			this.#refreshAutoCheckInTrackingIfVisible();
			this.#requestGeoOnTabReturn();
			this.#tryShowAccessHint();
			this.#refreshPresenceIfVisible();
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
				this.#tryShowAccessHint();
				this.#refreshPresenceIfVisible();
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
		 * @param {ReturnType<typeof createCancellationToken>} token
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
			this.#forgetMapPage();
			// Reset isMapReady: disabling unmounts the MapView, so the next enable remounts a fresh map.
			// isMapReady must go back to true only on that new map's PAGE_WITH_MAP_LOADED, so the render
			// waits for initMap instead of drawing on the stale, not-yet-initialised remounted map.
			this.setState({ isDisabled: true, isMapReady: false }, () => {
				this.#setRightButtons();
				// The map is gone, so nothing is left to feed: re-evaluating the gate on the new state ends
				// the geoposition session instead of leaving it running under the disabled view.
				this.#updateCurrentLocationTracking();
				this.#reportIntroReady();
				this.#syncPresenceVisibility();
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

				// No dialog of the app can turn the location services on, so the OS is not asked at all.
				if (status?.isLocationServiceEnabled === false)
				{
					return { status: GeoStatus.UNAVAILABLE, isLocationServiceDisabled: true };
				}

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
		 * @param {ReturnType<typeof createCancellationToken>} token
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
		 * @param {ReturnType<typeof createCancellationToken>} token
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
		 * @param {Awaited<ReturnType<typeof Geo.getLocationStatus>>|null} status - null when the status could not be read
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
		 * layer is the only thing left to wait on. A denied status leaves a dialog possible; one that
		 * says the location services are off ends the attempt before the request.
		 *
		 * The read is a native call like any other and is bounded like one - nothing waits on a user here.
		 * It shares the attempt's token on purpose: a status the OS never returns is this attempt lapsing,
		 * so it retires the same way and the next one starts clean.
		 * @param {ReturnType<typeof createCancellationToken>} token
		 * @returns {Promise<Awaited<ReturnType<typeof Geo.getLocationStatus>>|null>}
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
			const failure = this.#resolveGeoFailure(result);

			// The answer carries a position, and it is used as one whether or not the permission status
			// changed with it. This is what puts the marker back onto the real position on the way in
			// from the background: the session was let go there, so the marker stands where it was left,
			// and the restarted session's first fix is a cold one - this answer is already here.
			this.#applyOneShotPosition(result);

			if (status !== this.geoStatus || failure !== this.geoFailure)
			{
				this.geoStatus = status;
				this.geoFailure = failure;

				if (status === GeoStatus.SUCCESS)
				{
					this.geoPosition = { latitude, longitude };
					this.#initializeMapWhenPositionKnown();
					void this.#init();
				}
				else
				{
					this.#forgetMapPage();
					this.setState(
						{
							isDisabled: false,
							isGeoDisabled: true,
							geoFailure: failure,
							// Same as the disable path: the geo-denied view unmounts the MapView, so the map
							// is no longer ready until a re-granted geo remounts it and it reports loaded.
							isMapReady: false,
						},
						() => {
							this.#setRightButtons();
							// Permission revoked mid-session leaves the subscription holding a session that
							// can no longer produce a fix; re-evaluating the gate releases it.
							this.#updateCurrentLocationTracking();
							this.#syncPresenceVisibility();
							this.#endMapReadyPoint();
							this.#tryRunAhaMoments();
							this.#reportIntroReady();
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
		 * @param {{ status: string, isLocationServiceDisabled?: boolean }} result
		 * @returns {?string}
		 */
		#resolveGeoFailure({ status, isLocationServiceDisabled })
		{
			if (isLocationServiceDisabled === true)
			{
				return GEO_FAILURE.LOCATION_SERVICE_DISABLED;
			}

			if (status === GeoStatus.SUCCESS)
			{
				return null;
			}

			if (status === GeoStatus.DENIED)
			{
				return GEO_FAILURE.DENIED;
			}

			return GEO_FAILURE.POSITION_UNAVAILABLE;
		}

		#onGeoRetry = () => {
			void this.#retryGeo();
		};

		async #retryGeo()
		{
			if (this.#isGeoRetrying)
			{
				return;
			}

			this.#isGeoRetrying = true;
			this.setState({ isGeoRetrying: true });

			try
			{
				await this.#requestGeo(GEO_REQUEST_REASON.RETRY);
			}
			finally
			{
				this.#isGeoRetrying = false;

				if (this.#isMounted)
				{
					this.setState({ isGeoRetrying: false });
				}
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
		 * @param {CheckInV3GeoPositionParams} result
		 */
		#applyOneShotPosition({ status, latitude, longitude, timestamp, accuracyMeters })
		{
			if (status !== GeoStatus.SUCCESS || !this.#currentLocationSubscribed)
			{
				return;
			}

			const fix = { latitude, longitude, timestamp, accuracyMeters };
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

		/** @return {Promise<void>} */
		async #init()
		{
			const isMapDataLoaded = await this.loadMapData();

			this.dateFilter = new DateFilter({
				isWesternPortal: this.isWesternPortal,
				onSelect: () => this.#reloadMap(),
				onReset: () => this.#reloadMap(),
			});

			// Prefetch the route when the primary open lands straight on one employee, so its track is
			// already in flight by the time the map is ready and #loadAndRenderRoute can await it.
			if (isMapDataLoaded)
			{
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
			}

			if (this.hasSubordinates)
			{
				this.search = new Search({
					layout: this.props.parentWidget,
					onShow: this.#onSearchShow,
					onHide: this.#onSearchHide,
					onSearch: this.#onSearchChange,
					onCancel: this.#onSearchReset,
					isCheckInV3StaffSelectorEnabled: this.isCheckInV3StaffSelectorEnabled,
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
					isSearchActive: false,
					isTextSearchApplied: false,
					isSearchResultEmpty: false,
				},
				() => {
					this.#setRightButtons();
					this.#syncPresenceVisibility();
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
			this.#pendingOwnManualIds.clear();
			this.#ownRouteAwaitedSince = null;

			const timestamp = this.dateFilter.isTodaySelected() ? 0 : this.dateFilter.getSelectedTimestamp();
			void Notify.showIndicatorLoading();
			let isMapDataLoaded = false;
			try
			{
				isMapDataLoaded = await this.loadMapData(timestamp, this.#getSelectedMapEntities());
			}
			finally
			{
				Notify.hideCurrentIndicator();
			}

			if (!isMapDataLoaded)
			{
				return;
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
				// Ahead of the reload that will redraw the tail: the way in memory is yesterday's, and the
				// redraw must not wait for an accepted fix to learn that.
				this.#rollLivePathOnDayTurn();
				void this.#reloadMap();
			}
		}

		// The open search panel hides the fit-to-me button along with the rest of the map controls, so the
		// mode goes out with it rather than staying on behind the panel.
		/** @return {void} */
		#onSearchShow = () => {
			this.setState({ isSearchActive: true, isFitToMeActive: false });
			this.mapRef?.updateSettings({ fitBoundsPadding: BoundsPaddingToFit.SEARCH });
		};

		/** @return {void} */
		#onSearchHide = () => {
			this.setState({ isSearchActive: false });
			this.mapRef?.updateSettings({ fitBoundsPadding: BoundsPaddingToFit.OVERVIEW });
		};

		/**
		 * @param {CheckInV3SearchParams} [params]
		 * @return {Promise<void>}
		 */
		#onSearchChange = async ({ entities } = {}) => {
			this.setState({ isTextSearchApplied: this.search.hasSearchText() });
			if (Array.isArray(entities))
			{
				this.#selectedMapEntities = entities.length > 0 ? [...entities] : null;
				const timestamp = this.dateFilter.isTodaySelected()
					? 0
					: this.dateFilter.getSelectedTimestamp();

				const isMapDataLoaded = await this.loadMapData(timestamp, this.#getSelectedMapEntities());
				if (!isMapDataLoaded)
				{
					return;
				}
			}

			this.#setRightButtons();
			if (this.search.hasSearchText())
			{
				this.#showFilteredEmployees();
			}
			else
			{
				this.setState({ isSearchResultEmpty: false, isTextSearchApplied: false }, () => this.showEmployeeList());
			}
		};

		/** @return {void} */
		#onSearchReset = () => {
			// Query dropped below the min length while the panel is STILL open: reset the map to
			// the overview but keep isSearchActive (panel visibility) - do not call #onSearchHide,
			// which belongs to the panel-hide (onHide) path and would wrongly reveal the controls.
			this.#setRightButtons();
			this.mapRef?.updateSettings({ fitBoundsPadding: BoundsPaddingToFit.OVERVIEW });
			this.setState({ isSearchResultEmpty: false, isTextSearchApplied: false }, () => this.showEmployeeList());
		};

		#getSelectedMapEntities()
		{
			return Array.isArray(this.#selectedMapEntities) ? this.#selectedMapEntities : undefined;
		}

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
						this.onDayRendered();
					},
				);

				return;
			}

			const markers = filteredEmployees.map((employee) => this.#createEmployeeListMarker(employee));

			this.mapRef?.addMarkers(markers);
			this.mapRef?.enableClustering({ animated: true });
			if (toFitBounds)
			{
				// Framed on what is drawn, the way the unfiltered list is: a marker may stand on a live
				// position rather than on its last check-in, and a frame built from the check-ins alone
				// would leave it off the screen.
				this.#fitMapBounds(markers.map((marker) => marker.config.coords));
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
					this.onDayRendered();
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

			if (this.#isMapVisible())
			{
				void this.#presence.refresh();
			}
		};

		// The local day on screen, in the 'YYYY-MM-DD' scale the daily stats of the read path are keyed
		// by: a push delta states the day it counts and is matched against this one.
		#getViewedLocalDate()
		{
			return DateHelper.getLocalDateFromTimestamp(
				this.dateFilter ? this.dateFilter.getSelectedTimestamp() : Math.floor(Date.now() / 1000),
			);
		}

		// Whether the own track is drawn with the points that have not reached the server yet laid over it;
		// one rule for all four places the projection is applied in. A day already past is drawn over while
		// the queue can still hold points of it - the bound is its window (MAX_POINT_AGE_SEC), not midnight.
		#isProjectionAllowed()
		{
			if (this.#isViewingToday())
			{
				return true;
			}

			const nowSec = Math.floor(Date.now() / 1000);
			const viewedLocalDate = this.#getViewedLocalDate();

			// 'YYYY-MM-DD' on both sides, counted in one and the same calendar, so the comparison is the
			// plain one. A day ahead is refused along with a day past the window: the filter of dates
			// lets one be picked, and nothing of the queue belongs on it.
			return viewedLocalDate >= DateHelper.getLocalDateFromTimestamp(nowSec - MAX_POINT_AGE_SEC)
				&& viewedLocalDate <= DateHelper.getLocalDateFromTimestamp(nowSec);
		}

		/**
		 * Whether a record of the slice belongs to the day on screen, read the way the projection reads it
		 * (own-track-projection, localDateOf): off `dateCreateSec`, in the calendar of the device. A record
		 * that reached the store together with the route carries no time of its own - the day of such a one
		 * cannot be asked about, and it counts as belonging, which is what it did before there was a
		 * question.
		 * @param {{ dateCreateSec?: number }} checkIn
		 * @returns {boolean}
		 */
		#belongsToViewedDay(checkIn)
		{
			const dateCreateSec = Number(checkIn?.dateCreateSec);

			return !Number.isFinite(dateCreateSec)
				|| DateHelper.getLocalDateFromTimestamp(dateCreateSec) === this.#getViewedLocalDate();
		}

		// EVERY record of the current user held by the slice, with no filter by day: the day is cut off inside
		// the projection, by one rule for all three of its sources. selectCheckInsByUser cannot stand here - it
		// filters by the string dateCreate, which is shifted by the time zone of the point itself.
		#selfStoreCheckIns()
		{
			const entities = selectCheckInEntities(store.getState()) || {};
			const selfId = Number(env.userId);

			return Object.values(entities).filter((checkIn) => Number(checkIn?.userId) === selfId);
		}

		/**
		 * The second the working day was opened at, the lower bound of what the queue may put on the line. Null
		 * while the slice holds no record of a day at all - the queue is then left out of the projection
		 * entirely; a day paused or closed keeps its record, so neither takes the drawn track away.
		 * Where there is no timeman module to read a day off, there is no bound to be had rather than no
		 * shift, and the queue is drawn all the same - see SHIFT_BOUND_UNKNOWN.
		 * @returns {?number|symbol}
		 */
		#shiftStartSec()
		{
			if (!selectWorktimeRecord)
			{
				return SHIFT_BOUND_UNKNOWN;
			}

			const startTime = Number(selectWorktimeRecord(store.getState())?.startTime);

			return Number.isFinite(startTime) && startTime > 0 ? startTime : null;
		}

		/**
		 * The route as it is DRAWN: the answer of the server with the own points still waiting to be sent laid
		 * over it. Anyone else's route is handed back untouched. The result is never kept - recomputing it on
		 * every render is what makes a point LEAVING the queue come off the map; cached, it could only ever add.
		 */
		#projectOwnRoute(employeeId, routeData)
		{
			if (Number(employeeId) !== Number(env.userId) || !this.#isProjectionAllowed())
			{
				return routeData;
			}

			const held = this.#heldOwnProjection;

			if (held?.projected && held.routeData === routeData)
			{
				return held.projected;
			}

			const projected = project(
				routeData,
				this.#selfStoreCheckIns(),
				this.#outboxPoints,
				this.#getViewedLocalDate(),
				Math.floor(Date.now() / 1000),
				this.#shiftStartSec(),
			);

			if (held)
			{
				held.routeData = routeData;
				held.projected = projected;
			}

			return projected;
		}

		/**
		 * Runs one pass over the team with the own projection computed once for the whole of it: three stages of
		 * a refresh ask for the own lane - the finish-grouping check, the fan-out and the redraw - and each used
		 * to read the queue anew. Held for the length of the pass only, so a queue that moves is read afresh.
		 * @template T
		 * @param {() => T} body
		 * @return {T}
		 */
		#withOwnProjectionHeld(body)
		{
			this.#heldOwnProjection = { routeData: null, projected: null };

			try
			{
				return body();
			}
			finally
			{
				this.#heldOwnProjection = null;
			}
		}

		// The freshest point of this device's own queue, in the shape the list model reads. The slice is
		// deliberately left out of this one: its records reach the list through the slice observer, which
		// knows the real type of each of them, while everything the queue holds is automatic by origin.
		#latestQueuedSelfCheckIn()
		{
			if (!this.#isProjectionAllowed())
			{
				return null;
			}

			const { track } = project(
				emptyRouteData(),
				[],
				this.#outboxPoints,
				this.#getViewedLocalDate(),
				Math.floor(Date.now() / 1000),
				this.#shiftStartSec(),
			);
			const latest = track[track.length - 1];

			return latest ? toSelfCheckInEntry(latest) : null;
		}

		// The one place the queue is read from: every projection between two notices works off what this
		// read leaves behind, so the record travels the bridge once per change of it instead of once per
		// redraw. A shrink is still left to the slice - the confirmed points reach this screen as a change
		// of it - since redrawing on the shrink alone would retract the tail of the track and snap it back
		// a moment later; the points themselves are taken off the field all the same, or the line would
		// keep drawing what has already left the queue.
		#onOutboxChanged = () => {
			const sizeBefore = this.#lastOutboxSize;
			const hasLostPoints = this.#refreshOutboxPoints().length < sizeBefore;

			if (hasLostPoints)
			{
				this.#scheduleLateProjectionRebuild();

				return;
			}

			this.#scheduleOwnProjectionRebuild();
		};

		/**
		 * @returns {Array<OutboxPoint>} the queue as it now stands. The size is kept beside it: what tells a
		 *          queue that grew from one that gave its points to the server is the difference between
		 *          two reads, and nothing else this context can see says which of the two happened.
		 */
		#refreshOutboxPoints()
		{
			this.#outboxPoints = readOutbox();
			this.#lastOutboxSize = this.#outboxPoints.length;

			return this.#outboxPoints;
		}

		// One rebuild per window, and the event that came last is postponed rather than dropped: thrown away,
		// the final point of a burst would wait on the map until the queue moved again. A drain of a queue a
		// thousand points long is ten confirmations in a row, each costing a full build of the route assets.
		#scheduleOwnProjectionRebuild()
		{
			const now = Date.now();
			const elapsed = now - this.#outboxRebuildLastAt;

			if (elapsed >= ROUTE_REFRESH_THROTTLE_MS)
			{
				this.#outboxRebuildLastAt = now;
				this.#rebuildOwnProjection();

				return;
			}

			if (this.#outboxRebuildTimer)
			{
				return;
			}

			this.#outboxRebuildTimer = setTimeout(() => {
				this.#outboxRebuildTimer = null;
				this.#outboxRebuildLastAt = Date.now();
				this.#rebuildOwnProjection();
			}, ROUTE_REFRESH_THROTTLE_MS - elapsed);
		}

		#clearOutboxRebuildTimer()
		{
			if (this.#outboxRebuildTimer)
			{
				clearTimeout(this.#outboxRebuildTimer);
				this.#outboxRebuildTimer = null;
			}
		}

		// Waits out one window before answering a shrink nothing confirmed: the confirmed case reaches the
		// slice within it and rebuilds on its own, and this one then finds the same projection and draws
		// nothing. Set once per burst - a drain refusing point after point is one delayed rebuild, not one
		// per notice.
		#scheduleLateProjectionRebuild()
		{
			if (this.#lateRebuildTimer)
			{
				return;
			}

			this.#lateRebuildTimer = setTimeout(() => {
				this.#lateRebuildTimer = null;
				this.#outboxRebuildLastAt = Date.now();
				this.#rebuildOwnProjection();
			}, ROUTE_REFRESH_THROTTLE_MS);
		}

		#clearLateRebuildTimer()
		{
			if (this.#lateRebuildTimer)
			{
				clearTimeout(this.#lateRebuildTimer);
				this.#lateRebuildTimer = null;
			}
		}

		// Redraws whatever shows the own track, from the raw answer already cached and without going to
		// the server at all: every mode takes the path that grows its line in place, so a point appearing
		// costs no full redraw of the day and the line does not blink.
		#rebuildOwnProjection()
		{
			if (!this.state.isMapReady || !this.#isProjectionAllowed())
			{
				return;
			}

			// A rebuild of any origin answers the shrink that was waiting for one
			this.#clearLateRebuildTimer();

			const selfId = Number(env.userId);

			if (this.state.viewMode === VIEW_MODE.EMPLOYEE_ROUTE)
			{
				if (this.state.selectedEmployeeId === selfId)
				{
					this.#redrawOpenRoute({ animated: true, onlyWhenTrackMoved: true });
				}

				return;
			}

			if (this.state.viewMode === VIEW_MODE.TEAM_ROUTES)
			{
				if (this.#isolatedEmployeeId === null)
				{
					this.#rebuildOwnTeamLane();
				}

				return;
			}

			if (this.state.viewMode === VIEW_MODE.EMPLOYEE_LIST && !this.search?.hasSearchText())
			{
				// No batch of its own to rebuild from: putting a point in the queue changes no slice, so
				// the list is handed an empty one and the queue is folded in by #renderSelfListMarker.
				this.#renderSelfListMarker([], selfId, store.getState());
			}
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

			// A technical point is not a check-in - it makes no marker, no count and no timeline row - but it is
			// where the employee IS, and a list built of check-ins alone left the marker at the last one while the
			// employee drove on. So the point moves their marker and touches nothing else.
			if (isTechnical === true)
			{
				this.mapRenderer.applyLivePointFromPush({ userId, points });

				return;
			}

			if (!lastMarker)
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

			const point = new PerfPoint('StaffTrack Team Route Add', `employee ${userId}`).start();
			point.startPoint('Route Load');
			const routeData = await this.loadEmployeeRoute(userId);
			point.endPoint('Route Load', { itemsCount: routeData ? routeData.track.length : 0 });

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
				point.end();

				return;
			}

			if ((this.#teamRoutes.size + 1) > MAX_TEAM_ROUTES)
			{
				// A concurrent add already filled the team; fall back rather than overflow it.
				point.end();
				this.#fallBackToOverview({ userId, marker, cnt, user });

				return;
			}

			// Lane and colour follow the next free position; computed after the await so a concurrent add
			// cannot leave a stale lane that collides.
			const lane = this.#teamRoutes.size;
			const color = pickUnusedColor([...this.#teamRoutes.values()].map((entry) => entry.color));

			point.startPoint('Draw');
			this.#redrawTeamRoute(employee, routeData, lane, color);
			point.endPoint('Draw');
			point.end();
			this.#scheduleFreshnessTick();
			this.setState({});
		}

		// Clears the shared route-refresh throttle (pending timer, clock, queued ids) so a new
		// view/isolation state never inherits a flush scheduled for the previous one. Called on every
		// mode/isolation transition, which is what keeps the shared timer/clock fields safe to reuse.
		//
		// #outboxRebuildTimer is deliberately NOT among them: #drawTeamRoutes calls this on every full team
		// render, and dropping a postponed rebuild there would break the one promise the limiter of the queue
		// makes - it puts a rebuild off, it never throws one away. The unmount clears that timer by name.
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
			const isRedrawnWhole = this.#withOwnProjectionHeld(() => {
				if (this.#finishGroupingChanged())
				{
					this.#renderTeamRoutesFromState({ toFitBounds: false });

					return true;
				}

				// One fan-out pass for the whole team, not one per refreshed member: the detection is
				// O(N^2), so three members refreshing in one throttle window would otherwise run it
				// three times.
				const shiftedByLane = this.#teamShiftedTracks();

				loaded.forEach(({ employeeId, routeData }) => {
					const entry = this.#teamRoutes.get(employeeId);
					const employee = this.getEmployeeById(employeeId);
					if (entry && employee)
					{
						const shifted = shiftedByLane.get(entry.lane) || null;

						this.#redrawTeamRoute(employee, routeData, entry.lane, entry.color, shifted);
					}
				});

				return false;
			});
			point.endPoint('Redraw', {
				source: isRedrawnWhole ? 'full' : 'per-member',
				...this.#fanoutTelemetry(),
			});
			point.end();

			if (isRedrawnWhole)
			{
				return;
			}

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
			this.#updateLastCheckInFromRouteMarkers(employee, routeData.markers);
			// What this lane is drawn from: the own one carries the queue laid over the answer, anyone
			// else's is the answer itself. Whatever the fan-out is computed from has to be this very track.
			const drawnRoute = this.#projectOwnRoute(employee.id, routeData);
			// A batch refresh passes the lane's shifted track from a single team-wide fan-out pass; a lone
			// redraw (a newcomer add) computes its own. undefined means "compute", null means "no shift".
			const shiftedTrack = precomputedShiftedTrack === undefined
				? this.#teamShiftedTrack(employee.id, lane, drawnRoute.track)
				: precomputedShiftedTrack;

			const assets = buildRouteAssets(employee, drawnRoute.markers, drawnRoute.track, {
				isDayClosed: drawnRoute.isDayClosed,
				liveActive: this.#isOwnLiveTeamLane(employee.id),
				routeConfig: this.routeConfig,
				prefix: `emp-${employee.id}-`,
				color,
				trembleOrder: lane,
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

			// The cache goes in ahead of the markers, and the verdict is re-measured off it, because the
			// push that brought this redraw may have changed the stop the day ends at. The base the verdict
			// stands on reads the CACHED lane data, and the marker below reads the verdict: left to the old
			// cache, the avatar would be drawn by a verdict measured against a stop that is no longer the
			// terminal one, and the first precise fix - up to a minute away behind the anti-jitter - would
			// be the earliest thing to put it right.
			this.#teamRoutes.set(employee.id, {
				color,
				lane,
				routeLayerIds: assets.routeLayerIds,
				routeMarkerIds: assets.routeMarkerIds,
				// As built, i.e. on the server coordinate: this is what the own lane is restored to once
				// the live position goes away.
				terminalMarker,
				// Both off the RAW answer: the cache is what every later redraw of this lane starts from,
				// and the freshness that orders the team is not for an unconfirmed point to move.
				lastPointTime: this.#routeFreshness(routeData.track),
				data: routeData,
			});

			if (this.#isOwnLiveTeamLane(employee.id))
			{
				this.#syncStayBase();
			}

			// The own lane redraws with its avatar already on the live position, so a push flush or the
			// freshness tick never snaps it back to the last server point.
			const markers = this.#isOwnLiveTeamLane(employee.id)
				? withLiveTerminalPosition(builtMarkers, this.#ownLaneLivePosition())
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

				// The own lane rents its tail's ids the same way an individual route does, so the same pair
				// can be left behind here. Every other lane leaves the tail alone: only one can be live.
				if (this.#isOwnLiveTeamLane(employee.id))
				{
					this.#removeOrphanedLiveTail(assets.routeLayerIds);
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
					this.#isOwnLiveTeamLane(employee.id) ? terminalMarker?.id : null,
					() => this.#renderOwnMarkerAtLivePosition(),
				);
			}
			else
			{
				// A lane with no line to grow - a day of one track vertex, drawn as its avatar alone, or one whose
				// whole line the freshness window has cut away - is drawn fresh, but unless it is a newcomer what it
				// stood on the map with is still there. The markers the rebuild does not name again are taken off
				// (a re-added id moves in place): the day that has just moved on would otherwise stand twice, on
				// the end it had and on the one it has moved to. The own lane's connector, drawn from scratch on the
				// free pair of a lane of one vertex, is swept as on a grown lane: a day that moves on past a gap
				// hangs its tail on the segment after the bridge.
				if (previous)
				{
					const staleMarkerIds = previous.routeMarkerIds.filter((id) => !assets.routeMarkerIds.includes(id));
					if (staleMarkerIds.length > 0)
					{
						this.mapRef?.removeMarkers(staleMarkerIds);
					}

					if (this.#isOwnLiveTeamLane(employee.id))
					{
						this.#removeOrphanedLiveTail(assets.routeLayerIds);
					}
				}

				if (Type.isArrayFilled(assets.routeLayers))
				{
					this.mapRef?.addLayers(assets.routeLayers);
				}

				if (Type.isArrayFilled(markers))
				{
					this.mapRef?.addMarkers(markers);
				}
			}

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
				laneDashStyle: { ...this.routeConfig.dashLayer, color },
			});
		}

		// Deck-of-cards fan-out over the whole team, substituting this employee's fresh track (and adding a
		// lane for a brand-new member), returning this employee's shifted polyline. The whole lane -> track
		// map is kept in the fan-out cache, so the redraw that follows reuses it instead of running the
		// detection again. Others are not re-added, so their drawn layers stay untouched.
		// The track handed in is the one about to be drawn (the own lane already carries the queue) while the
		// rest come from the cache, so the own lane among them gets the projection here: a lane fanned out from
		// a track other than the one it is drawn from loses the shift, and loses it without a word.
		#teamShiftedTrack(employeeId, lane, track)
		{
			const entries = [];
			this.#teamRoutes.forEach((entry, id) => {
				entries.push({
					lane: entry.lane,
					track: id === employeeId ? track : this.#projectOwnRoute(id, entry.data).track,
				});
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
		//
		// The most dangerous of the three places the pairs are built in: every track here comes out of the
		// cache, the own one included, so left raw the own lane would go to the engine drawn from one track and
		// shifted by another - and buildRouteAssets would quietly draw it on top of its colleagues.
		#teamShiftedTracks()
		{
			if (!this.#teamRoutes || this.#teamRoutes.size < 2)
			{
				// No pass to run and none to remember: a verdict kept from the team that was here before
				// would be reported for a scene the fan-out never touched.
				this.#teamFanout = null;

				return new Map();
			}

			const entries = [];
			this.#teamRoutes.forEach((entry, employeeId) => {
				entries.push({ lane: entry.lane, track: this.#projectOwnRoute(employeeId, entry.data).track });
			});

			return this.#fanoutByLane(entries);
		}

		// lane -> shifted polyline for the given team geometry, computed once per geometry. A route reload
		// replaces the whole track array, so array identity per lane is what "the tracks changed" means
		// here; a member joining or leaving changes the entry count and misses the cache as well. The
		// freshness tick redraws the very same arrays, which is what this spares the O(N^2) detection -
		// the own lane included (own-track-projection holdTrackIdentity). The tracks are compared BY LANE
		// and not by position among the pairs: the callers build them in two different orders.
		#fanoutByLane(entries)
		{
			const cached = this.#teamFanout;
			const isSameGeometry = cached
				&& cached.trackByLane.size === entries.length
				&& entries.every((entry) => cached.trackByLane.get(entry.lane) === entry.track);

			if (isSameGeometry)
			{
				return cached.shiftedByLane;
			}

			const report = computeFanoutReport(entries);
			this.#teamFanout = {
				trackByLane: new Map(entries.map((entry) => [entry.lane, entry.track])),
				shiftedByLane: report.shiftedByLane,
				report,
			};

			return report.shiftedByLane;
		}

		// A scene the fan-out never touched: a lone lane has nothing to spread against, and the verdict of
		// the team that was here before it must not be reported for this one.
		#forgetFanout()
		{
			this.#teamFanout = null;

			return new Map();
		}

		/**
		 * What the last fan-out pass had to give up, in the shape a perf point carries. Three things leave
		 * lanes lying on one another - the vertex cap, the work budget, and a lane whose non-finite
		 * vertices were dropped - and none of the three is visible in the drawn scene: colleagues who
		 * really did walk the same street look exactly the same. So the fact is carried out here, beside
		 * the redraw that ran the pass, and stops being a guess.
		 * @returns {{ fanout: string, fanoutFlatLanes: number }}
		 */
		#fanoutTelemetry()
		{
			const report = this.#teamFanout?.report;
			if (!report)
			{
				return { fanout: 'none', fanoutFlatLanes: 0 };
			}

			const flat = new Set([...report.flatLanes, ...report.sanitizedLanes]);

			return {
				fanout: report.degraded ?? (flat.size > 0 ? 'sanitized' : 'full'),
				fanoutFlatLanes: flat.size,
			};
		}

		// True when the finish grouping recomputed from the cached team differs from the one drawn on the
		// map (#finishGroupMembers). A member that moved across the group radius flips it, and the
		// per-member redraw cannot reconcile the shared FINISH_GROUP icon, so the caller then does a full
		// redraw from cache (which recomputes the groups for the whole team). Same criterion as the render:
		// same radius, same includeClosedDays, and the same track each lane is DRAWN from - otherwise the
		// check and the drawn scene drift apart.
		#finishGroupingChanged()
		{
			const finishEntries = [];
			this.#teamRoutes.forEach((entry, employeeId) => {
				const coords = this.#finishAvatarCoords(this.#projectOwnRoute(employeeId, entry.data));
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
		// A day of one track vertex has no END - its START stands alone - and the render stands the avatar
		// on that vertex all the same (route-assets): left out here, such a lane would be grouped on the map
		// and not in the check, so a colleague walking up to it stood on top of it instead of folding into a
		// group, and a group it already stood in read as a regrouping on every push.
		#finishAvatarCoords(routeData)
		{
			if (!routeData)
			{
				return null;
			}

			const routePoints = buildRoutePoints(
				routeData.markers,
				routeData.track,
				{ isDayClosed: routeData.isDayClosed === true },
			);
			const end = routePoints.find((point) => point.kind === RoutePointKind.END);
			if (end && Number.isFinite(end.lat) && Number.isFinite(end.lng))
			{
				return [end.lat, end.lng];
			}

			const track = Array.isArray(routeData.track) ? routeData.track : [];
			const last = track[track.length - 1];
			const hasStart = routePoints.some((point) => point.kind === RoutePointKind.START);
			if (hasStart && last && Number.isFinite(last.lat) && Number.isFinite(last.lon))
			{
				return [last.lat, last.lon];
			}

			return null;
		}

		// Freshness is computed from a Date.now() snapshot at draw time, so without a push the team map
		// would not grey once a point ages past the one-hour threshold. This schedules a single redraw at
		// the nearest such crossing (open-day team of two or more) and chains to the next one. Cleared on
		// any mode/isolation/unmount transition through #resetRouteRefreshThrottle. The tick only ages the
		// existing scene, so its redraw keeps the current camera and reuses the cached fan-out - the own
		// lane too, whose projection keeps its array while the queue lays the same points over it.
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
				this.#moveRouteMarkerToLivePoint(userId, points);

				return;
			}

			if (lastMarker)
			{
				this.#scheduleRouteRefresh();
			}
		}

		// The batch says where the employee is now, and on an open route only the line used to answer it:
		// the avatar went on standing where they last checked in. The employee list has moved its marker
		// onto such a point from the start, so the same point moves the same avatar here - by re-adding
		// the marker under its own id, which the engine reads as a move in place. The route is not read
		// back for it: a technical point makes no marker, no count and no timeline row on the server
		// either, so there would be nothing new to read.
		#moveRouteMarkerToLivePoint(userId, points)
		{
			const marker = this.#openRouteTerminalMarker;
			if (!marker)
			{
				return;
			}

			// Through the very model the list marker is moved by, so the two views agree on where the
			// employee stands and an out-of-order batch walks neither of them backwards.
			const employee = applyLivePoint(this.employees, { userId, point: latestLivePoint(points) });
			if (!employee)
			{
				return;
			}

			// The coordinate is the whole of what changes: a technical point is not a check-in, so the time
			// under the avatar goes on naming the last one, exactly as the card of the list does. Unanimated
			// for the reason the list path is - a batch is gathered over minutes and carries the employee a
			// street onward, which is a jump and not a step being walked.
			this.mapRef?.addMarkers([
				{ ...marker, config: { ...marker.config, coords: employee.livePosition.coords } },
			]);
		}

		// Own check-ins reach the slice without a pull event (auto sender / optimistic manual), so
		// only this observer renders them; others' adds are ignored here and stay with the pull
		// handler, which keeps the render single-sourced.
		#onSelfCheckInSliceChange = ({ addedCheckIns, hasRemoved, state }) => {
			// The own route is the only branch below that the day past belongs to; the two after it draw
			// today's data and keep the calendar day of their own, right where they stand.
			if (!this.state.isMapReady || !this.#isProjectionAllowed())
			{
				return;
			}

			const selfId = Number(env.userId);
			const isOwnRouteOnScreen = this.state.viewMode === VIEW_MODE.EMPLOYEE_ROUTE
				&& this.state.selectedEmployeeId === selfId;

			const selfAdded = selectSelfAddedCheckIns(addedCheckIns, selfId);

			if (hasRemoved && selfAdded.length === 0)
			{
				this.#onOwnSendRejected(isOwnRouteOnScreen);
			}

			if (selfAdded.length === 0)
			{
				return;
			}

			this.#trackPendingOwnManual(selfAdded);

			if (isOwnRouteOnScreen)
			{
				// Own route is on screen, and it can be the route of a day past: the queue may still hold
				// points of one, so the projection is allowed a whole window back. What reaches the slice
				// meanwhile is what the server has just confirmed, which is today - and answering that on
				// yesterday's screen would read yesterday's route back from the server because something
				// happened today. Only the records of the day on screen have anything to say about it.
				const addedOnViewedDay = selfAdded.filter((checkIn) => this.#belongsToViewedDay(checkIn));

				if (addedOnViewedDay.length === 0)
				{
					return;
				}

				// Only what moves the geometry the server builds is worth reading the day back for: a
				// technical point of movement is already on the line, laid over from the queue, and a
				// re-read per confirmed batch would run the whole shift long.
				if (needsRouteRefresh(addedOnViewedDay))
				{
					this.setState({});
					this.#scheduleRouteRefresh();
				}
				else
				{
					// The confirmation of a technical batch costs a rebuild of the projection and nothing more, and
					// it is not free to skip: the same confirmation takes those points out of the queue, and the two
					// signals cross the boundary of the JS contexts by different roads. Through the same limiter.
					this.#scheduleOwnProjectionRebuild();
				}

				return;
			}

			// The two branches that follow have nothing to do with the projection: the day they draw is
			// the day on screen, and self materialised into the team of a day past or a marker of oneself
			// laid over yesterday's list are today's data on a screen that is not today's.
			if (!this.#isViewingToday())
			{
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
					// The same rule as the open route above: this path ends in the very loadEmployeeRoute() that one
					// does, only through a batch of ids. Left open, the team map would read the day back for every
					// confirmed batch of technical points all shift long.
					if (needsRouteRefresh(selfAdded))
					{
						this.#scheduleTeamRouteRefresh(selfId);
					}
					else
					{
						this.#scheduleOwnProjectionRebuild();
					}
				}
				else
				{
					// Not the geometry being updated but the lane appearing at all, so the rule above has
					// no say here: without this the own route joins the team map only on a reload.
					void this.#addSelfToTeam(selfId, state);
				}

				return;
			}

			if (this.state.viewMode === VIEW_MODE.EMPLOYEE_LIST && !this.search?.hasSearchText())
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
			// The point still waiting to be sent stands among the added ones: it is a position of the user
			// like any other, and the guard of the model below decides between them by time alone. The
			// batch is empty when the queue is what triggered this - putting a point in it changes no slice.
			const queued = this.#latestQueuedSelfCheckIn();
			const candidates = queued ? [...selfAdded, queued] : selfAdded;

			// A batch with nothing usable leaves the list alone rather than materialising a self placeholder.
			if (!pickLatestSelfCheckIn(candidates))
			{
				return;
			}

			const selfEmployee = this.#ensureSelfEmployee(selfId, state);
			// The monotonic guard lives with the model (nextSelfCheckIn): an out-of-order add never pulls
			// lastCheckIn back. The marker itself is redrawn either way - while the live position is tracked
			// it stands there regardless of the check-in that just arrived, and the check-in only refreshes
			// the card and the check-in type of the icon.
			const next = nextSelfCheckIn(selfEmployee, candidates);
			if (next)
			{
				// An unconfirmed point has no id of its own yet, and a null written over the one already held
				// would take the employee out of the candidates of the initial focus (initial-view keeps those
				// with a checkInId). Only the position is its to update until the server confirms it.
				if (next.checkInId !== null && next.checkInId !== undefined)
				{
					selfEmployee.checkInId = next.checkInId;
				}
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

			if (this.#ownRouteAwaitedSince !== null)
			{
				setTimeout(() => this.#retryPendingOwnRoute(), 0);
			}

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
				&& !this.#isSelfEmployee(this.state.selectedEmployeeId);
		}

		#isSelfEmployee(employeeId)
		{
			return employeeId === Number(env.userId);
		}

		/**
		 * @param {Array<CheckInV3StoredCheckIn>} selfAdded
		 */
		#trackPendingOwnManual(selfAdded)
		{
			if (!this.#isViewingToday())
			{
				return;
			}

			selfAdded.forEach((checkIn) => {
				if (isPendingOwnManualCheckIn(checkIn))
				{
					this.#pendingOwnManualIds.add(String(checkIn.id));
				}
			});
		}

		/**
		 * @param {boolean} isOwnRouteOnScreen
		 */
		#onOwnSendRejected(isOwnRouteOnScreen)
		{
			this.#dropRejectedPendingOwnManual();

			if (isOwnRouteOnScreen)
			{
				this.setState({});
			}
		}

		#dropRejectedPendingOwnManual()
		{
			if (this.#pendingOwnManualIds.size === 0)
			{
				return;
			}

			const entities = selectCheckInEntities(store.getState()) || {};

			this.#pendingOwnManualIds.forEach((id) => {
				if (!entities[id])
				{
					this.#pendingOwnManualIds.delete(id);
				}
			});
		}

		// The fit-to-me mode outlives only the views its button lives in. A colleague's route hides the
		// button, and a mode left running there could not be switched off by the user - nor, from the
		// phase that wires the following, would its camera belong to what is on screen.
		#fitToMeSurvivesRouteOf(employeeId)
		{
			return this.state.isFitToMeActive && this.#isSelfEmployee(employeeId);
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
			return this.state.viewMode === VIEW_MODE.EMPLOYEE_LIST && Boolean(this.search?.hasSearchText());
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

		#renderSelfRoute(employee, markers, track, { isDayClosed = false, animated = false, appear = false } = {})
		{
			// Whatever delivery a previous render still had in flight is over: its markers drop, its
			// remaining grow steps die. Without this a regroup mid-choreography would interleave two runs.
			this.#cancelRouteAppear();
			this.mapRef?.disableClustering();

			const liveActive = this.#isLiveRouteOf(employee);
			const assets = buildRouteAssets(employee, markers, track, {
				isDayClosed,
				liveActive,
				routeConfig: this.routeConfig,
				// Null until a tap asks for a closer camera, and then the radius that camera can actually
				// tell apart. The latitude comes off the track rather than off each group: the scale is a
				// cosine of it and one day never spans enough latitude for that to matter.
				stackRadiusMeters: this.#stackRadiusForRender(track),
			});

			this.#liveTail = assets.liveTailAnchor;
			this.#soleRoutePoint = assets.soleRoutePoint;
			this.#openRouteTerminalMarker = findTerminalAvatar(assets.checkInMarkers);
			this.eventCoordsById = assets.eventCoordsById;
			this.eventMarkerById = assets.eventMarkerById;
			this.#stackSplitZoomByMarkerId = assets.stackSplitZoomByMarkerId;
			this.#stackMemberCoordsByMarkerId = assets.stackMemberCoordsByMarkerId;
			this.#stackRadiusBand = assets.stackRadiusBand;
			this.activeEventMarkerId = null;
			this.#activeEventId = null;
			// The set is drawn against the scene it was just built from, so the stop it is measured by is
			// re-read here: a day that has gained an end stop must be judged against that one and not
			// against the stop the last fix was weighed on. Only the turn that brings a first stop in
			// judges the fix already held; a redraw of the route confirms nothing by itself.
			this.#syncStayBase();

			// A live refresh of the open route grows the existing line in place instead of clearing and
			// re-adding it (the engine grows from the stored geometry, so the line must not be removed
			// first). Fresh opens / isolation / live-location toggles keep the clean redraw. So does a day
			// that closed or resumed since the line was drawn: the engine takes only the geometry of a layer
			// it already holds, and the gradient of a day still going would stay painted under the green
			// finish of a closed one.
			const grow = animated
				&& Type.isArrayFilled(this.#selfRouteLayerIds)
				&& Type.isArrayFilled(assets.routeLayers)
				&& this.#selfRouteDayClosed === isDayClosed;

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

				this.#removeOrphanedLiveTail(assets.routeLayerIds);

				this.mapRef?.addLayers(this.#growRouteLineLayers(assets.routeLayers));

				this.#revealGrownRouteMarkers(
					this.#selfRouteMarkerIds,
					assets.checkInMarkers,
					() => this.state.viewMode === VIEW_MODE.EMPLOYEE_ROUTE
						&& this.#selfRouteMarkerIds === assets.routeMarkerIds,
					this.#endStopMarkerId(),
					() => this.#redrawEndStopMarker(),
				);
			}
			else
			{
				this.mapRef?.clearLayers();
				this.mapRef?.clearMarkers();
				this.#liveTailDrawn = false;

				if (appear && Type.isArrayFilled(assets.routeLayers))
				{
					this.#playRouteAppear(assets);
				}
				else
				{
					if (Type.isArrayFilled(assets.routeLayers))
					{
						this.mapRef?.addLayers(assets.routeLayers);
					}
					this.mapRef?.addMarkers(this.#routeMarkersAsDrawn(assets.checkInMarkers));
				}
			}

			this.#selfRouteLayerIds = assets.routeLayerIds;
			this.#selfRouteMarkerIds = assets.routeMarkerIds;
			this.#selfRouteDayClosed = isDayClosed;
			this.#selfRouteLiveActive = liveActive;
			this.#selfRouteBuiltMarkers = assets.checkInMarkers;

			this.#updateCurrentLocationTracking();
			this.#updateLiveTail();
		}

		// Whether this employee's route is drawn with the live position handed over to the "you are here"
		// overlay: the user's own today route while a position is held.
		#isLiveRouteOf(employee)
		{
			return employee.id === Number(env.userId) && this.#isOwnLiveRouteActive();
		}

		/**
		 * The descriptor one event of the route must be DRAWN with right now. Standing on the stop the day
		 * ends at, that stop wears the employee's avatar instead of its own icon - the one marker of the
		 * promise "a person who has not gone anywhere is one avatar on the map", with the "you are here"
		 * overlay taken off beside it (#renderCurrentLocationMarker).
		 *
		 * A rule of drawing and not a command sent on the turn of the verdict: the marker of that stop is
		 * put on the map by three paths - the redraw of the route, the swap that reveals a grown one and
		 * the highlight of a selected event - and each of them carries the descriptor the assets were built
		 * with. Read through here, all three draw the same thing, whatever order they run in.
		 *
		 * Only the icon is replaced. The id, the coordinate and the zIndex come from the built descriptor
		 * as they are: the id is minted with isAuto in it (getCheckInMarkerId) and is not rebuildable.
		 * `pulse` is not written at all - the avatar stands where the tracker holds the employee, not on a
		 * fix of this moment - while the halo of a selected event is carried onto whichever icon is drawn,
		 * or a turn of the verdict would put it out for good: the selection would still name this marker,
		 * so the next tap on the same row returns early and nothing brings the halo back.
		 *
		 * Selection is state of the DRAWING, held in activeEventMarkerId, and is read off it here for that
		 * reason: #setActiveEvent hands the map a marker of its own making and writes nothing back into the
		 * built descriptors, so `active` read off one of those is never anything but undefined.
		 *
		 * @param {?(string|number)} eventId
		 * @returns {CheckInV3MapMarker|null} the drawn descriptor, or null when the day has no such event
		 */
		#eventMarkerAsDrawn(eventId)
		{
			const marker = this.eventMarkerById?.[String(eventId)] ?? null;
			const stay = this.#stayBase;
			const active = marker !== null && this.activeEventMarkerId === marker.id;

			if (!marker || !this.#isStandingOnEndStop() || String(stay?.id) !== String(eventId))
			{
				return active ? this.#markerWithActive(marker, true) : marker;
			}

			return {
				...marker,
				config: {
					...marker.config,
					markerIcon: {
						type: MarkerType.EMPLOYEE_AVATAR,
						data: {
							id: stay.employeeId,
							name: stay.name,
							avatarUrl: stay.avatarUrl,
							// The dot under the avatar reads the way the terminal one of a route does
							// (route-assets): a point the timeline does not number is an auto check-in.
							isAuto: stay.isNumbered !== true,
							...(active ? { active: true } : {}),
						},
					},
				},
			};
		}

		/**
		 * The same rule over a whole built set: the marker of the day's end stop is drawn by the rule
		 * above, every other one passes through exactly as it was built.
		 *
		 * The dot the line ends on is not among the exceptions, and there is nothing to make it one: every
		 * set that comes through here is drawn with no choice standing on the pin over that dot. A redraw of
		 * the route drops the choice before it builds (#renderSelfRoute), and the regroup hands over only the
		 * markers the new grouping changed - the dot is never one of them, standing where the LINE ends
		 * rather than where the check-ins gather. #redrawRouteEndDot carries the choice there instead.
		 *
		 * @param {Array<CheckInV3MapMarker>} markers
		 * @returns {Array<CheckInV3MapMarker>}
		 */
		#routeMarkersAsDrawn(markers)
		{
			const built = this.eventMarkerById?.[String(this.#stayBase?.id)] ?? null;
			const drawn = built === null ? null : this.#eventMarkerAsDrawn(this.#stayBase.id);

			return drawn === null || drawn === built
				? markers
				: markers.map((marker) => (marker === built ? drawn : marker));
		}

		/**
		 * The dot the route's line ends on, picked out of a built set by its type - the id belongs to
		 * route-assets, which mints it, and is not worth minting a second time here.
		 *
		 * Pushed for one case in the whole screen: an open day whose END wears the employee's pin, which
		 * hovers a dot radius above its own point, so without the dot the line would run into empty map
		 * under it (route-assets endIsHoveringAvatar). Null everywhere else.
		 *
		 * @param {Array<CheckInV3MapMarker>|null} markers
		 * @returns {CheckInV3MapMarker|null}
		 */
		#findRouteEndDot(markers)
		{
			return (markers ?? []).find(
				(marker) => marker.config?.markerIcon?.type === MarkerType.ROUTE_END,
			) ?? null;
		}

		// The map id of the marker the day's end stop is drawn as, or null where the day ends nowhere.
		#endStopMarkerId()
		{
			return this.eventMarkerById?.[String(this.#stayBase?.id)]?.id ?? null;
		}

		// Sends the marker of the day's end stop on its own, by the rule above. Two callers: the swap that
		// reveals a grown route leaves that marker alone (removing it would make the engine build the node
		// anew instead of updating it in place), and a verdict that turns over between two redraws has
		// nothing else to carry it onto the map.
		#redrawEndStopMarker()
		{
			const marker = this.#eventMarkerAsDrawn(this.#stayBase?.id);

			if (marker)
			{
				this.mapRef?.addMarkers([marker]);
			}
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
		//
		// liveMarkerId names the one marker the swap may not touch: remove + add is a rebuild of the marker for
		// the engine - the walk it is on is dropped and the endless pulse of its icon starts over - and the
		// coordinate the swap carries is 600 ms stale by the time it lands. redrawLiveMarker is what puts
		// that marker on the map instead, and it belongs to the caller because the two views own it
		// differently: the command view moves the lane's terminal avatar onto the live fix, while the own
		// route draws the marker of the day's end by the rule of the verdict.
		#revealGrownRouteMarkers(previousMarkerIds, nextMarkers, isStillValid, liveMarkerId = null, redrawLiveMarker = null)
		{
			const timer = setTimeout(() => {
				this.#revealMarkerTimers.delete(timer);

				if (!isStillValid())
				{
					return;
				}

				const removedIds = liveMarkerId
					? (previousMarkerIds ?? []).filter((id) => id !== liveMarkerId)
					: previousMarkerIds;
				if (Type.isArrayFilled(removedIds))
				{
					this.mapRef?.removeMarkers(removedIds);
				}

				const revealed = liveMarkerId
					? (nextMarkers ?? []).filter((marker) => marker.id !== liveMarkerId)
					: nextMarkers;
				if (Type.isArrayFilled(revealed))
				{
					this.mapRef?.addMarkers(revealed);
				}

				if (liveMarkerId)
				{
					redrawLiveMarker?.();
				}
			}, ROUTE_GROW_ANIMATION_MS);

			this.#revealMarkerTimers.add(timer);
		}

		#clearRevealMarkerTimers()
		{
			this.#revealMarkerTimers.forEach((timer) => clearTimeout(timer));
			this.#revealMarkerTimers.clear();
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
			point.endPoint('Draw', this.#fanoutTelemetry());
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
			// Each lane keeps a terminal avatar of its own in #teamRoutes; the single route's is gone.
			this.#openRouteTerminalMarker = null;

			// Freshness greying is a team-of-two-or-more affordance: it disambiguates who moved
			// recently. A lone route (or an isolated one) stays fully coloured, and a closed day is
			// a finished route with nothing to age, so its own greying is off per route.
			const teamStaleEnabled = employees.length >= 2;
			const nowSec = Math.floor(Date.now() / 1000);
			employees.forEach((employee, lane) => {
				this.#updateLastCheckInFromRouteMarkers(employee, routes[lane]?.markers);
			});

			// What each lane is DRAWN from: everyone else's answer as it came, the own one with the queue laid
			// over it. Computed once for both the fan-out and the assets - buildRouteAssets drops a shifted
			// polyline whose length disagrees with the track without a word of its own, and the lane just
			// stops being fanned out. What says it aloud is the fan-out report (#fanoutTelemetry): the lanes
			// it sanitised are exactly the ones whose lengths will disagree.
			const drawnRoutes = routes.map((routeData, lane) => this.#projectOwnRoute(employees[lane].id, routeData));

			// Fan-out (deck-of-cards shift) reads the whole team's tracks at once and returns a
			// shifted polyline per lane. It only kicks in for a team of two or more, so a lone route (and
			// an isolated one) keeps exact geometry. Lane is the employee's position, the same basis as
			// the palette colour, which keeps the shift stable across pushes.
			const shiftedTracks = employees.length >= 2
				? this.#fanoutByLane(employees.map((employee, lane) => ({ lane, track: drawnRoutes[lane].track })))
				: this.#forgetFanout();

			const usedColors = [];
			const rendered = employees.map((employee, lane) => {
				const routeData = routes[lane];
				const drawnRoute = drawnRoutes[lane];
				const color = pickUnusedColor(usedColors);
				usedColors.push(color);

				const assets = buildRouteAssets(employee, drawnRoute.markers, drawnRoute.track, {
					isDayClosed: drawnRoute.isDayClosed,
					liveActive: this.#isOwnLiveTeamLane(employee.id),
					routeConfig: this.routeConfig,
					prefix: `emp-${employee.id}-`,
					color,
					trembleOrder: lane,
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
					// Raw, both of them: the cache below keeps the answer of the server, and the freshness
					// that orders the lanes is counted off the SERVER track on the same ground the check-in
					// count is - an unconfirmed point must not move the own lane past a colleague.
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
					? withLiveTerminalPosition(builtMarkers, this.#ownLaneLivePosition())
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
				this.onDayRendered();
			});
		}

		/**
		 * A person picked in the presence list. Somebody the map draws opens the way a tap on their marker
		 * opens them, except that the list is not the map: the marker may be off the screen or inside a
		 * group, so the camera is brought onto it first (showEmployeeRoute, focusOnMarker). A route or the
		 * command view on the screen goes whole before the marker with the loader goes up. A lane of the
		 * command view on the screen opens from the team's cache, as a tap on it does. The day of this very
		 * person already drawn, or still on its way, is only framed again; one whose open ended with nothing
		 * drawn - a load that failed - is opened anew.
		 *
		 * Somebody the map does not draw gets the timeline panel of the day, and the view of the map stays as
		 * it was: a day of another person still loading goes on loading, and is drawn under the panel once it
		 * comes. The panel is about the day of the list, not about the map, so it cancels nothing on it.
		 *
		 * @param {number} employeeId
		 */
		#openEmployeeFromPresence(employeeId)
		{
			const employee = this.getEmployeeById(employeeId);
			if (!employee)
			{
				this.openTimelineAtEvent(null, employeeId);

				return;
			}

			this.#userHasInteracted = true;

			if (this.state.viewMode === VIEW_MODE.EMPLOYEE_ROUTE && this.state.selectedEmployeeId === employeeId)
			{
				const isDayDrawn = this.#openRouteData?.employee?.id === employeeId
					&& Type.isArrayFilled(this.#drawnOwnRouteTrack);
				if (isDayDrawn || this.state.routeStatus === ROUTE_STATUS.LOADING)
				{
					this.#frameWholeDay();

					return;
				}
			}

			if (this.#isCommandViewOnScreen() && this.#openEmployeeFromTeam(employeeId))
			{
				return;
			}

			this.#holdMapShimmerForRouteLoad = false;
			this.showEmployeeRoute(employeeId, { focusOnMarker: true });
		}

		// Only while the command view is drawn, or a lane opened from it is, #teamRoutes is the team of the day
		// on the screen. Anywhere else it is whatever a previous day or composition left behind.
		#isCommandViewOnScreen()
		{
			if (this.state.viewMode === VIEW_MODE.TEAM_ROUTES)
			{
				return this.state.routeStatus === ROUTE_STATUS.READY;
			}

			return this.state.viewMode === VIEW_MODE.EMPLOYEE_ROUTE && this.#isolatedEmployeeId !== null;
		}

		// Opens one employee's full trajectory from the team command view (MICRO-03): reuses the single
		// route render (#drawRoute) on the cached team data, so the significant points and the live tail
		// come back exactly as in the individual view (this replaces the old static isolation). The team
		// stays cached in #teamRoutes and the close button replays it without a reload (MICRO-04);
		// #isolatedEmployeeId marks the team-opened state and #drawTeamRoutes clears it on the return.
		// Returns false when the team map holds no route of that employee.
		#openEmployeeFromTeam(employeeId)
		{
			const entry = this.#teamRoutes?.get(employeeId);
			const employee = this.getEmployeeById(employeeId);
			if (!entry || !employee)
			{
				return false;
			}

			// Interactive open: show the local over-marker loader, not the full-screen shimmer.
			this.#holdMapShimmerForRouteLoad = false;
			this.#ownRouteAwaitedSince = null;
			const renderToken = this.#renderGeneration.next();
			this.#isolatedEmployeeId = employeeId;
			this.#resetRouteRefreshThrottle();
			this.search?.close();

			this.setState(
				{
					viewMode: VIEW_MODE.EMPLOYEE_ROUTE,
					selectedEmployeeId: employeeId,
					routeStatus: ROUTE_STATUS.LOADING,
					isFitToMeActive: this.#fitToMeSurvivesRouteOf(employeeId),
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

			return true;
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
			this.#selfRouteBuiltMarkers = null;
			this.#drawnOwnRouteTrack = null;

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

			await this.#holdSheet(ClusterEmployeesBox.open({
				employees,
				coords: employees[0]?.lastCheckIn?.coords,
				address: knownAddress,
				widget: this.props.parentWidget,
				onEmployeeSelect: (employeeId) => this.#openEmployeeFromTeam(employeeId),
			}));
		}

		/**
		 * Counts a sheet of the screen as open until its layout widget is hidden or removed.
		 *
		 * @param {Promise<LayoutWidget|null>} opening the promise of the sheet, settled with its layout widget
		 * @return {Promise<LayoutWidget|null>} the same layout widget
		 */
		#holdSheet(opening)
		{
			const sheet = {};
			const release = () => {
				if (this.#openSheets.delete(sheet))
				{
					this.#offerPresenceAgainOnFreeMap();
				}
			};
			this.#openSheets.add(sheet);

			return Promise.resolve(opening).then(
				(layoutWidget) => {
					if (typeof layoutWidget?.on === 'function')
					{
						SHEET_CLOSE_EVENTS.forEach((event) => layoutWidget.on(event, release));
					}
					else
					{
						release();
					}

					return layoutWidget;
				},
				(error) => {
					release();

					throw error;
				},
			);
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
				trembleOrderById: this.#trembleOrderById(),
			};
		}

		/**
		 * Each pin's slot in the overview's shiver round-robin, by employee id: its place in the list.
		 * The page divides one shiver cycle between the pins it finds standing (location.check-in
		 * applyTrembleSlots, .ci-avatar--tremble), so every pin shakes in a turn of its own.
		 *
		 * @returns {Map<number, number>}
		 */
		#trembleOrderById()
		{
			const order = new Map();
			(this.employees ?? []).forEach((employee, index) => order.set(employee.id, index));

			return order;
		}

		#createEmployeeListMarker(employee)
		{
			return buildEmployeeListMarker(employee, this.#employeeMarkerContext());
		}

		async loadMapData(timestamp = 0, entities)
		{
			const mapDataToken = this.#mapDataGeneration.next();
			const point = new PerfPoint(
				'StaffTrack CheckIn Map Data',
				timestamp === 0 ? 'today' : 'selected date',
			).start();
			point.startPoint('Fetch');
			const mapData = await getMapData(timestamp, entities);
			point.endPoint('Fetch', { itemsCount: Array.isArray(mapData?.checkIns) ? mapData.checkIns.length : 0 });

			if (this.#mapDataGeneration.isStale(mapDataToken))
			{
				point.end();

				return false;
			}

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

				return false;
			}

			const {
				checkIns = [],
				stats = {},
				manualStats = {},
				users = [],
				hasSubordinates = false,
				isWesternPortal = false,
				isGeoEncryptionAvailable = true,
				checkInRolloutEnabled = {},
				subscribedUserIds = [],
				isCheckInV3StaffSelectorEnabled = false,
				isPresenceListEnabled = false,
			} = mapData;

			point.startPoint('Apply');
			this.checkInRolloutEnabled = Type.isPlainObject(checkInRolloutEnabled) ? checkInRolloutEnabled : {};
			this.subscribedUserIds = Array.isArray(subscribedUserIds) ? subscribedUserIds.map(Number) : [];
			this.isCheckInV3StaffSelectorEnabled = isCheckInV3StaffSelectorEnabled === true;
			// Only an answer that came states the rollout of the list; a failed load leaves the widget as it stood.
			this.#presence.setEnabled(isPresenceListEnabled === true);
			void this.#presence.reload(timestamp, entities);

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
			this.#retryPendingOwnRoute();

			if (this.state.isGeoEncryptionAvailable !== isGeoEncryptionAvailable)
			{
				if (isGeoEncryptionAvailable)
				{
					this.setState({ isGeoEncryptionAvailable }, () => {
						this.#setRightButtons();
						this.#syncPresenceVisibility();
					});
				}
				else
				{
					this.#forgetMapPage();
					this.#clearInitialViewFallbackTimer();
					this.setState({ isGeoEncryptionAvailable, isMapReady: false }, () => {
						this.#setRightButtons();
						this.#updateCurrentLocationTracking();
						this.#syncPresenceVisibility();
						this.#endMapReadyPoint();
						this.#mapStyleLoadPoint?.end();
						this.#mapStyleLoadPoint = null;
						this.#reportIntroReady();
					});

					return false;
				}
			}

			return true;
		}

		/**
		 * Follows the intro cover of the stub, if this screen is under it. The run comes from the tabs, one per
		 * opening of the tab (intro-clip). A screen shown the plain way - a theme without an intro, a loop that
		 * failed before the content was built, a stub that could not take it - is not under a cover and never
		 * will be.
		 */
		#followIntroCover()
		{
			const run = this.props.introClipRun;
			if (!run?.isCovering)
			{
				return;
			}

			this.#isIntroCoverUp = true;
			this.#unsubscribeFromIntro = run.subscribe(this.#onIntroChanged);
		}

		#stopFollowingIntroCover()
		{
			this.#unsubscribeFromIntro?.();
			this.#unsubscribeFromIntro = null;
		}

		// The cover is off - after the dive, or at once when the loop failed under this screen. The stub tells
		// the run only once the cover has left the screen: a reveal sent under a cover still coming down spends
		// the whole arrival of the markers behind it.
		#onIntroChanged = () => {
			if (!this.#isIntroCoverUp || this.#isUnderIntroCover())
			{
				return;
			}

			this.#isIntroCoverUp = false;
			this.#stopFollowingIntroCover();
			this.#deliverHeldMarkers();
			this.#tryRunAhaMoments();
			// the list may have answered under the cover, and its card does not report its layout again
			this.#presence.offerAgain();
		};

		#isUnderIntroCover()
		{
			return this.props.introClipRun?.isCovering === true;
		}

		/**
		 * Tells the stub that the loop may give way. Called from every branch an opening can end in - a day on
		 * the map, and a view with no day at all - because the stub has nothing else to go by: a branch left out
		 * keeps the section behind the loop until its hold of 8 s runs out.
		 *
		 * @returns {boolean} whether this screen is under the cover
		 */
		#reportIntroReady()
		{
			if (!this.#isUnderIntroCover())
			{
				return false;
			}

			this.props.introClipRun.contentReady();

			return true;
		}

		#mapUrl()
		{
			const url = '/mobile/location/check-in-map.php?mapEngine=maplibre';
			if (!IS_MARKER_HOLD_SUPPORTED)
			{
				return url;
			}

			// Asked for in every theme, not only the ones with a cover. The hold is what lets the day
			// ARRIVE on the map instead of being there already, and that is worth having whether or not an
			// intro is playing over the wait - see #deliverHeldMarkers for who lets go of it when.
			return `${url}&introHold=Y`;
		}

		// The page of the map has reported in: from here it takes commands, so a reveal kept back for it
		// goes out now.
		#onMapPageUp()
		{
			this.#isMapPageUp = true;
			if (this.#isRevealPending)
			{
				this.#isRevealPending = false;
				this.#deliverHeldMarkers();
			}
		}

		// The map is taken off the screen, and its page goes with it. The map put back is a new page: it
		// reports in anew and holds its markers until a reveal of its own.
		#forgetMapPage()
		{
			this.#mapPageAwaitingInit = false;
			this.#isMapPageUp = false;
			this.#isRevealPending = false;
			this.#markersDelivered = false;
		}

		/**
		 * A completed render of a day - THE moment the map stops being a load and starts being the section. Every
		 * view an opening can land on ends here (#showInitialView picks one by the role the section opened
		 * under): the route of one employee, the joint team map, the list of a manager whose team has no routes
		 * or more than three, and the filtered list of a search.
		 *
		 * This is the moment inside a render: the state that cleared the shimmer has landed, so there is a map
		 * on the screen for the arrival to be seen against. The markers of an opening route are still held by the
		 * delivery of that route (#playRouteAppear); the hold let go of here is the one the page has kept since
		 * its first render.
		 *
		 * Under the cover the day is only READY: the stub dives, and the markers wait for the cover to come off
		 * (#onIntroChanged).
		 */
		onDayRendered()
		{
			if (!this.#reportIntroReady())
			{
				this.#deliverHeldMarkers();
			}
		}

		/**
		 * Lets go of the hold the page has kept since its first render, so its markers arrive: when the cover is
		 * off (#onIntroChanged), or on the first completed render of a screen that opened without one
		 * (onDayRendered). Idempotent, and the page keeps a fallback of its own for the case where neither call
		 * ever arrives.
		 */
		#deliverHeldMarkers()
		{
			if (this.#markersDelivered)
			{
				return;
			}

			// The page takes commands only from the moment it has reported in (PAGE_WITH_MAP_LOADED). A
			// reveal sent earlier is lost, and the day with it - the page would keep holding its markers
			// until its own fallback - so it is kept back and sent when the page is up (#onMapPageUp). On the
			// stand the page took 4-6 s, longer than the cover over it.
			if (!this.#isMapPageUp)
			{
				if (!this.#isRevealPending)
				{
					this.#isRevealPending = true;
					this.props.introClipRun?.waitForPage();
				}

				return;
			}

			this.#markersDelivered = true;
			// The end of the measure of the cover; nothing for an opening that had none.
			this.props.introClipRun?.endMeasure('delivered');
			if (IS_MARKER_HOLD_SUPPORTED)
			{
				this.mapRef?.introReveal();
			}
		}

		render()
		{
			const placeholder = this.#renderPlaceholder();

			// The embedded tab keeps the root of its first render, so the root never changes its kind.
			return View(
				{
					testId: this.getTestId('screen'),
					style: {
						flex: 1,
						overflow: 'visible',
					},
				},
				placeholder && View(
					{
						style: {
							flex: 1,
							alignItems: 'center',
							justifyContent: 'center',
							// The stub the tab is embedded in is black underneath.
							backgroundColor: Color.bgPrimary.toHex(),
						},
					},
					placeholder,
				),
				!placeholder && this.#renderMap(),
			);
		}

		#renderPlaceholder()
		{
			if (!Feature.isCheckinMapSupported())
			{
				return new UnsupportedMapView({ style: STRETCHED_VIEW_STYLE });
			}

			const { isDisabled, isGeoEncryptionAvailable, isGeoDisabled } = this.state;

			if (isDisabled)
			{
				this.#releaseBottomButtonRefs();

				return new DisabledCheckInView({
					onCheckInEnabled: this.#onCheckInEnabled,
					style: STRETCHED_VIEW_STYLE,
				});
			}

			if (!isGeoEncryptionAvailable)
			{
				this.#releaseBottomButtonRefs();

				return new GeoEncryptionUnavailableView();
			}

			if (isGeoDisabled)
			{
				this.#releaseBottomButtonRefs();

				return this.#renderGeoDisabledView();
			}

			return null;
		}

		#renderGeoDisabledView()
		{
			switch (this.state.geoFailure)
			{
				case GEO_FAILURE.LOCATION_SERVICE_DISABLED:
					return new GeoUnavailableView({ reason: GeoUnavailableReason.LOCATION_SERVICE_DISABLED });
				case GEO_FAILURE.POSITION_UNAVAILABLE:
					return new GeoUnavailableView({
						reason: GeoUnavailableReason.POSITION_UNAVAILABLE,
						onRetry: this.#onGeoRetry,
						isRetrying: this.state.isGeoRetrying,
					});
				default:
					return new DisabledGeoView();
			}
		}

		#renderMap()
		{
			const { isMapReady, isSearchActive, isFitToMeActive } = this.state;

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
						mapUrl: this.#mapUrl(),
						// Hold the shimmer past PAGE_WITH_MAP_LOADED until the primary route/team render lands,
						// so the map is never revealed empty while its routes are still loading. Held the same
						// way whether or not the stub's cover is over it: the render that clears this shimmer is
						// the one that reports the day ready (onDayRendered).
						isLoading: !isMapReady || this.#shouldHoldMapShimmer(),
						loadingOverlayImageUri: stubImageUri,
						onReceiveEvent: this.onReceiveEvent,
						// Hide "focus on me" while viewing someone else's route (own last check-in is
						// irrelevant there) or while search is open; keep it in the team overview and on
						// your own route.
						onFitToMeClick: (this.#isViewingOtherEmployeeRoute() || isSearchActive)
							? undefined
							: this.#toggleFitToMe,
						isFitToMeActive,
						// Also hide the fit-to-all control while search is open.
						showFitToLayers: !isSearchActive,
					}),
					this.renderAhaAnchor(),
				),
				this.shouldShowSearchEmptyState() && SearchEmptyState(),
				this.renderBottomButtons(),
				this.renderWorktimePill(),
				this.renderPresenceWidget(),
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

		/**
		 * @param {AhaRunModeValue} [mode=AhaRunMode.FULL]
		 * @return {boolean}
		 */
		isAhaScreenReady(mode = AhaRunMode.FULL)
		{
			return mode === AhaRunMode.NO_GEO
				? this.#isAhaScreenReadyWithoutGeo()
				: this.#isAhaScreenReadyWithGeo();
		}

		/**
		 * The encryption of the geo data is asked about here too, though the readiness of the map
		 * already goes out with it: the map is never shown without the encryption, and the state
		 * drops its readiness on the very transition. Leaning on that is how the shape below went
		 * wrong - the fact this shape needs is the one it asks for.
		 */
		#isAhaScreenReadyWithGeo()
		{
			const { isDisabled, isGeoEncryptionAvailable, isGeoDisabled, isMapReady, isLoading } = this.state;

			return isDisabled === false
				&& isGeoEncryptionAvailable === true
				&& isGeoDisabled === false
				&& isMapReady === true
				&& isLoading === false
				&& this.#isMounted
				&& this.isBottomTabActive
				&& this.isTopTabActive
				&& !this.#shouldHoldMapShimmer()
				// A step shown under the cover would point at a button nobody can see, and the cover stays up
				// until the dive has landed rather than until this screen is otherwise ready. #onIntroChanged
				// is the retry point.
				&& !this.#isUnderIntroCover()
				&& Boolean(this.addCheckInButtonRef);
		}

		/**
		 * The screen of the employee who denied the geoposition - the one the hint about the access
		 * was written for. The view of the unavailable encryption of the geo data stands in front of
		 * that one: the render reaches it first and puts it up whatever the phone answers about the
		 * permission. A screen that says the geoposition cannot be handled at all is no place to
		 * offer granting it, and the single show the employee ever gets would be spent on that offer,
		 * so this shape is not ready while the encryption is away.
		 */
		#isAhaScreenReadyWithoutGeo()
		{
			const { isDisabled, isGeoEncryptionAvailable, isGeoDisabled, geoFailure } = this.state;

			return Feature.isCheckinMapSupported()
				&& isDisabled === false
				&& isGeoEncryptionAvailable === true
				&& isGeoDisabled === true
				&& geoFailure !== GEO_FAILURE.POSITION_UNAVAILABLE
				&& this.#isMounted
				&& this.isBottomTabActive
				&& this.isTopTabActive
				// The stub's cover lies over this view too.
				&& !this.#isUnderIntroCover();
		}

		#resolveAhaRunMode()
		{
			if (this.#isAhaScreenReadyWithGeo())
			{
				return AhaRunMode.FULL;
			}

			if (this.#isAhaScreenReadyWithoutGeo())
			{
				return AhaRunMode.NO_GEO;
			}

			return null;
		}

		/**
		 * The two things this screen puts up on its own, in the order they have to happen: the tour
		 * of the aha moments is tried first and is given the screen whole, and the hint about the geo
		 * access is asked for after it. Nothing is decided here about which of the two gets the
		 * screen - the hint asks that itself, off the same semaphore both of them hold.
		 *
		 * The hint is asked for from here and not from the sixteen places that lead here, for the
		 * same reason the tour is: every point the screen reaches its readiness through already ends
		 * up in this method. Asked only where the buttons are described - the three places it has of
		 * its own - it sits out the whole of a cold start, where the map, and the readiness with it,
		 * arrives last of all.
		 */
		#tryRunAhaMoments()
		{
			this.#tryRunAhaTour();
			this.#tryShowAccessHint();
		}

		#tryRunAhaTour()
		{
			const mode = this.#resolveAhaRunMode();

			if (this.#ahaTriggered)
			{
				this.#tryRunDeferredGeoStep(mode);

				return;
			}

			if (!mode)
			{
				return;
			}

			this.#ahaTriggered = true;
			this.#isAhaRunInFlight = true;
			void AhaMomentsOrchestrator.runIfNeeded(this, mode).then((result) => {
				this.#isAhaRunInFlight = false;

				if (result === AhaRunResult.ABORTED)
				{
					this.#ahaTriggered = false;
				}
				else
				{
					this.#isDeferredGeoStepPending = (mode === AhaRunMode.NO_GEO && result === AhaRunResult.STARTED)
						|| result === AhaRunResult.STARTED_GEO_PENDING;
				}

				// The run has let the screen go, and this is the only word of it anything gets: the
				// readiness points are all behind by now, and nothing else would ask again until the
				// employee touched something of their own accord.
				this.#tryShowAccessHint();
			});
		}

		/**
		 * @param {AhaRunModeValue|null} mode
		 */
		#tryRunDeferredGeoStep(mode)
		{
			if (!this.#isDeferredGeoStepPending || mode !== AhaRunMode.FULL)
			{
				return;
			}

			this.#isDeferredGeoStepPending = false;
			this.#isAhaRunInFlight = true;
			void AhaMomentsOrchestrator.runGeoStepIfNeeded(this).then((result) => {
				this.#isAhaRunInFlight = false;

				if (result === AhaRunResult.ABORTED)
				{
					this.#isDeferredGeoStepPending = true;
				}

				// The step the tour owed is the last hold it has on the screen, so the hint is handed
				// the screen here too - the same word after the same kind of run.
				this.#tryShowAccessHint();
			});
		}

		/**
		 * Whether the tour of the aha moments has the screen: a run of it is on the screen right
		 * now, or it still owes the geo step it put off and is waiting for the map to come back.
		 *
		 * Read by the hint about the geo access, which holds the same single semaphore of the
		 * moments and yields it: a hint that loses that race is turned away by the semaphore and
		 * spends an attempt on nothing.
		 *
		 * #ahaTriggered is deliberately not part of the answer. It is the latch of the session -
		 * raised by the first run and left up whatever the run came to, a tour that never applied
		 * to this employee included - and reading it here would keep the hint off the screen for
		 * the rest of its life, which is the very thing this screen owes the employee once.
		 *
		 * @return {boolean}
		 */
		#isAhaTourHoldingScreen()
		{
			return this.#isAhaRunInFlight || this.#isDeferredGeoStepPending;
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
					this.#onMapPageUp();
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
				// EVENT-02 wire value, the same literal convention as layerClicked: the page reports
				// where the camera settled (debounced past the pinch), and the open route's grouping
				// follows it both ways - see #onCameraZoomChanged.
				case 'cameraChanged':
					this.#onCameraZoomChanged(data?.zoom);
					break;
				case EventType.CLUSTER_CLICKED:
					await this.handleClusterClick(data);
					break;
				// Another name the EventType enum does not carry, matched by its literal for the same
				// reason. The map page raises it for a drag or a pinch and for nothing else.
				case 'mapMovedByUser':
					this.#onManualMapMove();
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
			return Feature.isCheckinMapSupported()
				&& !this.state.isDisabled
				&& this.state.isGeoEncryptionAvailable
				&& !this.state.isGeoDisabled;
		}

		#isMapVisible()
		{
			return this.#isMapOnScreen() && this.#isForeground && this.isBottomTabActive && this.isTopTabActive;
		}

		// The widget revalidates the list only while the map is in front of the user.
		#syncPresenceVisibility()
		{
			this.#presence.setVisible(this.#isPresenceInView());
		}

		#isPresenceInView()
		{
			return this.#isMounted && this.#isMapVisible();
		}

		#refreshPresenceIfVisible()
		{
			this.#syncPresenceVisibility();

			if (this.#isPresenceInView())
			{
				void this.#presence.refresh();
			}

			// what the list could not put up out of view is offered on the way back
			if (this.#isPresenceScreenOpen())
			{
				this.#presence.offerAgain();
			}
		}

		// Only on the screen in front, and never over another sheet of it.
		#canOfferPresenceAha()
		{
			return this.#isPresenceScreenOpen()
				&& this.#openTimelineSheet === null
				&& this.#openSheets.size === 0;
		}

		// A sheet or the panel of the screen is closed: the popup of the card the list held back while it stood over
		// the map is offered again, once nothing else stands there.
		#offerPresenceAgainOnFreeMap()
		{
			if (this.#canOfferPresenceAha())
			{
				this.#presence.offerAgain();
			}
		}

		// The list puts up the popup of its card only while the map is in front of the user, with the stub's cover
		// off it; the ways back into view, #onIntroChanged and the closing of a sheet or the panel over the map offer
		// it again.
		#isPresenceScreenOpen()
		{
			return this.#isPresenceInView() && !this.#isUnderIntroCover();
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

		#canShowView()
		{
			return !this.state.isLoading && this.state.isMapReady && this.#mapStyleReady;
		}

		#subscribeToPendingOwnRoute()
		{
			Content.#pendingOwnRouteScreen = this;

			try
			{
				this.#pendingOwnRouteStorage?.on('changed', Content.#onPendingOwnRouteAnnounced);
			}
			catch (error)
			{
				console.error(error);
			}
		}

		#releasePendingOwnRoute()
		{
			if (Content.#pendingOwnRouteScreen === this)
			{
				Content.#pendingOwnRouteScreen = null;
			}
		}

		static #onPendingOwnRouteAnnounced = ({ key }) => {
			Content.#pendingOwnRouteScreen?.#onPendingOwnRouteChanged({ key });
		};

		#onPendingOwnRouteChanged({ key })
		{
			if (!this.#isMounted || key !== PENDING_OWN_ROUTE_KEY || !this.#canShowView())
			{
				return;
			}

			this.#applyPendingOwnRoute();
		}

		/**
		 * @param {{ isInitial?: boolean }} [options]
		 * @return {boolean}
		 */
		#applyPendingOwnRoute({ isInitial = false } = {})
		{
			if (!this.#consumePendingOwnRoute())
			{
				return false;
			}

			return this.#showOwnRoute({ isInitial });
		}

		/**
		 * @return {boolean}
		 */
		#consumePendingOwnRoute()
		{
			let intent = null;

			try
			{
				intent = this.#pendingOwnRouteStorage.getSync(PENDING_OWN_ROUTE_KEY);

				if (Type.isPlainObject(intent))
				{
					void this.#pendingOwnRouteStorage.set(PENDING_OWN_ROUTE_KEY, null);
				}
			}
			catch (error)
			{
				console.error(error);

				return false;
			}

			if (!Type.isPlainObject(intent))
			{
				return false;
			}

			const { requestedAt } = intent;

			return Type.isNumber(requestedAt) && Date.now() - requestedAt <= PENDING_OWN_ROUTE_TTL;
		}

		/**
		 * @param {{ isInitial?: boolean }} [options]
		 * @return {boolean}
		 */
		#showOwnRoute({ isInitial = false } = {})
		{
			const selfId = Number(env.userId);
			if (!this.getEmployeeById(selfId))
			{
				this.#ownRouteAwaitedSince = Date.now();

				return false;
			}

			this.#ownRouteAwaitedSince = null;
			this.#openOwnRoute(selfId, { isInitial });

			return true;
		}

		#retryPendingOwnRoute()
		{
			if (this.#ownRouteAwaitedSince === null || !this.#isMounted)
			{
				return;
			}

			if (Date.now() - this.#ownRouteAwaitedSince > PENDING_OWN_ROUTE_TTL)
			{
				this.#ownRouteAwaitedSince = null;

				return;
			}

			const selfId = Number(env.userId);
			if (!this.#canShowView() || !this.getEmployeeById(selfId))
			{
				return;
			}

			this.#ownRouteAwaitedSince = null;
			this.#openOwnRoute(selfId);
		}

		#openOwnRoute(selfId, { isInitial = false } = {})
		{
			this.#isolatedEmployeeId = null;
			this.showEmployeeRoute(selfId, { isInitial });
		}

		// Entry framing by role: a manager lands on the whole-team overview (all markers),
		// a plain executor lands directly on their own route framed to the full trajectory.
		#showInitialView(toFitBounds = true)
		{
			// Also wait for the map style to finish loading: the engine queues the route line (addLayers)
			// behind the style 'load' while markers draw immediately, so rendering before #mapStyleReady
			// shows markers seconds before their line. #onMapStyleReady drives this once the style is ready
			// (or the fallback fires). A date reload runs with the style long-loaded, so it is not gated.
			if (!this.#canShowView())
			{
				return;
			}

			// Programmatic open / date reload: hold the shimmer through the load.
			this.#holdMapShimmerForRouteLoad = true;

			const isInitial = this.#isInitialViewPending;
			this.#isInitialViewPending = false;

			if (this.#applyPendingOwnRoute({ isInitial }))
			{
				return;
			}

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
			// The list draws its own marker per employee, and a push moves that one; the route's terminal
			// avatar is off the map and must not be re-added by one.
			this.#openRouteTerminalMarker = null;

			if (this.search?.hasSearchText())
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
					this.onDayRendered();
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
					maxZoom: OWN_POSITION_FRAME_MAX_ZOOM,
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

		// The control carries two states: pressed, the camera is meant to keep to the user; released, it is
		// not. Switching it on brings the camera over at once. With nowhere to go the press does nothing at
		// all - a lit button over a camera that never moved reads as a defect - while switching off answers.
		#toggleFitToMe = () => {
			if (this.state.isFitToMeActive)
			{
				this.#releaseFitToMe();

				return;
			}

			const focus = buildFitToMe(this.#cameraTargetPosition(), this.#findSelfLastCheckInCoords());
			if (focus === null)
			{
				return;
			}

			this.setState({ isFitToMeActive: true });
			this.#fitMapBounds(focus.bounds, focus.options);
		};

		// The user took the map over by hand, so the camera is no longer theirs to keep: the mode goes out with
		// the gesture. A drag, a pinch and the zoom or fit-to-layers controls arrive here, a tap on a marker does
		// not; the camera this mode drives moves by a frame the page tells apart, so it cannot switch itself off.
		#onManualMapMove()
		{
			this.#releaseFitToMe();
		}

		/**
		 * Presses the control from something other than the control itself: an activation and not a toggle, so
		 * asking twice for the camera to keep to the user is not answered by it letting go. The first move is the
		 * mode's own frame, asked after the write lands because the mode reads its own state before it drives.
		 */
		#pressFitToMe()
		{
			this.setState({ isFitToMeActive: true }, () => this.#followCameraToLivePosition());
		}

		// Answered only when there is something to answer: releases arrive from rows the user scrolls
		// through and from every frame of a drag, and a screen written to on an unchanged state would be
		// redrawn for each of them.
		#releaseFitToMe()
		{
			if (this.state.isFitToMeActive)
			{
				this.setState({ isFitToMeActive: false });
			}
		}

		showEmployeeRoute(employeeId, { clusterMarkerIds, isInitial = false, focusOnMarker = false } = {})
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
			// Only the overview keeps its markers under the loader: they are the employees the tapped one
			// stands among. Over a route or the command view they are the points of the scene being left.
			const clearsScene = this.state.viewMode !== VIEW_MODE.EMPLOYEE_LIST;

			// Lanes of the command view open through #openEmployeeFromTeam; this route is not one of them,
			// and the close button must not take it back to a team the screen may no longer show.
			this.#isolatedEmployeeId = null;
			this.#resetRouteRefreshThrottle();
			this.search?.close();

			this.setState(
				{
					viewMode: VIEW_MODE.EMPLOYEE_ROUTE,
					selectedEmployeeId: employeeId,
					routeStatus: ROUTE_STATUS.LOADING,
					isFitToMeActive: this.#fitToMeSurvivesRouteOf(employeeId),
				},
				() => {
					this.#updateCurrentLocationTracking();
					this.#loadAndRenderRoute(employee, {
						clusterMarkerIds,
						isInitial,
						loadingMarker,
						clearsScene,
						focusOnMarker,
					});
				},
			);
		}

		async #loadAndRenderRoute(
			employee,
			{ clusterMarkerIds, isInitial = false, loadingMarker, clearsScene = false, focusOnMarker = false } = {},
		)
		{
			const renderToken = this.#renderGeneration.next();
			this.routeTrackPoints = [];
			// A route opened a moment ago may still be growing: its remaining steps would put its line back
			// under this loader, and its held markers would hold the loader out of sight.
			this.#cancelRouteAppear();
			this.mapRef?.clearLayers();
			if (clearsScene)
			{
				this.mapRef?.clearMarkers();
			}

			// The map is cleared for a fresh open - the lines always, the points too where they are the scene
			// being left (clearsScene) - so there is no line to grow onto: forget the previous route's ids so a
			// refresh racing this load falls back to a clean draw instead of growing stale ids. The day of
			// somebody else goes too: a redraw of the open route asked for meanwhile - a move of the own queue
			// while the own day opens over another person's - would draw that day again under the loader. A
			// day of this very person stays, as the stop their fixes are judged against until the fresh one.
			if (this.#openRouteData?.employee?.id !== employee.id)
			{
				this.#openRouteData = null;
			}

			this.#selfRouteLayerIds = null;
			this.#selfRouteMarkerIds = null;
			this.#selfRouteBuiltMarkers = null;
			this.#drawnOwnRouteTrack = null;
			this.#liveTailDrawn = false;
			this.#soleRoutePoint = null;
			// The avatar of the route being replaced is off the map with it: a batch arriving during the
			// load has no marker of this route to move until the fresh assets name one.
			this.#openRouteTerminalMarker = null;
			this.#openRouteFrame = null;

			// The placeholder avatar gives a tap instant feedback while the route loads. A person picked in
			// the presence list gets the same loader, and the camera is brought onto it (focusOnMarker): the
			// list is not the map, so nothing says the marker stands on the screen. The primary
			// programmatic open has no preceding marker, so it would only flash a lone pin before the
			// track fits; skip it there and reuse the request prefetched in #init instead.
			let landing = null;
			if (clusterMarkerIds)
			{
				this.mapRef?.updateClusterIcon(clusterMarkerIds, true);
			}
			else if (!isInitial && Array.isArray(loadingMarker?.config?.coords))
			{
				this.mapRef?.addMarkers([loadingMarker]);
				landing = focusOnMarker ? this.#focusOnLoadingMarker(loadingMarker) : null;
			}

			const point = new PerfPoint('StaffTrack Route Open', `employee ${employee.id}`).start();
			try
			{
				point.startPoint('Route Load');
				const routeData = (await this.#consumeRouteData(employee.id, isInitial)) ?? emptyRouteData();
				point.endPoint('Route Load', { itemsCount: routeData.track.length });

				// The day opens once the camera has landed on the marker: its appear begins with a flight
				// of its own, onto the day, and started mid-way the two would run into one move.
				if (landing)
				{
					point.startPoint('Marker Flight');
					await landing;
					point.endPoint('Marker Flight');
				}

				// Drop this frame if a newer render started while the route loaded (e.g. a rapid re-selection or
				// date change), so an out-of-order resolve cannot overwrite the latest one. The
				// viewMode/selectedEmployeeId guards still stand as complementary checks. The status is left
				// as it is on purpose: the newer render owns it now and will land it. A screen closed in the
				// meantime has no map left to draw on.
				if (
					!this.#isMounted
					|| this.#renderGeneration.isStale(renderToken)
					|| this.state.viewMode !== VIEW_MODE.EMPLOYEE_ROUTE
					|| this.state.selectedEmployeeId !== employee.id
				)
				{
					return;
				}

				point.startPoint('Draw');
				this.#drawRoute(employee, routeData, { toFitBounds: true });
				point.endPoint('Draw');

				this.setState({ routeStatus: ROUTE_STATUS.READY });
			}
			catch (error)
			{
				// Nothing awaits this method - it is started from a setState callback and its promise is
				// dropped on the floor - so until this catch existed, a throw anywhere above went nowhere
				// at all: the loader this open had just put up stayed up for good, with no route behind it,
				// no error shown and no way out but leaving the screen. The load is over either way, so the
				// wait has to end even when there is nothing to show.
				//
				// Found through a test whose route render threw on a missing module. That particular throw
				// was the test's own gap, but the swallowing is not: any bad point in a track, any missing
				// dependency after a partial deploy, reaches the user as a screen that waits forever.
				console.error('check-in v3: opening a route failed', error);
				if (!this.#renderGeneration.isStale(renderToken))
				{
					showErrorToast(
						{ message: Loc.getMessage('M_STAFFTRACK_CHECK_IN_TOAST_ERROR') },
						this.props.parentWidget,
					);
					// An opening that ended in an error is still an end of the wait under the cover.
					this.setState({ routeStatus: ROUTE_STATUS.READY }, () => this.onDayRendered());
				}
			}
			finally
			{
				point.end();
			}
		}

		/**
		 * Brings the camera onto the loader of a person picked in the presence list, and returns the wait for
		 * the flight - or null where the camera stays: a camera the fit-to-me mode keeps is the mode's, and a
		 * marker with no place has nowhere to take it. At the closest zoom the map has, the one the fit-to-me
		 * control frames the user at: an overview group the marker stood in comes apart around it wherever
		 * the map can take it apart at all. Without the cluster transition, which would hide the loader for
		 * the length of the flight.
		 *
		 * @param {{ config: { coords: Array<number> } }} marker
		 * @returns {?Promise<void>}
		 */
		#focusOnLoadingMarker(marker)
		{
			const coords = marker.config.coords;
			if (this.state.isFitToMeActive || coords.length !== 2 || !coords.every((value) => Number.isFinite(value)))
			{
				return null;
			}

			this.#fitMapBounds([coords], { animate: true, maxZoom: MAX_MAP_ZOOM, skipClusterTransition: true });
			this.#flightCameraReport = { zoom: MAX_MAP_ZOOM, isSuperseded: false };

			return new Promise((resolve) => {
				setTimeout(resolve, PICKED_MARKER_FLIGHT_MS);
			});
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
			this.#updateLastCheckInFromRouteMarkers(employee, markers);
			// The cache keeps the answer of the server and nothing else, and the projection goes on AFTER
			// it: laid over first, it would be what every later redraw started from, and a point leaving
			// the queue would never come off the line again.
			this.#openRouteData = { employee, markers, track, isDayClosed };
			// A freshly opened route starts at the ceiling: the zoom a tap set belonged to the route that
			// was open then, and carrying it over would open the next day already broken apart.
			//
			// The live-refresh grow is no such open: it is one more point on the day already on the map,
			// under the camera the reader put it at, and it keeps that camera. Reset here as well, every
			// push rebuilt the day at the ceiling and gathered the stacks the reader had taken apart back
			// up under one disc - with the map still standing where they were parted, so nothing on screen
			// said what had happened or how to undo it.
			if (!animated)
			{
				this.#stackZoomForRender = null;
			}
			// The held route data is what the projection is asked for by, here and on every redraw of it:
			// holdTrackIdentity keys the array it hands back on this very object, so a rebuilt literal
			// would make every projection of one and the same day look like a new one.
			const drawn = this.#projectOwnRoute(employee.id, this.#openRouteData);
			this.#drawnOwnRouteTrack = drawn.track;
			// A fresh interactive open is delivered with the appear choreography; the animated flag is
			// the live-refresh grow, which has its own entrance and must not be re-choreographed.
			this.#renderSelfRoute(employee, drawn.markers, drawn.track, { isDayClosed, animated, appear: !animated });

			if (toFitBounds)
			{
				this.#frameOpenedRoute(drawn.track);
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
				this.onDayRendered();
			});
		}

		/**
		 * The frame an opened route arrives in: the whole day, built from what is drawn rather than from the raw
		 * track, or a point just added at the edge of the day could land off the screen. Unless the camera is
		 * already the mode's - framing the day and then coming back onto the user reads as a jerk, so the mode
		 * frames the user instead. The live overlay goes up after the fit, so #frameLivePositionOnOpen pulls it
		 * in later off the corners kept for it.
		 */
		#frameOpenedRoute(track)
		{
			if (this.#followCameraToLivePosition())
			{
				return;
			}

			const frame = track.map((point) => [point.lat, point.lon]);
			this.#openRouteFrame = boundsCorners(frame);
			this.#fitFrameOrOwnPosition(frame, BoundsPaddingToFit.ROUTE);

			const flight = this.#flightCameraReport;
			if (flight && isFramedBelowZoom(this.#openRouteFrame, flight.zoom))
			{
				this.#flightCameraReport = { ...flight, isSuperseded: true };
			}
		}

		/**
		 * Puts the day the screen already holds back in frame, on the drawn track the open framed it by.
		 *
		 * Deliberately not #frameOpenedRoute, and not to be folded back into it: its other two jobs belong
		 * to an open and would be wrong here. It stands aside for the fit-to-me mode, which is right for a
		 * day arriving under a camera the user has pinned and wrong for a finger asking to see that day;
		 * and it arms #frameLivePositionOnOpen with a frame that nothing would then spend until the next
		 * live fix, long after the tap it was built for. What the two share - the drawn track and the fit
		 * itself - is shared, through the same #fitFrameOrOwnPosition the open and the command view use.
		 */
		#frameWholeDay()
		{
			const frame = (this.#drawnOwnRouteTrack ?? []).map((point) => [point.lat, point.lon]);
			if (!Type.isArrayFilled(frame))
			{
				return;
			}

			this.#fitFrameOrOwnPosition(frame, BoundsPaddingToFit.ROUTE);
		}

		// The delivery of an opening route (see the ROUTE_APPEAR consts). Every step checks the token:
		// a newer render - a regroup, another employee, a date change - cancels the choreography
		// mid-flight and the remaining steps do nothing.
		#playRouteAppear(assets)
		{
			const token = {};
			this.#routeAppearToken = token;

			const polylines = assets.routeLayers.filter((layer) => layer.config?.type === 'polyline');
			const others = assets.routeLayers.filter((layer) => layer.config?.type !== 'polyline');

			// The layers go up seeded with their first vertex doubled: the layer exists (so the grow
			// below is an in-place animated update, see the engine's ADD_LAYERS transport) and draws
			// nothing yet.
			this.mapRef?.addLayers(polylines.map((layer) => ({
				...layer,
				config: {
					...layer.config,
					points: [layer.config.points[0], layer.config.points[0]],
				},
			})));
			if (Type.isArrayFilled(others))
			{
				this.mapRef?.addLayers(others);
			}

			// The dots go up held, and fall only when the camera has finished flying to the frame.
			if (IS_MARKER_HOLD_SUPPORTED)
			{
				this.mapRef?.holdMarkers();
			}
			this.mapRef?.addMarkers(this.#routeMarkersAsDrawn(assets.checkInMarkers));

			// Segments grow in route order, a coloured stretch together with its kant twin (they share
			// the trailing index of their layer ids), each for a slice of the total time proportional
			// to its length - a long leg takes visibly longer than a hop across the street.
			const segments = new Map();
			polylines.forEach((layer) => {
				const match = /-(\d+)$/.exec(String(layer.id));
				const key = match ? Number(match[1]) : 0;
				if (!segments.has(key))
				{
					segments.set(key, { layers: [], length: 0 });
				}
				const entry = segments.get(key);
				entry.layers.push(layer);
				entry.length = Math.max(entry.length, this.#polylineLengthMeters(layer.config.points));
			});
			const ordered = [...segments.entries()].sort((a, b) => a[0] - b[0]).map(([, entry]) => entry);
			const totalLength = ordered.reduce((sum, entry) => sum + entry.length, 0);

			const schedule = (delay, step) => {
				const timer = setTimeout(() => {
					if (this.#routeAppearToken === token && this.state.viewMode === VIEW_MODE.EMPLOYEE_ROUTE)
					{
						step();
					}
				}, delay);
				this.#routeAppearTimers.push(timer);
			};

			if (IS_MARKER_HOLD_SUPPORTED)
			{
				schedule(ROUTE_APPEAR_FIT_WAIT_MS, () => this.mapRef?.dropMarkers());
			}

			let at = ROUTE_APPEAR_FIT_WAIT_MS + ROUTE_APPEAR_DROP_SETTLE_MS;
			ordered.forEach((entry) => {
				const share = totalLength > 0 ? entry.length / totalLength : 1 / ordered.length;
				const duration = Math.max(ROUTE_APPEAR_MIN_SEGMENT_MS, Math.round(ROUTE_APPEAR_GROW_TOTAL_MS * share));
				schedule(at, () => this.mapRef?.addLayers(entry.layers.map((layer) => ({
					...layer,
					config: {
						...layer.config,
						options: { ...layer.config.options, animated: true, duration },
					},
				}))));
				at += duration;
			});
		}

		#polylineLengthMeters(points)
		{
			if (!Array.isArray(points) || points.length < 2)
			{
				return 0;
			}

			let total = 0;
			for (let i = 1; i < points.length; i++)
			{
				total += distanceMeters(points[i - 1], points[i]);
			}

			return total;
		}

		#cancelRouteAppear()
		{
			this.#routeAppearToken = null;
			this.#routeAppearTimers.forEach((timer) => clearTimeout(timer));
			this.#routeAppearTimers = [];
			// Whatever the cancelled delivery still held is let go, so no marker stays hidden behind a
			// drop that will never come (the page keeps its own fallback for a lost command anyway).
			if (IS_MARKER_HOLD_SUPPORTED)
			{
				this.mapRef?.dropMarkers();
			}
		}

		// The open route regroups by the camera it actually stands at: the tap-zoom that took a stack
		// apart is undone by zooming back out, and a pinch IN past a group's split zoom takes it apart
		// without a tap. Regrouping is the heaviest thing a gesture can ask of this screen, so the
		// question asked first is whether the day the reader is looking at would come out any different
		// at the new camera at all.
		//
		// It used to be answered by a proportion: a grouping radius within about a quarter of the one the
		// day was drawn by counted as the same camera. But a proportion measures how far the camera
		// moved, not what the move did, and the two part company exactly where it matters - on the
		// boundary itself. Two ordinary check-ins 24 m apart are one disc at the 30 m ceiling; a pinch to
		// a 23 m radius has to draw them as two, and 23/30 sits inside the quarter, so the disc stayed on
		// the map and the day only came apart on the next, bigger move. The way back was worse than late:
		// from a 23 m radius the ceiling is 1.3 times away, less than the proportion asked for, so a pair
		// a pinch had taken apart could not fold together again at any zoom out.
		//
		// So the grouping is asked about itself instead. The assets the day is drawn from carry the band
		// of radii that render holds for (stackRadiusBand), read off the very gaps the stacker weighed to
		// build it: inside the band the day groups exactly as it is drawn, outside it the grouping is
		// another one for certain. Nothing is left to a threshold - no boundary is stepped over, and the
		// wobble of a settling camera that moves no point out of its group still rebuilds nothing. The
		// event costs two comparisons; the gaps behind them are counted once, where the day is built.
		#onCameraZoomChanged(zoom)
		{
			// the zoom of a flight the frame of the day has moved the camera on from (#flightCameraReport)
			const flight = this.#flightCameraReport;
			this.#flightCameraReport = null;
			if (flight?.isSuperseded && Math.abs(zoom - flight.zoom) < SETTLED_ZOOM_EPSILON)
			{
				return;
			}

			if (!Number.isFinite(zoom)
				|| this.state.viewMode !== VIEW_MODE.EMPLOYEE_ROUTE
				|| this.state.routeStatus !== ROUTE_STATUS.READY
				|| !this.#openRouteData)
			{
				return;
			}

			const track = this.#openRouteData.track;
			const anchor = (Array.isArray(track) ? track : []).find((point) => Number.isFinite(point?.lat));
			if (!anchor)
			{
				return;
			}

			// A band belongs to the grouping standing on the map, so a camera inside it has been drawn
			// already. No band at all is not "nothing changed" but "nothing is known", and that is the one
			// case worth rebuilding blind.
			const band = this.#stackRadiusBand;
			const next = stackRadiusMeters(zoom, anchor.lat);
			if (band && next >= band.from && next < band.until)
			{
				return;
			}

			// The heaviest thing a gesture can ask of this screen: the whole day's assets are rebuilt - the
			// ladder of heading candidates among them - to find the markers of the new grouping. It runs as
			// the camera settles after a pinch, a fit or the focus on a point, so on a long day on a slow
			// device this measure is what says whether the next gesture has to wait behind it.
			const point = new PerfPoint('StaffTrack Route Regroup', 'camera zoom').start();
			try
			{
				this.#stackZoomForRender = zoom;
				this.#regroupOpenRoute();
			}
			finally
			{
				point.end();
			}
		}

		// The radius the open route's stacks are grouped by. Null while no tap has pushed the camera in,
		// which is the geographic ceiling and the behaviour every zoomed-out view has always had. The
		// latitude comes off the track: the scale is a cosine of it, and no single day spans enough
		// latitude for the choice of point within the track to matter.
		#stackRadiusForRender(track)
		{
			if (this.#stackZoomForRender === null)
			{
				return null;
			}

			const anchor = (Array.isArray(track) ? track : []).find((point) => Number.isFinite(point?.lat));

			return anchor ? stackRadiusMeters(this.#stackZoomForRender, anchor.lat) : null;
		}

		/**
		 * A tap on a stack that CAN come apart is a request to see what is inside it, so the camera goes to
		 * the zoom where its members stop overlapping and the route is regrouped for that camera -
		 * the disc becomes the points it stood for. A stack whose members sit within a few metres of one
		 * spot cannot be separated at any zoom the engine has; there the tap keeps its old meaning and
		 * opens the day at that point, which is the only thing that can still answer "what is in here".
		 *
		 * This mirrors how the engine already treats employee pins: it splits a cluster on zoom by itself
		 * and only hands over the taps on one that would not split.
		 *
		 * @param {string} markerId
		 * @returns {boolean} whether the tap was spent on the camera
		 */
		#zoomIntoStack(markerId)
		{
			const splitZoom = this.#stackSplitZoomByMarkerId?.[markerId];
			if (!Number.isFinite(splitZoom))
			{
				return false;
			}

			// Separating the members is not the same as showing them. The split zoom is the least the map
			// can do - at it, the discs are a knot in a barely-moved frame, and a tap that changes nothing
			// visible reads as a tap that did nothing. So the camera goes to whatever it takes to give the
			// group a real share of the screen, and never less than the split zoom.
			const members = this.#stackMemberCoordsByMarkerId?.[markerId] ?? [];
			const frameZoom = zoomToFrame(
				widestPairMeters(members, distanceMeters),
				members[0]?.[0],
				device.screen.width,
			);
			const targetZoom = Math.min(MAX_MAP_ZOOM, Math.max(splitZoom, frameZoom ?? splitZoom));

			// The same regroup the pinch asks for, reached by a tap instead - measured under one badge so
			// the two ways into it can be compared, and told apart by the label.
			const point = new PerfPoint('StaffTrack Route Regroup', 'stack tap').start();
			try
			{
				this.#stackZoomForRender = targetZoom;
				this.#regroupOpenRoute();

				// A single point (the group's centre) with maxZoom pinned to the target: a zero-extent fit is
				// unbounded and lands exactly on the ceiling it is given. Same trick cluster-focus documents
				// for employee clusters, and the reason the frame is one point rather than the members.
				const focus = buildClusterFocus(members);
				if (focus)
				{
					this.#fitMapBounds(focus.bounds, { ...focus.options, maxZoom: targetZoom });
				}
			}
			finally
			{
				point.end();
			}

			return true;
		}

		/**
		 * Regroups the stacks of the open route for the camera #stackZoomForRender names, and draws nothing but
		 * the markers doing it. Which check-ins stand in one place is the one part of the day that belongs to
		 * the camera: the line, its kant and the heading arrows are built from the track alone (buildRouteAssets
		 * hands the radius to the stacker and to nothing else). Redrawn with the markers, they went off the map
		 * and back on for every zoom that crossed the grouping - a pinch, a fit to the layers, the focus on a
		 * tapped point - the line blinked, the arrows went down with it, and the outline of the chosen point
		 * went with the markers.
		 *
		 * So the markers the new grouping has no more come off, and of the rest only those it drew anew are
		 * sent: an icon or a place the grouping changed. The order they stack in is not asked - it is counted
		 * along the route, so a stack coming apart renumbers every marker behind it, and those stand in other
		 * places. A marker the grouping leaves alone stays as other paths left it: the avatar a batch moved
		 * onto the live point, the icon of the stop the day ends at. The chosen event keeps its outline on
		 * whichever marker stands for it now - its own point once a stack has come apart, the stack otherwise.
		 *
		 * Nothing of a delivery still in flight is cut short either: the markers of an opening route are held
		 * by the page until they drop, and these land under the same hold.
		 *
		 * When anything but the grouping has changed since the day was drawn, this is no regroup: the route is
		 * redrawn whole, as it always was.
		 */
		#regroupOpenRoute()
		{
			if (!this.#openRouteData || this.state.viewMode !== VIEW_MODE.EMPLOYEE_ROUTE)
			{
				return;
			}

			const { employee, isDayClosed } = this.#openRouteData;
			const drawn = this.#projectOwnRoute(employee.id, this.#openRouteData);
			const liveActive = this.#isLiveRouteOf(employee);
			const previousMarkers = this.#selfRouteBuiltMarkers;

			const isSameScene = Array.isArray(previousMarkers)
				&& drawn.track === this.#drawnOwnRouteTrack
				&& isDayClosed === this.#selfRouteDayClosed
				&& liveActive === this.#selfRouteLiveActive
				// A grown route reveals its markers once the line has grown, from the set it was built with, and
				// a regroup in between would be undone by that reveal.
				&& this.#revealMarkerTimers.size === 0;
			if (!isSameScene)
			{
				this.#redrawOpenRoute();

				return;
			}

			const assets = buildRouteAssets(employee, drawn.markers, drawn.track, {
				isDayClosed,
				liveActive,
				routeConfig: this.routeConfig,
				stackRadiusMeters: this.#stackRadiusForRender(drawn.track),
			});

			// The one route point the live overlay and its tail are joined to on a day that has not moved: a
			// change of it changes more than the markers.
			if (String(assets.soleRoutePoint) !== String(this.#soleRoutePoint))
			{
				this.#redrawOpenRoute();

				return;
			}

			const previousById = new Map(previousMarkers.map((marker) => [marker.id, marker]));

			this.#openRouteTerminalMarker = findTerminalAvatar(assets.checkInMarkers);
			this.eventCoordsById = assets.eventCoordsById;
			this.eventMarkerById = assets.eventMarkerById;
			this.#stackSplitZoomByMarkerId = assets.stackSplitZoomByMarkerId;
			this.#stackMemberCoordsByMarkerId = assets.stackMemberCoordsByMarkerId;
			this.#stackRadiusBand = assets.stackRadiusBand;
			this.#selfRouteMarkerIds = assets.routeMarkerIds;
			this.#selfRouteBuiltMarkers = assets.checkInMarkers;

			// The choice moves only with the grouping: a check-in changes its marker by joining a stack or leaving
			// one, and both the marker it leaves and the one it lands on are then drawn anew below.
			const chosenMarker = this.#activeEventId === null
				? null
				: (assets.eventMarkerById[this.#activeEventId] ?? null);
			this.activeEventMarkerId = chosenMarker ? chosenMarker.id : null;
			this.#activeEventId = chosenMarker ? this.#activeEventId : null;

			const nextIds = new Set(assets.routeMarkerIds);
			const removedIds = [...previousById.keys()].filter((id) => !nextIds.has(id));
			if (removedIds.length > 0)
			{
				this.mapRef?.removeMarkers(removedIds);
			}

			const changed = assets.checkInMarkers.filter(
				(marker) => this.#isRegroupedMarker(previousById.get(marker.id), marker),
			);
			if (changed.length === 0)
			{
				return;
			}

			this.mapRef?.addMarkers(
				this.#routeMarkersAsDrawn(changed).map((marker) => (
					marker.id === this.activeEventMarkerId ? this.#eventMarkerAsDrawn(this.#activeEventId) : marker
				)),
			);
		}

		// Whether a marker of the new grouping draws something the one of its id did not: a new marker, or
		// another icon or place. The stacking order is left out on purpose (see #regroupOpenRoute).
		#isRegroupedMarker(previous, next)
		{
			return !previous
				|| JSON.stringify(previous.config?.markerIcon) !== JSON.stringify(next.config?.markerIcon)
				|| JSON.stringify(previous.config?.coords) !== JSON.stringify(next.config?.coords);
		}

		/**
		 * Redraws the open route from the raw answer cached at open time, laying the projection over it again:
		 * without it, switching the own position on would wipe every unconfirmed point off the map. The growing
		 * path is asked for by name - the default clean redraw, passed a dozen times a minute, is the blinking.
		 *
		 * `onlyWhenTrackMoved` belongs to the redraws the queue asks for and to no other: what those have to
		 * show is the line, and an unchanged projection has nothing to show at all. The redraws a change of
		 * the scene asks for - the live position appearing or going - redraw more than the line and pass
		 * this by.
		 */
		#redrawOpenRoute({ animated = false, onlyWhenTrackMoved = false } = {})
		{
			if (!this.#openRouteData || this.state.viewMode !== VIEW_MODE.EMPLOYEE_ROUTE)
			{
				return;
			}

			const { employee, isDayClosed } = this.#openRouteData;
			const drawn = this.#projectOwnRoute(employee.id, this.#openRouteData);

			// The projection is recomputed on every call and an unchanged one hands back the very array it
			// handed back last time (own-track-projection, holdTrackIdentity). Drawing it again would relay
			// every polyline of the route and take the markers off and back on - which on a day nothing of
			// the queue belongs to any more is the whole of what the user sees, once every ten seconds.
			if (onlyWhenTrackMoved && drawn.track === this.#drawnOwnRouteTrack)
			{
				return;
			}

			this.#drawnOwnRouteTrack = drawn.track;
			this.#renderSelfRoute(employee, drawn.markers, drawn.track, { isDayClosed, animated });
		}

		#getLastRouteMarkerCheckIn(markers)
		{
			if (!Array.isArray(markers))
			{
				return null;
			}

			for (let index = markers.length - 1; index >= 0; index--)
			{
				const checkIn = this.#getRouteMarkerCheckIn(markers[index]);
				if (checkIn)
				{
					return checkIn;
				}
			}

			return null;
		}

		#getRouteMarkerCheckIn(marker)
		{
			if (!marker || !Number.isFinite(marker.lat) || !Number.isFinite(marker.lon))
			{
				return null;
			}

			const date = DateHelper.parseCheckInDate(marker.dateCreate);
			const dateCreateTs = date.getTime();
			if (!Number.isFinite(dateCreateTs))
			{
				return null;
			}

			return {
				checkInId: marker.id,
				lastCheckIn: {
					coords: [marker.lat, marker.lon],
					address: marker.address || '',
					time: DateHelper.formatTime(date),
					type: marker.kind === MarkerKind.STAY ? MarkerType.AUTO_CHECK_IN : MarkerType.CHECK_IN,
					dateCreateTs,
					ts: Math.floor(dateCreateTs / 1000),
				},
			};
		}

		#updateLastCheckInFromRouteMarkers(employee, markers)
		{
			const next = this.#getLastRouteMarkerCheckIn(markers);
			if (!next || next.lastCheckIn.dateCreateTs < (employee.lastCheckIn?.dateCreateTs ?? 0))
			{
				return;
			}

			employee.checkInId = next.checkInId;
			employee.lastCheckIn = next.lastCheckIn;
		}

		/**
		 * Null means the load failed, the same failure contract the api layer keeps. A day with no route
		 * is an empty markers/track pair instead, so callers can tell the two apart and never cache or
		 * draw a network error as an empty day.
		 *
		 * @return {Promise<CheckInV3RouteData|null>}
		 */
		async loadEmployeeRoute(employeeId)
		{
			const timestamp = this.dateFilter.getSelectedTimestamp();
			const pendingBeforeLoad = this.#isSelfEmployee(Number(employeeId))
				? [...this.#pendingOwnManualIds]
				: null;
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

			pendingBeforeLoad?.forEach((id) => this.#pendingOwnManualIds.delete(id));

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

			const { markerId, collapsed } = data;

			// Pulled far enough out, the map trades the day's own figures for the one marker that carries
			// their count, and the tap says so (`collapsed`, location check-in-map applyZoomState): the
			// verdict is the map page's and reaches the host nowhere else. Collapsed, the day IS that
			// marker and a number - no point stands under the finger to open a row for, and the tap means
			// "show me the day again", so the camera answers it. One rule for every marker a day can leave
			// standing: the terminal avatar of an open day, the live "you are here" overlay of one still
			// running, and the green finish disc a closed day ends on (route-assets, pushClosedDayFinish).
			// Before the branches below on purpose - each of them reads the marker id, and the disc's id
			// names the end of the day perfectly well, which at this camera is not what the tap is about.
			if (this.state.viewMode === VIEW_MODE.EMPLOYEE_ROUTE && collapsed === true)
			{
				this.#frameWholeDay();

				return;
			}

			if (this.#isCurrentLocationMarker(markerId))
			{
				// The "you are here" overlay has no check-in id to parse - it is not part of the route
				// marker set. It stands for the live position itself, so a tap opens the timeline on the row that
				// means the same thing. A route with no track to continue (a day that has not moved yet) opens
				// unselected rather than highlighting a foreign row; the tap is the choice of that row.
				this.openTimelineAtEvent(LIVE_ROUTE_POINT_ID, this.state.selectedEmployeeId, {
					chosenByUser: true,
				});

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
				// A stack the camera can take apart spends the tap on the camera; everything else opens the day.
				if (this.state.viewMode === VIEW_MODE.EMPLOYEE_ROUTE && this.#zoomIntoStack(markerId))
				{
					return;
				}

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

				await this.#holdSheet(ClusterEmployeesBox.open({
					employees,
					coords: employees[0]?.lastCheckIn?.coords,
					address: knownAddress,
					widget: parentWidget,
					onEmployeeSelect: (employeeId) => {
						// Interactive open: show the local over-marker loader, not the full-screen shimmer.
						this.#holdMapShimmerForRouteLoad = false;
						this.showEmployeeRoute(employeeId, { clusterMarkerIds: markerIds });
					},
				}));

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
		 * The END route point of the day, restored from the very points the route is drawn from - the way
		 * the finish avatar is (#finishAvatarCoords). The route builder is asked again rather than made to
		 * hand this back: it keeps no id, and its terminalStayPoint carries the lane shift, while the
		 * verdict is measured on raw geometry.
		 *
		 * The options are the ones buildRouteAssets passes, or the point comes back with an empty avatar
		 * and the substituting icon with it. A synthetic end is the bare tip of the line - a place nobody
		 * stopped at - and is no base to measure anything against.
		 *
		 * @param {CheckInV3Employee} employee
		 * @param {CheckInV3RouteData} routeData
		 * @returns {CheckInV3StayBase|null} the stay base, see #stayBase
		 */
		#endStopBase(employee, routeData)
		{
			const end = buildRoutePoints(routeData.markers, routeData.track, {
				avatarUrl: employee.avatar,
				name: employee.name,
				employeeId: employee.id,
				isDayClosed: routeData.isDayClosed === true,
			}).find((point) => point.kind === RoutePointKind.END);

			if (!end || end.isSynthetic === true || !Number.isFinite(end.lat) || !Number.isFinite(end.lng))
			{
				return null;
			}

			return {
				id: end.id,
				lat: end.lat,
				lng: end.lng,
				avatarUrl: end.avatarUrl,
				name: end.name,
				employeeId: end.employeeId,
				isNumbered: end.isNumbered === true,
			};
		}

		/**
		 * The same base, answered out of #heldStayBase for as long as the day is the one it was restored
		 * from. The read is on the path of every accepted fix while the whole of what it can answer with is
		 * decided by arrays that change only when the day does, so the day is walked over once per change of
		 * it instead of once per fix.
		 *
		 * @param {CheckInV3Employee} employee
		 * @param {CheckInV3RouteData} routeData
		 * @returns {CheckInV3StayBase|null} the stay base, see #stayBase
		 */
		#restoreStayBase(employee, routeData)
		{
			const held = this.#heldStayBase;
			const isDayClosed = routeData.isDayClosed === true;

			if (held
				&& held.markers === routeData.markers
				&& held.track === routeData.track
				&& held.isDayClosed === isDayClosed
				&& held.employeeId === employee.id
				&& held.name === employee.name
				&& held.avatarUrl === employee.avatar)
			{
				return held.base;
			}

			const base = this.#endStopBase(employee, routeData);

			this.#heldStayBase = {
				markers: routeData.markers,
				track: routeData.track,
				isDayClosed,
				employeeId: employee.id,
				name: employee.name,
				avatarUrl: employee.avatar,
				base,
			};

			return base;
		}

		/**
		 * The stop the verdict is measured against right now, read off the route as it is DRAWN (the
		 * server answer with the own queue laid over it), so the base names the very point the terminal
		 * marker stands on. Two surfaces carry one: the own open route, and the own lane of the command
		 * view - where #openRouteData is emptied and the lane's cached answer is what is drawn instead.
		 * The employee list has no stop of its own, so it has no base either.
		 * @returns {CheckInV3StayBase|null} the stay base, see #stayBase
		 */
		#currentStayBase()
		{
			const selfId = Number(env.userId);

			if (this.#isOwnTodayRouteSelected() && this.#openRouteData?.employee?.id === selfId)
			{
				const { employee } = this.#openRouteData;

				return this.#restoreStayBase(employee, this.#projectOwnRoute(selfId, this.#openRouteData));
			}

			const laneData = this.#isOwnLiveTeamLane(selfId) ? this.#teamRoutes?.get(selfId)?.data : null;
			const selfEmployee = laneData ? this.getEmployeeById(selfId) : null;

			return selfEmployee
				? this.#restoreStayBase(selfEmployee, this.#projectOwnRoute(selfId, laneData))
				: null;
		}

		/**
		 * Puts the verdict onto the stop the route is measured against now, and answers with that stop.
		 * Three outcomes, and telling them apart is the whole of it:
		 *
		 * - the base is the one already held: the verdict is carried on, counter and remembered error
		 *   included - a redraw is not a fix and confirms nothing;
		 * - a base appears where the live session held none: this is no CHANGE of base, there is no
		 *   previous verdict for a drift to carry away, so the first fix decides by distance alone (the
		 *   employee who walked off before the screen was opened gets the mark and the line at once) -
		 *   and a fix already accepted counts as that first fix and is judged right here, on the turn
		 *   (#verdictOfHeldFix): the next accepted one is not owed to anybody, because a standing
		 *   employee is inside the distance filter and the anti-jitter both, and waiting for it can last
		 *   the rest of the stay - the stop bare under a separate live marker for the whole of it;
		 * - one base replaces another: the counter and the error remembered for the point before - which
		 *   belonged elsewhere - are dropped, and the fix already held is judged against the NEW stop the
		 *   same way (#verdictOfHeldFix). A replacement is usually the tracker confirming a stop the
		 *   employee stands on - the held fix lands beside it and the verdict opens INSIDE, the avatar
		 *   substitution never blinking - but it can also be a check-in sent on the way out, confirmed
		 *   behind the walker's back: read as INSIDE unconditionally, it suppressed the live marker and
		 *   fed the departure into the standstill branch, one replaceable tip at a time, until three
		 *   fixes bought the exit back. With no fix held at all there is nothing to judge and nothing the
		 *   INSIDE could suppress either - no marker, no path - so the replacement keeps its old reading
		 *   of a confirmed stop, and the avatar substitution is carried over unbroken.
		 *
		 * A base that goes away leaves nothing to stand on, and the verdict goes with it.
		 *
		 * Judges a fix only on the turn of the base - which happens once per change of it by the guard
		 * above - so calling it twice over still changes nothing: a redraw is not a fix and confirms
		 * nothing.
		 * @returns {CheckInV3StayBase|null} the stay base, see #stayBase
		 */
		#syncStayBase()
		{
			const previous = this.#stayBase;
			const base = this.#currentStayBase();
			this.#stayBase = base;

			if (base?.id === previous?.id)
			{
				return base;
			}

			// The stop being measured against has changed, so the way walked so far led TO it: it goes
			// before the mark and is not the drift the cut below takes away. Read before the fix that
			// brought us here is appended - it belongs to the way past the mark, not to the way before it.
			this.#livePathStayMarkTimeSec = this.#livePath.length > 0
				? this.#livePath[this.#livePath.length - 1].timeSec
				: null;

			if (previous && base && !this.#currentLocationPosition)
			{
				this.#setStayVerdict({ verdict: StayVerdict.INSIDE, confirmations: 0, exitAccuracyMeters: null });
			}
			else
			{
				this.#setStayVerdict(base ? this.#verdictOfHeldFix(base) : NO_STAY_VERDICT);
			}

			return base;
		}

		/**
		 * The verdict a turn of the base opens on - a base appearing from nothing, or one stop replacing
		 * another - weighed off the fix the screen already holds. Judged directly (nextStayVerdict is
		 * pure) and not through #advanceStayVerdict, which calls back into #syncStayBase. From the empty
		 * state the one fix decides by distance alone, and the exit-ward gate of the coarse fixes holds
		 * on this road too: an error past LIVE_FIX_ACCURACY_LIMIT_METERS may call the departure past the
		 * band it widens threefold, but never opens INSIDE - an avatar substituted on an error covering
		 * half a street - so a coarse fix at the stop leaves the base unjudged for the first precise fix
		 * to decide.
		 *
		 * @param {{ id: (number|string), lat: number, lng: number }} base
		 * @returns {CheckInV3StayVerdictState}
		 */
		#verdictOfHeldFix(base)
		{
			const position = this.#currentLocationPosition;
			if (!position)
			{
				return NO_STAY_VERDICT;
			}

			const next = nextStayVerdict(NO_STAY_VERDICT, {
				lat: position.latitude,
				lon: position.longitude,
				accuracyMeters: position.accuracyMeters,
			}, base);
			const coarseFix = Number.isFinite(position.accuracyMeters)
				&& position.accuracyMeters > LIVE_FIX_ACCURACY_LIMIT_METERS;

			return coarseFix && !movesVerdictOutward(NO_STAY_VERDICT, next)
				? NO_STAY_VERDICT
				: next;
		}

		/**
		 * The one place the verdict is written, so the one place it can be told about. Everything on this
		 * screen reads it straight off the field; the timeline sheet is elsewhere and hears of it here.
		 *
		 * @param {CheckInV3StayVerdictState} next
		 */
		#setStayVerdict(next)
		{
			this.#stayVerdict = next;
			this.#publishStayVerdict();
		}

		/**
		 * Tells the timeline sheet where the employee stands, on the turn of the verdict and not on every
		 * fix. The confirmations and the remembered error stay here: what the sheet decides by is the
		 * verdict alone, and a payload carrying the counters would invite a second opinion on them.
		 */
		#publishStayVerdict()
		{
			const { verdict } = this.#stayVerdict;
			if (verdict === this.#publishedStayVerdict)
			{
				return;
			}

			this.#publishedStayVerdict = verdict;
			this.#stayVerdictTurnedAtSec = Math.floor(Date.now() / 1000);
			BX.postComponentEvent(STAY_VERDICT_EVENT, [{ verdict }]);
			// Insurance, to be removed with the field once the bus is confirmed on device.
			this.#stayVerdictReceiver?.({ verdict });
		}

		/**
		 * Judges the fix just accepted against the stop the route ends at and carries the answer to the
		 * next one. A fix lost to the anti-jitter never reaches here and counts as no confirmation of
		 * anything. One declaring a coarse error reaches it under `outwardOnly`: the verdict it produces
		 * is applied only when it stands farther off the stop than the one it replaces - a departure
		 * confirmed or called - and is dropped otherwise, so the inflated band such a fix is judged by
		 * (three times its error) never resets the count of the precise fixes or takes a departure back.
		 *
		 * The fix comes in as { lat, lon } and the route point it is weighed against as { lat, lng } -
		 * two conventions of the domain that meet in this call and nowhere else.
		 */
		#advanceStayVerdict({ outwardOnly = false } = {})
		{
			const base = this.#syncStayBase();
			const position = this.#currentLocationPosition;
			const livePosition = position
				? { lat: position.latitude, lon: position.longitude, accuracyMeters: position.accuracyMeters }
				: null;
			const next = nextStayVerdict(this.#stayVerdict, livePosition, base);

			if (outwardOnly && !movesVerdictOutward(this.#stayVerdict, next))
			{
				return;
			}

			this.#setStayVerdict(next);
		}

		/**
		 * Whether the employee still stands on the stop the day ends at, by the verdict the last accepted
		 * fix left. Read and never computed here: the predicate is carried from one fix to the next, and a
		 * redraw of the scene confirms nothing. It is the whole of what the substituted icon, the "you are
		 * here" overlay, the live tail, the observed path and the camera target follow.
		 *
		 * False wherever there is no stop to stand on at all - a day ending on the bare tip of the track,
		 * a colleague's route, the employee list - because the verdict goes away with its base
		 * (#syncStayBase).
		 */
		#isStandingOnEndStop()
		{
			return this.#stayVerdict.verdict === StayVerdict.INSIDE;
		}

		/**
		 * Whether the stop the day ends at is DRAWN as the employee's avatar right now. What the "you are
		 * here" overlay gives way to is that marker and not the verdict behind it, so the two are one
		 * question and are answered here once: the verdict says the employee stands there, and the built set
		 * says there is a descriptor for the avatar to go onto (#eventMarkerAsDrawn substitutes into nothing
		 * without one). Taken off on the verdict alone, the overlay would leave a map with no own marker on
		 * it at all, and the camera would keep to a fix nothing is drawn at.
		 *
		 * The base is restored from the freshest projection while the marker map is the last one DRAWN, and
		 * only the own route keeps such a map: the command view draws its terminal avatar from the lane and
		 * reads none of this, so there the verdict answers alone (#stayAvatarCoords keeps the same split).
		 */
		#isEndStopDrawnAsAvatar()
		{
			if (!this.#isStandingOnEndStop())
			{
				return false;
			}

			return this.state.viewMode !== VIEW_MODE.EMPLOYEE_ROUTE || this.#endStopMarkerId() !== null;
		}

		/**
		 * The live position the own command-view lane moves its terminal avatar onto - null while the
		 * employee stands on the stop the lane ends at, and then the builder hands the set back exactly as
		 * it was built: the avatar keeps the coordinate of the stop and wears no pulse.
		 *
		 * A rule of drawing like the one of the own route, so all three senders of that marker read it. A
		 * sender left out would put the avatar back onto the live fix without a word.
		 *
		 * @returns {?{ latitude: number, longitude: number }}
		 */
		#ownLaneLivePosition()
		{
			return this.#isStandingOnEndStop() ? null : this.#currentLocationPosition;
		}

		/**
		 * The coordinate the substituted avatar stands on, where there is one. Two surfaces answer, and
		 * they answer from different places on purpose: the own route reads the assets it drew
		 * (eventCoordsById - the projection onto the track, i.e. where the marker really is), the command
		 * view reads the lane's terminal avatar as it was BUILT, which is the server coordinate the lane
		 * keeps it on while the verdict holds. The two maps are not interchangeable: eventCoordsById is
		 * only ever filled by #renderSelfRoute and never emptied, so on the command view it would answer
		 * with a route the user has left behind.
		 *
		 * @returns {?[number, number]}
		 */
		#stayAvatarCoords()
		{
			if (this.state.viewMode === VIEW_MODE.TEAM_ROUTES)
			{
				return this.#teamRoutes?.get(Number(env.userId))?.terminalMarker?.config?.coords ?? null;
			}

			return this.eventCoordsById?.[String(this.#stayBase?.id)] ?? null;
		}

		/**
		 * The coordinate of what is drawn in the overlay's place, where the overlay is hidden. Both
		 * suppressions answer here, and in the order #renderCurrentLocationMarker decides them: the route's
		 * only marker wins the overlap first, then the stop the day ends at wears the avatar. Null wherever
		 * the overlay is drawn, and "me" is the live fix itself.
		 *
		 * @returns {?[number, number]}
		 */
		#drawnSelfCoords()
		{
			if (this.#isLiveMarkerOnSoleRoutePoint())
			{
				return this.#soleRoutePoint;
			}

			return this.#isEndStopDrawnAsAvatar() ? this.#stayAvatarCoords() : null;
		}

		/**
		 * Where the camera is meant to look when it keeps to the user. Wherever the overlay is hidden, "me"
		 * is the marker standing in for it and not the live fix: the two stand apart, and a camera brought
		 * onto the fix would show an empty place beside the person - the "focus on me" control failing in
		 * the very states this screen was fixed for.
		 *
		 * The pair is wrapped in the shape of a position because that is how buildFitToMe reads its first
		 * input. Its second is the fallback, read only when the first is missing, and a hidden overlay
		 * carries a fix by construction - both suppressions are decided from one.
		 *
		 * @returns {?{ latitude: number, longitude: number }}
		 */
		#cameraTargetPosition()
		{
			const coords = this.#drawnSelfCoords();

			return coords ? { latitude: coords[0], longitude: coords[1] } : this.#currentLocationPosition;
		}

		/**
		 * The native time moves forward only. It is the time a one-shot answer is measured against, and the
		 * session is raised before that request is made - so the answer may come out of the native cache
		 * older than a fix already received here. A time that could step back would hand such an answer the
		 * marker and the live tail, walking both onto a position the user has already left.
		 *
		 * The moment of arrival is taken from every fix, undated ones included: it is what stands in for a
		 * native time the app never gave, and it has to move whenever the receiver speaks.
		 * @param {{ timestamp?: number }} point normalized geoposition
		 */
		#rememberFixTime(point)
		{
			this.#currentLocationFixSeenAt = Date.now();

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
		 * Realtime position subscriber. Ignores jitter under MIN_MARKER_MOVE_METERS, so the marker does
		 * not shake while the user is standing still. A fix declaring an error worse than
		 * LIVE_FIX_ACCURACY_LIMIT_METERS is drawn like any other but is not judged against the stop the
		 * day ends at - see the note on the constant.
		 * @param {{ latitude?: number, longitude?: number, accuracyMeters?: ?number }} point normalized geoposition
		 */
		#onCurrentLocationChange = (point) => {
			const latitude = point?.latitude;
			const longitude = point?.longitude;
			if (!Type.isNumber(latitude) || !Type.isNumber(longitude))
			{
				return;
			}

			const declaredAccuracy = point?.accuracyMeters;
			const coarseFix = Number.isFinite(declaredAccuracy)
				&& declaredAccuracy > LIVE_FIX_ACCURACY_LIMIT_METERS;

			// Ahead of the jitter radius: a fix within it returns early and never reaches the restore, and
			// standing still across midnight is the ordinary way to produce exactly such fixes.
			this.#rollLivePathOnDayTurn();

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
			// The declared error is kept with the fix: the "same place" radius of the surfaces follows it.
			this.#currentLocationPosition = {
				latitude,
				longitude,
				accuracyMeters: Number.isFinite(point?.accuracyMeters) ? point.accuracyMeters : null,
			};
			this.#rememberFixTime(point);
			const wasStandingOnEndStop = this.#isStandingOnEndStop();
			// Ahead of everything the fix is drawn by: whether the employee still stands on the stop the
			// route ends at is what the observed path is cut against and what the terminal marker is drawn
			// as, and both read the verdict of THIS fix. A coarse fix is judged one way only - toward the
			// exit, past the band its own error opens threefold - so a plateau of coarse readings still
			// confirms a real departure, while none of them resets the count the precise fixes built or
			// takes a called departure back. Drawn like any other below either way.
			this.#advanceStayVerdict({ outwardOnly: coarseFix });
			this.#growLivePath(point, { latitude, longitude });

			// The same fix moves the marker below and the camera here, so the two can never come apart.
			// Ahead of the branches: the camera keeps to the user in every view the control lives in - the
			// list, the team map, one's own route - and the mode is put out wherever it does not.
			this.#followCameraToLivePosition();

			if (this.state.viewMode !== VIEW_MODE.EMPLOYEE_ROUTE)
			{
				if (justAppeared && this.state.viewMode === VIEW_MODE.TEAM_ROUTES)
				{
					// The lane was built before the first fix, so it has no live-tail attachment yet.
					this.#rebuildOwnTeamLane();
				}

				this.#renderOwnMarkerAtLivePosition({ growTail: true });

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

				return;
			}

			// The verdict turns over on a fix while the icon of the stop goes up with a redraw of the
			// route: left to the next one of those, the marker would wear the icon of the previous verdict
			// for as long as the day stands still - which is exactly as long as the verdict holds.
			if (this.#isStandingOnEndStop() !== wasStandingOnEndStop)
			{
				this.#redrawEndStopMarker();
			}

			this.#growLiveTail();
		};

		/**
		 * The record of the buffer this screen reads and writes: the own way of the day on the clock. The
		 * date is today's and not the one on screen - the buffer describes the way being walked now, and a
		 * day picked out of the filter has no live way of its own.
		 *
		 * @returns {{ userId: (number|string), localDate: string, shiftStartSec: ?number }}
		 */
		#livePathContext()
		{
			// No identity while the workday record is still loading: "no shift" claimed at a cold open
			// would be a change of hands against the shift actually on the clock, and the store would
			// rotate the record of the day out before the truth arrives. The LOADED record is the
			// condition - not the settled gate, whose fallback timer opens the map on a guess the
			// identity must never run on. A null context touches nothing (the store answers it empty);
			// the door-claim runs when the load lands (#settleWorkdayStateGate), however late. A portal
			// without timeman never loads and never waits: its identity is legitimately "no shift".
			if (canReadWorkdayState() && !isWorkdayStateLoaded())
			{
				return null;
			}

			const shiftStartSec = this.#shiftStartSec();

			return {
				userId: env.userId,
				localDate: DateHelper.getLocalDateFromTimestamp(Math.floor(Date.now() / 1000)),
				// The identity of the SHIFT the record belongs to, not only its calendar day: a shift
				// closed outside this screen and reopened the same day must not hand its way to the next
				// one (the store rotates its container on any change of this mark). Unknown - no timeman
				// module to read a day off - reads as "no shift", the way the record lived before.
				shiftStartSec: typeof shiftStartSec === 'number' ? shiftStartSec : null,
			};
		}

		/**
		 * Lets go of the way in memory once the day it belongs to is over. The path is keyed by the record
		 * of its day; a screen that lives across midnight - or comes back after it - still holds
		 * yesterday's array, and only the next ACCEPTED fix would re-key it through #restoreLivePath. The
		 * redraw does not wait for one: a reload of the map draws the tail off this very array, and the
		 * first fix after a resume may fall to the jitter radius and never reach the restore - yesterday's
		 * way then stands over the new day for as long as the employee stands still. Rolled here, the new
		 * day starts with nothing of the old one on the screen; the old day's record itself stays in the
		 * store, written as it was being walked.
		 */
		#rollLivePathOnDayTurn()
		{
			if (this.#livePathRecord === null)
			{
				return;
			}

			const context = this.#livePathContext();

			// No identity to compare against while the gate settles: what is in memory may well be the
			// way of the very shift about to load, and wiping it on "unknown" is the mistake this roll
			// exists to make only on a REAL turn.
			if (context === null)
			{
				return;
			}

			if (this.#livePathRecord === livePathRecordKey(context)
				&& (context.shiftStartSec ?? null) === this.#livePathShiftMark)
			{
				return;
			}

			this.#livePath = [];
			this.#livePathCovered = emptyLivePathCoverage();
			this.#livePathStayMarkTimeSec = null;
			this.#livePathRecord = null;
			this.#livePathShiftMark = null;
		}

		/**
		 * Brings the way seen earlier today back from the buffer, once there is nothing in memory to lose by
		 * it. Read on the empty path rather than once at mount: the screen is taken down and built again by
		 * leaving the section, and the position it needs to draw anything with arrives after the mount
		 * either way. An empty record answers in a string read and no parse at all.
		 *
		 * @param {{ userId: (number|string), localDate: string }} context
		 */
		#restoreLivePath(context)
		{
			const record = livePathRecordKey(context);

			if (record === this.#livePathRecord && this.#livePath.length > 0)
			{
				return;
			}

			// Either there is nothing in memory to lose, or what is in memory belongs to another record -
			// the day turned under it. Both are answered the same way: the path of the record at hand is
			// what the buffer holds, and the prefix measured against the old one means nothing here.
			this.#livePathRecord = record;
			this.#livePathShiftMark = context.shiftStartSec ?? null;
			const restored = readLivePath(context);
			// The record survives the restarts of the path, so it can hold a break in its middle: the way
			// before a silence, kept behind the fix that started the path over (gapBefore). The path is
			// drawn as one polyline, and a break restored into it would come out a solid chord over the
			// very stretch the restart refused to draw - so the screen takes the way since the last break,
			// which is what the live session was drawing when it was taken away. The way before it is not
			// lost: the write of this screen keeps the head of the day (live-path-store), it is only not
			// drawn, exactly as it was not drawn live.
			const lastGap = restored.reduce(
				(last, fix, index) => (fix.gapBefore === true ? index : last),
				-1,
			);
			this.#livePath = lastGap > 0 ? restored.slice(lastGap) : restored;
			this.#livePathCovered = emptyLivePathCoverage();
			// Everything brought back was walked before whatever stop is being measured against now, so the
			// mark moves to the end of it: a restored drive is not drift around the stop it ended at. EXCEPT
			// the one fix a standstill leaves last: standing on the stop the day ends at, the record is
			// written as "the way to the stop plus the freshest tip", and that tip is drift, not way. Marked
			// behind it, the tip stays what it was - the stretch the next fix replaces - instead of
			// hardening into a way to the stop nobody walked. The record of a stopless reopen pays nothing;
			// one written by the ordinary branch and reopened ON the stop pays one genuine vertex - a step
			// of the line near the stop - against a false stretch kept for the rest of the day.
			const lastOfWay = this.#livePath.length - (this.#isStandingOnEndStop() ? 2 : 1);
			this.#livePathStayMarkTimeSec = lastOfWay >= 0 ? this.#livePath[lastOfWay].timeSec : null;
		}

		/**
		 * The path with the standstill at the stop taken out of it: everything walked before that stop
		 * became the measuring base, plus the fix the line ends on.
		 *
		 * The way out of a stop and back led nowhere - the tracker throws such an excursion away on the
		 * return (leaveSample) and nothing of it reaches the server, so the screen must not keep drawing it
		 * or an outlier of a hundred metres stays on the map for the rest of the session. What it must NOT
		 * take with it is the way that led TO the stop. Before the observed path was kept anywhere that
		 * distinction cost nothing and the whole path was dropped; now the path is the record of the day,
		 * and dropping it whole erases a drive a check-in was sent at the end of.
		 *
		 * @param {Array<{ latitude: number, longitude: number, timeSec: number }>} path
		 * @returns {Array<{ latitude: number, longitude: number, timeSec: number }>}
		 */
		#livePathWayToStop(path)
		{
			const mark = this.#livePathStayMarkTimeSec;

			// No way is marked as leading to the stop, so everything the path holds is the standstill.
			if (mark === null)
			{
				return [];
			}

			const firstPast = path.findIndex((fix) => fix.timeSec > mark);

			return firstPast === -1 ? path : path.slice(0, firstPast);
		}

		/**
		 * Offers a fix that moved the marker as a vertex of the observed path; one closer to the last vertex
		 * than its own error is left out of the geometry (appendLivePathFix). The time is read the way the
		 * tracker reads it, because the cut of the path against the track is a comparison of the two.
		 * @param {{ timestamp?: number, accuracyMeters?: ?number }} point normalized geoposition
		 * @param {{ latitude: number, longitude: number }} position
		 */
		#growLivePath(point, { latitude, longitude })
		{
			const timeSec = Math.floor((fixTimeOf(point) ?? Date.now()) / 1000);
			const accuracyMeters = point?.accuracyMeters ?? null;
			// One context for the read and the write of this fix: it is built off the clock, and building it
			// twice a fix would let a path be read from one day and written to the next across midnight.
			const context = this.#livePathContext();

			// A fix ahead of the settling gate still moves the marker; the record it would extend has no
			// identity yet, and seconds of way are a smaller price than a record rotated out by mistake.
			if (context === null)
			{
				return;
			}

			// The one fix that can cross midnight in the queue: measured before it, delivered after. The
			// vertex carries the moment it was MEASURED in while the key of the record follows the clock -
			// appended after the roll, yesterday's position would stand as the first vertex of the new
			// day's way, against the very isolation the record is keyed by. It has already moved the
			// marker; the record of the day it belongs to is closed.
			if (DateHelper.getLocalDateFromTimestamp(timeSec) !== context.localDate)
			{
				return;
			}

			this.#restoreLivePath(context);

			// Standing on the stop the day ends at, the path is not GROWN at all: it is the way that led to
			// the stop plus the freshest fix as the tip. The growth rule runs here with its time term
			// voided, because its own restart-over-a-silence would fire on the first fix that stands off
			// after two quiet minutes - an ordinary lunch at the check-in - and cut the drawn way at a
			// break that is not one: the silence hides nothing, the employee spent it at the stop the day
			// already names. The spatial term is narrowed to the one case it is true in: the stop itself
			// can move under the screen - the server naming a newer check-in while this one looked away -
			// and a tip standing at that new stop, a jump off the way, is then a stretch nobody observed,
			// so the path starts over on it, gapBefore on the tip, exactly as it does off the stop. A tip
			// thrown the same jump while the stop still stands ON the way is the other case: the verdict
			// reads the employee standing at the stop, so the jump is the receiver's own - handed to the
			// append it would meet the gap term and replace the whole day in memory with one gapped fix -
			// and such a fix moves the marker and nothing else. A real departure is not lost to that: its
			// fixes confirm the exit, the verdict leaves the stop, and the ordinary branch below starts
			// the way over by its own rules. The way out of the stop and back is dropped by construction:
			// everything past the mark is the standstill, and only the tip of it is kept.
			if (this.#isStandingOnEndStop())
			{
				const wayToStop = this.#livePathWayToStop(this.#livePath);
				const lastOfWay = wayToStop.length > 0 ? wayToStop[wayToStop.length - 1] : null;
				const newestBefore = lastOfWay ? lastOfWay.timeSec : null;

				// The receiver's throw, as told from the moved stop above: the tip jumped the gap while the
				// stop itself still stands within it of the way.
				if (lastOfWay && this.#stayBase
					&& !Geo.isWithinRadius(
						lastOfWay.latitude,
						lastOfWay.longitude,
						latitude,
						longitude,
						LIVE_PATH_GAP_METERS,
					)
					&& Geo.isWithinRadius(
						lastOfWay.latitude,
						lastOfWay.longitude,
						this.#stayBase.lat,
						this.#stayBase.lng,
						LIVE_PATH_GAP_METERS,
					))
				{
					return;
				}

				// A fix older than the way itself would stand the tip back in time; the path it cannot
				// extend is left as it was.
				if (newestBefore === null || timeSec > newestBefore)
				{
					this.#livePath = boundLivePath(appendLivePathFix(wayToStop, {
						latitude,
						longitude,
						timeSec,
						accuracyMeters,
					}, {
						// The tip is always taken (no step floor): it is the freshest fix, and the previous
						// tip is already off the way by the mark. Time never breaks the way at the stop, and
						// the bounds are the buffer's own, as in the ordinary branch below.
						gapSec: Number.POSITIVE_INFINITY,
						minStepMeters: 0,
						stepAccuracyFactor: 0,
						maxPoints: Number.POSITIVE_INFINITY,
						maxAgeSec: LIVE_PATH_BUFFER_MAX_AGE_SEC,
					}));
				}

				// A standstill with no way to the stop leaves the record alone: there is nothing of the day
				// to keep yet, and a write of the bare tip would seed the record with it - which the store,
				// keeping the head of the day in front of every write, would then hold on to as that head,
				// one drifted tip per window. The tip still moves the marker; it is drift, not a way.
				if (wayToStop.length > 0)
				{
					writeLivePath(context, this.#livePath);
				}

				return;
			}

			const grown = appendLivePathFix(this.#livePath, {
				latitude,
				longitude,
				timeSec,
				accuracyMeters,
			}, {
				// The age of the BUFFER and no ceiling at all. Half an hour was the age of something nothing
				// was kept of: the path died with the screen, and holding more of it than the tail could
				// redraw bought nothing. The path is the record of the day now, and the coverage rule already
				// takes off it everything the server line carries, so what is left to bound is the way NOBODY
				// ELSE recorded. The ceiling is left to the buffer's own rule below, because this one meets a
				// ceiling by cutting the OLDEST fixes off - and the beginning of the way is the very part the
				// buffer exists to keep. Left to it, an hour of driving would lose its start outright instead
				// of being coarsened, which is the loss this is all written against.
				maxPoints: Number.POSITIVE_INFINITY,
				maxAgeSec: LIVE_PATH_BUFFER_MAX_AGE_SEC,
			});

			// The same array back is the append's word that nothing changed: a fix below the step floor
			// grew no geometry, so there is nothing to re-bound and nothing new to hand the store - and both
			// cost a pass over the buffer's thousands per accepted fix on a long day.
			if (grown !== this.#livePath)
			{
				this.#livePath = boundLivePath(grown);
				// Handed over on every fix that grew the way: the window inside the store is what keeps that
				// from costing the serialisation of the whole buffer each time.
				writeLivePath(context, this.#livePath);
			}
		}

		// Brings the geoposition session in line with the current conditions. Called from every input
		// that takes part in the decision, so the state is a derivative of those conditions rather than
		// the sum of the events that happened; it is idempotent, so calling it too often costs nothing.
		// The outcome is three-valued: letting the session go and forgetting the position are separate
		// steps, and the background takes only the first.
		//
		// A failure here is logged and goes no further. Most callers run this from a setState callback, which
		// Android runs synchronously, right before the load or the render of the day: a throw would take the
		// day with it and leave the map on its loading picture for good.
		#updateCurrentLocationTracking()
		{
			try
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
			catch (error)
			{
				console.error('check-in v3: the live position could not follow the screen', error);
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
		// unchanged - which is why no extra live marker is introduced here. The move is handed to the engine as
		// an animated one (withAnimatedMove): this is a step of the user, not a jump. `growTail` is set by the
		// one caller that repeats at the rate of the session; the scene-change caller redraws the tail whole.
		#renderOwnMarkerAtLivePosition({ growTail = false } = {})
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
					const [moved] = withLiveTerminalPosition([terminalMarker], this.#ownLaneLivePosition());

					this.mapRef?.addMarkers([withAnimatedMove(moved)]);
				}

				// Keeps the avatar attached to its own lane: the live leg is grown onto the lane's last
				// solid segment exactly as it is on an individual route.
				if (growTail)
				{
					this.#growLiveTail();
				}
				else
				{
					this.#updateLiveTail();
				}

				return;
			}

			this.mapRef?.addMarkers([withAnimatedMove(this.#createEmployeeListMarker(selfEmployee))]);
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

				this.#undrawLiveTail(tail);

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
				&& (!this.search?.hasSearchText() || this.search.matchesEmployee(selfEmployee));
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
				isWorkdayPaused: this.#isWorkdayPaused(),
				isViewingToday: this.#isViewingToday(),
				viewMode: this.state.viewMode,
				isRouteReady: this.state.routeStatus === ROUTE_STATUS.READY,
				selectedEmployeeId: this.state.selectedEmployeeId,
				selfId: Number(env.userId),
				isAutoCheckInTracking: this.#isAutoCheckInTracking,
				isSearchActive: Boolean(this.search?.hasSearchText()),
				isSelfOnTeamMap: Boolean(this.#teamRoutes?.has(Number(env.userId))),
			};
		}

		#isWorkdayOpened()
		{
			return Boolean(WorkdayState) && this.#workdayState === WorkdayState.OPENED;
		}

		// A break, told apart from a day that never started and from one that is over: the position stays
		// the answer to where the user is, so the decision keeps what is drawn (see desiredLiveState).
		#isWorkdayPaused()
		{
			return Boolean(WorkdayState) && this.#workdayState === WorkdayState.PAUSED;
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
			this.#currentLocationFixSeenAt = null;
			this.#hideCurrentLocationMarker();
			this.#liveTail = null;
			this.#liveTailDrawn = false;
			// The observed path goes with the position it belongs to: this is reached when the position stopped
			// being the answer to what is on screen - another day, someone else's route, a closed workday - and a
			// path kept across such a change would be laid over geometry it has nothing to do with.
			//
			// Memory only. The buffer on disk stays, and is read back by the next fix of the own today route:
			// the day is still being walked after a colleague's route was opened or a past day picked, and
			// emptying it here would lose the way on exactly the step out of the section this feature exists
			// to survive. What does empty it is the close of the working day (#forgetLivePathOnWorkdayClose).
			//
			// The write window is closed BEFORE the memory goes: a write of the freshest fixes may still be
			// waiting it out, and a return quick enough to land a fix before the timer would read the stale
			// record back and lay it over that very window - the last points before the step away, lost.
			// After a day-close clear the window is already empty and this is a no-op.
			flushLivePath(this.#livePathContext());
			this.#livePath = [];
			this.#livePathCovered = emptyLivePathCoverage();
			this.#livePathStayMarkTimeSec = null;
			// The end of the live session, which is not the same reset as a change of measuring base: the
			// verdict is taken away entirely, so the first fix of the next session decides by distance
			// alone instead of inheriting a stop nobody has confirmed the employee back onto.
			this.#stayBase = null;
			this.#setStayVerdict(NO_STAY_VERDICT);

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

		// The tail joins the "you are here" overlay to the line, so it goes wherever that overlay does: onto
		// the sole route point the overlay gives way to, and onto the stop the day ends at, where the
		// marker of the stop wears the avatar instead. Both are answered again on every fix, so the tail
		// comes back as soon as the user moves off.
		#isLiveTailSuppressed()
		{
			return this.#isLiveMarkerOnSoleRoutePoint() || this.#isEndStopDrawnAsAvatar();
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

			// Standing on the stop the day ends at, the marker of that stop wears the avatar
			// (#eventMarkerAsDrawn), so an overlay here would be the second of the two markers this screen
			// was fixed for. The frame the open put off is consumed FIRST and all the same: left lying, it
			// would fire on the way OUT of the stop and jerk the camera at the one moment this is meant to
			// be still.
			if (this.#isEndStopDrawnAsAvatar())
			{
				this.#frameLivePositionOnOpen();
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
		 * Standing on the stop the day ends at, the frame is completed with the stop instead: the overlay
		 * is not drawn there either, and what has to be on screen is the marker of the stop wearing the
		 * avatar. The frame is consumed in that state all the same - kept back, it would fire on the way
		 * out of the stop, long after the open it belongs to.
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
			const point = (this.#isStandingOnEndStop() ? this.#stayAvatarCoords() : null)
				?? [latitude, longitude];
			const extendedFrame = extendBoundsWithPoint(frame, point);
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

			if (this.#isLiveTailSuppressed())
			{
				// Rewinding the segment is a whole send too, so it closes the window behind it: left open, it
				// let the fix that lifts the suppression send the segment again inside that very window.
				if (this.#hideLiveTail(tail))
				{
					this.#liveTailLastAt = Date.now();
					this.#clearLiveTailTimer();
				}

				return;
			}

			const shape = this.#liveTailShape(tail, position);

			// Whoever draws the tail closes the window behind them, postponed send included: a send put
			// off is a send of the newest geometry, and the newest geometry is what has just gone up.
			this.#liveTailLastAt = Date.now();
			this.#clearLiveTailTimer();

			// The other shape keeps none of its layers: a tail that has just left the segment gives the
			// segment its server geometry back, and one that has just folded into it takes the bridge and
			// the detached line off the map.
			if (this.#liveTailSent !== null && this.#liveTailSent.onSegment !== shape.onSegment)
			{
				this.#hideLiveTail(tail);
			}

			const followMarker = this.#liveTailFollowMarkerId();
			const layers = [];

			if (shape.bridgePoints !== null)
			{
				layers.push(buildLiveTailBridgeLayer(shape, shape.bridgePoints, {
					dashStyle: this.routeConfig.dashLayer,
					// The bridge takes the marker only when nothing solid follows it: the tip belongs to one
					// layer, and it is the last one the way runs through.
					followMarker: shape.points === null ? followMarker : null,
				}));
			}

			if (shape.points !== null)
			{
				layers.push(...this.#liveTailLayers(shape, shape.points, { followMarker }));
			}

			this.mapRef?.addLayers(layers);
			this.#liveTailDrawn = true;
			this.#liveTailSent = {
				onSegment: shape.onSegment,
				backgroundLayerId: shape.backgroundLayerId,
				mainLayerId: shape.mainLayerId,
				bridgeLayerId: shape.bridgePoints === null ? null : shape.bridgeLayerId,
				points: shape.points,
			};
		}

		/**
		 * The tail on the path of a fix, the one path that repeats at the rate of the session: only the new
		 * vertices cross the bridge, so the way is drawn by the fix that walked it instead of waiting out the
		 * window a whole send is rationed to. A change that is not the drawn line grown at its end is sent whole;
		 * the tip stays in the comparison, since appendPoints would nail a discarded one into the line.
		 */
		#growLiveTail()
		{
			const position = this.#currentLocationPosition;
			const tail = this.#liveTail;
			if (!position || !tail)
			{
				return;
			}

			if (this.#isLiveTailSuppressed())
			{
				this.#scheduleLiveTailUpdate();

				return;
			}

			// Nothing on the map to grow, so nothing to measure a growth against: the shape is the whole
			// geometry of the tail, and building it here would be building it to throw away.
			if (!this.#liveTailDrawn || this.#liveTailSent === null)
			{
				this.#scheduleLiveTailUpdate();

				return;
			}

			const shape = this.#liveTailShape(tail, position);
			const drawn = shape.points === null ? null : this.#drawnLiveTailPoints(shape);
			const growth = drawn === null ? null : liveTailGrowth(drawn, shape.points);

			if (growth === null)
			{
				this.#scheduleLiveTailUpdate();

				return;
			}

			// The drawn line already IS the one to be drawn. Sending the growth all the same would cost the
			// day's line a full rewrite on the engine side: an empty appendPoints reads there as a growth
			// like any other, and the geometry is read, joined and set again for nothing.
			if (growth.length === 0)
			{
				return;
			}

			this.mapRef?.addLayers(buildLiveTailGrowthLayers(shape, growth, {
				followMarker: this.#liveTailFollowMarkerId(),
			}));
			this.#liveTailSent = { ...this.#liveTailSent, points: shape.points };
		}

		/**
		 * Whether the drawn line still carries everything the memoised prefix was measured against. Every
		 * rebuild of the route hands geometry in FRESH arrays, so identity says nothing; what is compared
		 * is the content, coordinate by coordinate - arithmetic only, no geodesy - and a line that merely
		 * GREW past the old one still answers yes: appended strokes and vertices can only cover more, so a
		 * prefix measured against the shorter line stays a valid floor. Anything else - any known vertex
		 * moved, the former tip of a grown line included, or a stroke gone - answers no, and the prefix is
		 * measured afresh; the covering walk stays linear about it. Without this, every
		 * rebuild of a long day re-ran the geodesics of the whole prefix against the whole line on the main
		 * JS thread: at the buffer's three thousand points, millions of them per rebuild.
		 *
		 * @param {?Array<Array<number[]>>} known geometry the memo was measured against
		 * @param {?Array<Array<number[]>>} next geometry the line is drawn with now
		 * @returns {boolean}
		 */
		#geometryStillCovers(known, next)
		{
			if (known === next)
			{
				return true;
			}

			if (!Array.isArray(known) || !Array.isArray(next) || next.length < known.length)
			{
				return false;
			}

			for (let i = 0; i < known.length; i++)
			{
				const knownSegment = known[i];
				const nextSegment = next[i];
				const isLastKnown = i === known.length - 1;

				if (!Array.isArray(nextSegment)
					|| nextSegment.length < knownSegment.length
					|| (!isLastKnown && nextSegment.length !== knownSegment.length))
				{
					return false;
				}

				for (let j = 0; j < knownSegment.length; j++)
				{
					// Every known vertex, the former tip of the line included: growth makes the tip an interior
					// vertex, and the smoothing is free to move it - the edges the prefix was measured against
					// are then not in the line any more, and a fix they carried may stand off the new ones.
					if (knownSegment[j][0] !== nextSegment[j][0] || knownSegment[j][1] !== nextSegment[j][1])
					{
						return false;
					}
				}
			}

			return true;
		}

		/**
		 * The vertices a drawn line is made of, counted across its strokes. Together with
		 * #geometryStillCovers an equal count pins CONTENT EQUALITY: still-covers admits nothing but
		 * appended vertices and strokes, and an equal count admits none of those.
		 *
		 * @param {?Array<Array<number[]>>} geometry
		 * @returns {number}
		 */
		static #vertexCountOf(geometry)
		{
			return Array.isArray(geometry)
				? geometry.reduce((count, segment) => count + (Array.isArray(segment) ? segment.length : 0), 0)
				: 0;
		}

		/**
		 * The part of the observed path the drawn line does not already run along, with the covered prefix
		 * memoised across calls. The memo is reused only while both the geometry it was measured on and the
		 * fix it ends on are still in place; otherwise the prefix is measured again from the start.
		 *
		 * The memo carries the NEGATIVE boundary too: the run of fixes the line was measured to not carry.
		 * Left unremembered, the head of it was probed again on every redraw - and a probe that answers
		 * "no" is the full sweep of the line's edges, paid per accepted fix for as long as the tracker
		 * stays silent. A run that walked past the joint noise band settles the count for good, and nothing
		 * appended behind it needs measuring; a run still inside the band settles nothing - the very next
		 * fix may put the way back on the line and close it - and is carried on instead, judged from where
		 * the last measure stopped.
		 *
		 * Short-circuiting on the settled run needs the very same line, so it holds only while the geometry
		 * is content-equal (still-covers plus an equal vertex count). A line that GREW hands the run to the
		 * rule instead - what it grew by may tell the very stretch the run holds - and the rule re-asks the
		 * run of the appended edges alone. Dropping the run there swept the whole line once per fix of it,
		 * once per vertex that arrived.
		 *
		 * @param {Array<Array<number[]>>} geometry solid strokes of the drawn line
		 * @returns {Array<{ latitude: number, longitude: number, timeSec: number }>}
		 */
		#uncoveredLivePath(geometry, vertexTimes = null)
		{
			const path = this.#livePath;
			const memo = this.#livePathCovered;
			const stillCovers = this.#geometryStillCovers(memo.geometry, geometry);
			const reusable = stillCovers
				&& memo.length > 0
				&& memo.length <= path.length
				&& path[memo.length - 1] === memo.lastFix;
			const vertexCount = Content.#vertexCountOf(geometry);
			// The open run carried on. What it holds is a NEGATIVE answer about those fixes, and one still
			// worth something on a line that has GROWN: still-covers admits appended vertices and nothing
			// else, so the edges the run was cleared against are all still there, and the rule re-asks it of
			// the appended edges alone. Held to an unchanged line - the blocking fix's own condition - it
			// died on every vertex the tracker delivered, one per twenty metres walked, and was judged over
			// from its start: the whole line swept per fix of it. The fix the judging reached is pinned like the
			// fix the prefix ends on, for the same reason: the path is reallocated per fix, started over on
			// a gap and coarsened at its bounds.
			const resumable = stillCovers
				&& memo.judged > 0
				&& memo.judged <= path.length
				&& path[memo.judged - 1] === memo.judgedFix;
			// An EMPTY covered prefix holds trivially - the silent-tracker day, where nothing of the way is
			// carried and the first uncovered fix is the first fix of the path, is the very day this boundary
			// is kept for. Only a run past the joint noise band is a boundary at all: one still open is a
			// question the next fix can answer, and short-circuiting over it would keep the way drawn a
			// second time over the line for the rest of the day - the very defect the run rule is written
			// against.
			//
			// What the verdict rests on is the whole RUN, and so the run's far end is pinned as well as its
			// near one (`resumable`, the fix the judging reached - which for a settled run is the fix that
			// broke it). Pinned by its first fix alone, the verdict outlived the buffer's own coarsening:
			// thinning keeps the first fix of the way whatever else it drops, so a day past three thousand
			// points came back with the run's breaking fix gone and the stale verdict still short-circuiting
			// - the way drawn a second time over the line telling it, until the next rebuild of the route.
			const stillBlocked = stillCovers
				&& memo.blockedFix !== null
				&& memo.run !== null
				&& memo.run.final === true
				&& memo.length < path.length
				&& path[memo.length] === memo.blockedFix
				&& (memo.length === 0 || reusable)
				&& resumable
				&& vertexCount === memo.vertexCount;

			if (stillBlocked)
			{
				this.#livePathCovered = { ...memo, geometry };

				// The same array when nothing is covered - the contract livePathUncovered holds, kept here.
				return memo.length === 0 ? path : path.slice(memo.length);
			}

			// The covering edge and the open run ride along in the memo: resumed by length alone, the first
			// new fix of every call re-swept the line from its first edge, and a return along a long drawn
			// way paid the whole line per fix.
			const cursorBox = {
				index: reusable ? memo.cursor : 0,
				run: resumable ? memo.run : null,
			};
			// Where the judging starts: past the run when it is carried, and otherwise at the settled
			// prefix - a run dropped with the line it was measured on is judged over from its own start.
			const settledFrom = reusable ? memo.length : 0;
			const observed = livePathUncovered(path, geometry, {
				fromIndex: resumable ? memo.judged : settledFrom,
				cursor: cursorBox,
				vertexTimes,
			});
			// A suffix, so its length gives the prefix back without measuring anything a second time.
			const covered = path.length - observed.length;
			// How far the judging got is the RULE's answer, taken out of the box beside the cursor, and not
			// the length of the path. The rule leaves early when there is no line to judge against - a
			// morning before two points of the tracker have reached the server draws no stroke at all
			// (route-assets) - and calling that judged would hand the next measure, the one with the first
			// real line in it, a resumption point past the whole way walked so far: it would be declared
			// covered by a line that says nothing about it and would go off the map, which is the loss of
			// the observed way this rule exists to prevent. A settled run leaves the fixes behind the break
			// unjudged in the same way, and the rule says so.
			const judged = Number.isInteger(cursorBox.judged) ? cursorBox.judged : 0;

			this.#livePathCovered = {
				geometry,
				length: covered,
				lastFix: covered > 0 ? path[covered - 1] : null,
				blockedFix: covered < path.length ? path[covered] : null,
				vertexCount,
				cursor: cursorBox.index,
				judged,
				judgedFix: judged > 0 ? path[judged - 1] : null,
				run: cursorBox.run,
			};

			return observed;
		}

		/**
		 * The observed way as the tail draws it - median-smoothed, one point object a vertex - with the
		 * SETTLED prefix memoised across fixes. A growing smooth settles a vertex once the window and the
		 * speed chord have closed behind it (SMOOTH_SETTLED_AGE_SEC), and a settled vertex is a pure
		 * function of raw vertices no append can reach any more - so its smoothed point never changes while
		 * the way only grows. Re-smoothed whole per accepted fix, this was the buffer's worth of geodesics,
		 * sorts and allocations per marker move on a day the tracker is silent through; only the unsettled
		 * tail is re-smoothed now, over a sub-range reaching SMOOTH_REACH_SEC behind the boundary so every
		 * vertex whose output is taken sees its whole window - the smooth reads raw inputs alone, so those
		 * outputs are the full run's to the digit. The sub-range steps one vertex further back so the
		 * boundary vertex is interior to the sub-run the way it is to the full one (the smooth pins its
		 * ends raw). The newest vertex is never settled: the next append makes it interior, and the smooth
		 * owns it from then on.
		 *
		 * @param {Array<{ latitude: number, longitude: number, timeSec: number }>} observed
		 * @returns {Array<{ latitude: number, longitude: number }>}
		 */
		#smoothedObservedPoints(observed)
		{
			const memo = this.#liveTailSmoothMemo;
			const memoSettled = memo === null ? 0 : memo.settledCount;
			const reusable = memo !== null
				&& memoSettled > 0
				&& observed.length >= memoSettled
				&& observed[0] === memo.firstFix
				&& observed[memoSettled - 1] === memo.settledLastFix;
			// Dropped memo, dropped boundary: carried past the invalidation, the old count seeded the next
			// memo with a settled prefix the new way does not hold - anchored on undefined, reusable never,
			// and every fix after a cut or a covering re-smoothed the whole remaining buffer.
			const settled = reusable ? memoSettled : 0;

			let start = 0;
			if (reusable)
			{
				start = settled;
				if (settled < observed.length)
				{
					const reachBack = observed[settled].timeSec - SMOOTH_REACH_SEC;
					while (start > 0 && observed[start - 1].timeSec >= reachBack)
					{
						start--;
					}
					if (start === settled)
					{
						start--;
					}
				}
			}

			const slice = reusable ? observed.slice(start) : observed;
			const smoothed = smoothPath(
				slice.map((point) => [point.latitude, point.longitude]),
				slice.map((point) => point.timeSec),
				{ growing: true },
			);
			const tailPoints = smoothed
				.slice(reusable ? settled - start : 0)
				.map(([latitude, longitude]) => ({ latitude, longitude }));
			const points = reusable ? [...memo.settledPoints, ...tailPoints] : tailPoints;

			const newest = observed.length > 0 ? observed[observed.length - 1].timeSec : null;
			let settledNow = settled;
			while (
				settledNow < observed.length - 1
				&& (newest - observed[settledNow].timeSec) >= SMOOTH_SETTLED_AGE_SEC
			)
			{
				settledNow++;
			}

			this.#liveTailSmoothMemo = settledNow > 0
				? {
					firstFix: observed[0],
					settledLastFix: observed[settledNow - 1],
					settledCount: settledNow,
					settledPoints: points.slice(0, settledNow),
				}
				: null;

			return points;
		}

		/**
		 * What the tail is to be drawn as right now, in one of its two shapes: folded into the last solid
		 * segment of the route, one feature, so the round line-join leaves no micro-gap at the junction; or
		 * detached from it, when the way seen runs behind the base vertex or the link to it crosses a stretch
		 * nobody observed - a hole in the middle of one feature cannot be drawn, so the segment takes its
		 * geometry back and the way seen goes on layers of the tail's own.
		 *
		 * Median-smoothed on the way out only: a vertex that moved after being drawn would cost a send.
		 */
		#liveTailShape(tail, position)
		{
			// The freshness cut (clipObservedToFresh) is for the drawing only - the coverage memo inside
			// #uncoveredLivePath keeps working on the whole path.
			const observed = clipObservedToFresh(
				this.#uncoveredLivePath(tail.drawnGeometry, tail.drawnGeometryTimes ?? null),
				tail.freshFromSec ?? null,
			);
			const pathPoints = this.#smoothedObservedPoints(observed);
			const shape = {
				onSegment: true,
				backgroundLayerId: tail.backgroundLayerId,
				mainLayerId: tail.mainLayerId,
				mainOptions: tail.mainOptions,
				bridgeLayerId: tail.bridgeLayerId,
				bridgeOptions: tail.bridgeOptions,
				bridgePoints: null,
				points: null,
			};

			// The head of the way the screen has seen since the base vertex. A screen holding nothing newer
			// than that vertex has seen no leading link at all - the track runs ahead of the session - and
			// the position it does hold is the tip of the line, not the far end of a stretch.
			const head = observed.length > 0 ? observed[0] : null;
			// The way seen can now run BEHIND the base vertex, which cutting by time never allowed: a
			// check-in sent from the end of the way becomes the newest vertex of the track, while the way
			// that led to it stays uncovered and is kept. Folded into the segment those fixes would draw the
			// line back to where it came from and forward again, one spike over the whole route, so the way
			// is drawn detached instead.
			const behindBase = head !== null
				&& Number.isFinite(tail.baseTimeSec)
				&& head.timeSec <= tail.baseTimeSec;
			const bridged = !behindBase && isLiveTailBridged({
				baseTimeSec: tail.baseTimeSec,
				headTimeSec: head === null ? null : head.timeSec,
				basePoint: tail.basePoints[tail.basePoints.length - 1] ?? null,
				headPoint: head === null ? null : [pathPoints[0].latitude, pathPoints[0].longitude],
				// The thresholds the rest of this route is broken by, so one silence is not a bridge on the
				// server track and a solid line on the live leg of the very same line.
				gapSec: this.routeConfig.gapThresholdSec,
				gapMeters: this.routeConfig.gapDistanceMeters,
			});

			if (!behindBase && !bridged)
			{
				return { ...shape, points: withLiveTailPoint(tail.basePoints, position, pathPoints) };
			}

			// A way running behind the base vertex gets no bridge laid to it: the link back to its head is
			// not a stretch nobody observed - it is the way itself, drawn the other way round, and it already
			// runs through the vertex the bridge would start at.
			const { bridgePoints, solidPoints } = splitLiveTailAtBridge(
				behindBase ? [] : tail.basePoints,
				position,
				pathPoints,
			);

			return {
				...shape,
				onSegment: false,
				// The command-view lane is a single coloured stroke and carries no white kant; detached, it
				// carries none either.
				backgroundLayerId: tail.backgroundLayerId === null ? null : tail.detachedBackgroundLayerId,
				mainLayerId: tail.detachedMainLayerId,
				bridgePoints,
				points: solidPoints,
			};
		}

		/**
		 * The geometry the engine holds for this shape, or null when it holds none of it: nothing drawn, or
		 * layers belonging to an attachment since rebuilt. The two shapes draw on ids of their own, so the
		 * pair of ids tells them apart as well - a shape the tail has left holds no geometry of this one.
		 */
		#drawnLiveTailPoints(shape)
		{
			const sent = this.#liveTailSent;
			const isSameAttachment = sent !== null
				&& sent.mainLayerId === shape.mainLayerId
				&& sent.backgroundLayerId === shape.backgroundLayerId;

			return this.#liveTailDrawn && isSameAttachment ? sent.points : null;
		}

		/**
		 * Takes off the map the pair of layers the tail drew into and nothing else is going to take back.
		 *
		 * The tail rents the ids of the last solid segment, and a segment of a single vertex draws no layer
		 * of its own (a polyline needs two), so buildRouteAssets never names that pair among its own ids and
		 * the sweep of the stale ids cannot see it by construction. A rebuild that moves the attachment
		 * elsewhere then leaves the drawn line behind, with followMarker holding its tip on the live marker.
		 *
		 * Only the RENTED pair is swept: a detached tail draws on stable ids of its own, taken off by the
		 * tail itself (undrawLiveTail), and sweeping them here would put the very same ids straight back.
		 *
		 * @param {Array<string>} routeLayerIds ids of the layers the fresh assets carry
		 */
		#removeOrphanedLiveTail(routeLayerIds)
		{
			const sent = this.#liveTailSent;
			if (!this.#liveTailDrawn || sent === null || sent.onSegment === false)
			{
				return;
			}

			const attached = this.#liveTail;
			const orphaned = [sent.backgroundLayerId, sent.mainLayerId].filter((id) => (
				Boolean(id)
				&& !routeLayerIds.includes(id)
				&& id !== attached?.backgroundLayerId
				&& id !== attached?.mainLayerId
			));

			if (orphaned.length === 0)
			{
				return;
			}

			this.#liveTailDrawn = false;
			this.mapRef?.removeLayers(orphaned);
		}

		/**
		 * A whole send of the tail, rationed. It carries the segment the tail is attached to - tens of
		 * kilobytes of it by the end of a tracked shift - so one goes through per window and a burst
		 * inside the window collapses into a single postponed send of the newest geometry (PERF-04).
		 */
		#scheduleLiveTailUpdate()
		{
			const now = Date.now();
			const elapsed = now - this.#liveTailLastAt;

			if (elapsed >= ROUTE_REFRESH_THROTTLE_MS)
			{
				this.#updateLiveTail();

				return;
			}

			if (this.#liveTailTimer)
			{
				return;
			}

			this.#liveTailTimer = setTimeout(() => {
				this.#liveTailTimer = null;

				// The screen may have gone out of view while the send waited - another tab, the app in the
				// background. Asked of the same decision the session itself follows, so a backgrounded app keeps
				// what is drawn (RELEASE_KEEP_RENDER) and takes no kilobytes over the bridge for a map nobody sees.
				if (desiredLiveState(this.#liveTrackingContext()) === LIVE_STATE.TRACK)
				{
					this.#updateLiveTail();
				}
			}, ROUTE_REFRESH_THROTTLE_MS - elapsed);
		}

		#clearLiveTailTimer()
		{
			if (this.#liveTailTimer)
			{
				clearTimeout(this.#liveTailTimer);
				this.#liveTailTimer = null;
			}
		}

		/**
		 * Brings the camera onto the live position, framed exactly as the press of the control frames it - a
		 * frame of its own would zoom the map on the first step the user takes. Driven straight off the fix that
		 * moved the marker, on no window of its own: a window let the two come apart and jerked the marker back
		 * to the centre. The engine's short circuit compares the target with the CENTRE, so it cannot help here.
		 *
		 * @returns {boolean} whether the mode holds the camera and it has just been moved
		 */
		#followCameraToLivePosition()
		{
			if (this.state.isFitToMeActive !== true)
			{
				return false;
			}

			const focus = buildFitToMe(this.#cameraTargetPosition(), null);
			if (focus === null)
			{
				return false;
			}

			this.#fitMapBounds(focus.bounds, {
				...focus.options,
				offset: this.#timelineSheetOffset(),
			});

			return true;
		}

		/**
		 * The marker the end of the tail belongs to. The engine owns the frames of the walk, so the tip is handed
		 * over rather than driven from here - the line then ends under the marker on every frame instead of
		 * reaching the new fix 600 ms before it does. An id whose marker is not drawn costs nothing.
		 */
		#liveTailFollowMarkerId()
		{
			if (this.state.viewMode === VIEW_MODE.TEAM_ROUTES)
			{
				return this.#teamRoutes?.get(Number(env.userId))?.terminalMarker?.id ?? null;
			}

			return this.state.viewMode === VIEW_MODE.EMPLOYEE_ROUTE ? this.getCurrentLocationMarkerId() : null;
		}

		#liveTailLayers(tail, points, { followMarker = null } = {})
		{
			return buildLiveTailLayers(tail, points, {
				backgroundStyle: this.routeConfig.backgroundLayer,
				mainStyle: this.routeConfig.mainLayer,
				followMarker,
			});
		}

		// Rewinds a drawn tail to the geometry it was attached to, so the line ends at the last server point
		// again. A degenerate attachment (the sole route point, whose layer pair is free) has no line of its
		// own to keep, so it is removed outright - and a removal, unlike a rewind, sends no geometry.
		#restoreLiveTailBase(tail)
		{
			if (!tail)
			{
				return false;
			}

			if (tail.basePoints.length < 2)
			{
				this.mapRef?.removeLayers([tail.backgroundLayerId, tail.mainLayerId].filter(Boolean));

				return false;
			}

			this.mapRef?.addLayers(this.#liveTailLayers(tail, tail.basePoints));

			return true;
		}

		/**
		 * Undraws whatever the tail last put on the map, in whichever shape it put it there.
		 *
		 * A tail folded into the route segment is not removed but REWOUND to the geometry the server track
		 * gave that segment: the pair it rents IS the day's own line, and removing it would take the line
		 * off the map with the tail. A detached tail owns its layers, so those go outright, bridge included.
		 *
		 * @returns {boolean} whether the segment was rewound, i.e. whether geometry was sent
		 */
		#undrawLiveTail(tail)
		{
			if (!tail)
			{
				return false;
			}

			const sent = this.#liveTailSent;
			if (sent !== null && sent.onSegment === false)
			{
				this.mapRef?.removeLayers(
					[sent.bridgeLayerId, sent.backgroundLayerId, sent.mainLayerId].filter(Boolean),
				);

				return false;
			}

			return this.#restoreLiveTailBase(tail);
		}

		/**
		 * Takes the tail off the map, at most once per turn it spends on it: without the guard a standing
		 * employee would pay for the send on every fix.
		 *
		 * @returns {boolean} whether the segment was rewound, i.e. whether geometry crossed to the engine
		 */
		#hideLiveTail(tail)
		{
			if (!this.#liveTailDrawn)
			{
				return false;
			}

			this.#liveTailDrawn = false;

			return this.#undrawLiveTail(tail);
		}

		renderWorktimePill()
		{
			if (!WorkDayPill)
			{
				return null;
			}

			const accentColor = this.#pillAccentColor();
			// The accent effect pads itself by the glow bleed (nothing may hang outside a native box,
			// or it gets clipped); the anchor moves by the same amount so the pill itself never shifts.
			const anchorInset = Indent.XL3.toNumber() - (accentColor ? PILL_GLOW_BLEED : 0);
			this.#pillAnchorInset = anchorInset;
			// The accent effect is a wrapper around the very same pill, so what the badge reports must
			// not depend on whether the day's state is glowing.
			const analytics = { section: 'checkin', element: 'time_badge' };

			return View(
				{
					testId: this.getTestId('worktime-pill'),
					style: {
						position: 'absolute',
						top: anchorInset,
						right: anchorInset,
						alignItems: 'flex-start',
					},
					onLayout: this.#onWorktimePillLayout,
				},
				accentColor
					? new PillAccentFx({ color: accentColor, analytics })
					: WorkDayPill({ analytics }),
			);
		}

		// The colour of the pill's accent halo, or null when the state asks for no attention. It is
		// the state's OWN colour - the alert red of a day that should have been closed, the action
		// blue of one not started - so the halo says the same thing the pill does, louder.
		#pillAccentColor()
		{
			if (!WorkdayState)
			{
				return null;
			}

			if (this.#workdayState === WorkdayState.EXPIRED)
			{
				return Color.accentMainAlert.toHex();
			}

			if (this.#workdayState === WorkdayState.NOT_STARTED)
			{
				return Color.accentMainPrimary.toHex();
			}

			return null;
		}

		// The presence card ends short of the pill as it stands, the halo included once: the box of the pill
		// already holds the halo on both sides, and the anchor has moved out by the bleed.
		#onWorktimePillLayout = ({ width }) => {
			this.#presence.setPillStripWidth(this.#pillAnchorInset + width);
		};

		/**
		 * @return {ReturnType<typeof View>|null} the collapsed presence list; null while the rollout is off
		 */
		renderPresenceWidget()
		{
			return this.#presence.render();
		}

		#releaseBottomButtonRefs()
		{
			this.checkInsButtonRef = null;
			this.addCheckInButtonRef = null;
		}

		/**
		 * @return {ReturnType<typeof View>|null}
		 */
		renderBottomButtons()
		{
			const { viewMode, selectedEmployeeId, routeStatus, isTextSearchApplied } = this.state;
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

			const isTodaySelected = !this.dateFilter || this.dateFilter.isTodaySelected();
			const isAddCheckInButtonRendered = isTodaySelected && !isTextSearchApplied;
			let rightBottomButton = null;
			if (!isTodaySelected)
			{
				rightBottomButton = this.renderDateButton();
			}
			else if (isAddCheckInButtonRendered)
			{
				rightBottomButton = this.renderAddCheckInButton();
			}

			if (!isAddCheckInButtonRendered)
			{
				this.addCheckInButtonRef = null;
			}

			if (!leftButton && !rightBottomButton)
			{
				return null;
			}

			const children = leftButton ? [leftButton] : [View({ style: { flex: 1 } })];
			if (rightBottomButton)
			{
				children.push(rightBottomButton);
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
			const pendingOwnManualCount = this.#isSelfEmployee(selectedEmployeeId) && this.#isViewingToday()
				? this.#pendingOwnManualIds.size
				: 0;
			const checkInsCount = countOpenRouteCheckIns(openMarkers, pendingOwnManualCount);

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
								testId: this.getTestId(`check-ins-button-count-${checkInsCount}`),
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

		/**
		 * Open the timeline scrolled to the event, immediately center the map on that point
		 * within the visible (not covered by the sheet) area, and highlight its marker (stage 4).
		 *
		 * `chosenByUser` says whether the row the sheet comes up on is one the user pointed at, which is what
		 * the live row needs to press the control (see centerMapOnEvent).
		 *
		 * @param {string} eventId
		 * @param {number} employeeId
		 * @param {{ chosenByUser?: boolean }} [options]
		 */
		openTimelineAtEvent(eventId, employeeId, { chosenByUser = false } = {})
		{
			const { parentWidget } = this.props;
			const openToken = {};
			this.#openTimelineSheet = openToken;

			const sheet = TimelineBottomSheet.open({
				userId: employeeId,
				timestamp: this.dateFilter.getSelectedTimestamp(),
				isToday: this.dateFilter.isTodaySelected(),
				widget: parentWidget,
				selectedItemId: eventId,
				onChatClick: this.#handleChatClick,
				// Timeline tap: keep the sheet open, only center the map.
				onEventTap: (tappedEventId, tappedCoords) => this.centerMapOnEvent(tappedEventId, {
					chosenByUser: true,
					coords: tappedCoords,
				}),
				// A day still being walked gains a row for where the employee is now, and this screen is the one
				// holding that position - the sheet asks instead of following the fixes itself. The answer is null
				// for a colleague and for a day that is not today, so only the user's own today can grow the row.
				getLivePosition: () => this.#timelineLivePosition(employeeId),
				// The standing verdict, read once as the sheet mounts: it is told of every change after
				// that, but the change that put the employee on the stop may well have happened before the
				// sheet existed. Null for anyone but the user themselves - the verdict is measured against
				// the stop the user's own day ends at, and it says nothing about a colleague.
				getStayVerdict: () => (this.#isSelfEmployee(employeeId) ? this.#stayVerdict.verdict : null),
				// The moment the standing verdict took effect, for the sheet's opening seed alone: a sheet
				// opened after the departure prices the stretch the server never wrote by it.
				getStayVerdictSinceSec: () => (this.#isSelfEmployee(employeeId) ? this.#stayVerdictTurnedAtSec : null),
				// Insurance: the sheet hands its receiver over here and takes it back on unmount.
				// Held against the same token onClose is, because sheets stack: an older one going away
				// under a newer must not take the newer one's receiver with it.
				// TO REMOVE once the bus is confirmed on device - this prop and the two lines it feeds.
				onStayVerdictReceiver: (receiver) => {
					if (this.#openTimelineSheet !== openToken)
					{
						return;
					}

					this.#stayVerdictReceiver = receiver;
				},
				onClose: () => {
					if (this.#openTimelineSheet === openToken)
					{
						this.#openTimelineSheet = null;
						this.#offerPresenceAgainOnFreeMap();
					}
				},
			});

			this.centerMapOnEvent(eventId, { chosenByUser });

			return sheet;
		}

		/**
		 * The one-off pixel shift that puts a point into the part of the map the sheet does not cover: the sheet
		 * takes the bottom half, so the frame goes UP by half of what it covers. Null with no sheet on screen,
		 * which is how the camera stops ducking under one that has been closed.
		 *
		 * IMPORTANT: offset, NOT padding - easeTo padding is sticky (kept as map state) and broke fitToLayers.
		 */
		#timelineSheetOffset()
		{
			if (this.#openTimelineSheet === null)
			{
				return null;
			}

			return [0, -Math.round(Math.max(0, getTimelineSheetHeight() - MAP_BOTTOM_CHROME) / 2)];
		}

		/**
		 * Animate the map to center the event in the visible (above the sheet) map area and highlight its
		 * marker. Called only while the timeline sheet is open.
		 *
		 * The row the user CHOSE also decides the mode: the live row means "where I am now" and presses the
		 * control, every other row names a place to look at and lets it go. Merely arriving on the live row does
		 * not press it - read as a choice, entering one's own route lit the control by itself, and a lit control
		 * stops the day being framed (#frameOpenedRoute). The coordinate comes from the row that was tapped:
		 * `track-end` names the tip of whichever track the map last read, not the point the row stands on.
		 *
		 * @param {string} eventId
		 * @param {{ chosenByUser?: boolean, coords?: ?Array<number> }} [options]
		 */
		centerMapOnEvent(eventId, { chosenByUser = false, coords = null } = {})
		{
			const isLiveRow = String(eventId) === LIVE_ROUTE_POINT_ID;
			const target = isLiveRow ? this.#resolveEventCoords(eventId) : (coords ?? this.#resolveEventCoords(eventId));
			if (!target)
			{
				return;
			}

			this.#setActiveEvent(eventId);

			if (isLiveRow && chosenByUser)
			{
				this.#pressFitToMe();

				return;
			}

			if (!isLiveRow)
			{
				this.#releaseFitToMe();
			}

			// Do NOT set duration: the engine uses ANIMATION_CONFIG (~700ms).
			this.#fitMapBounds([target], {
				animate: true,
				maxZoom: 16,
				offset: this.#timelineSheetOffset(),
			});
		}

		// The fix is handed over dated by itself, never by the moment of the read: the sheet counts the
		// readings that stand on a fix of their own, and a fix the native app left undated is dated here by
		// the moment it came in.
		#timelineLivePosition(employeeId)
		{
			return timelineLivePosition({
				employeeId: Number(employeeId),
				selfId: Number(env.userId),
				isToday: this.dateFilter.isTodaySelected(),
				position: this.#currentLocationPosition,
				fixTimeMs: this.#currentLocationFixTime ?? this.#currentLocationFixSeenAt,
				now: Date.now(),
			});
		}

		// The live row stands on no point the assets saved a coordinate for - it means where the employee is
		// right now, so the camera asks the same source the sheet built the row from (getLivePosition above).
		// Every other row, terminal included, keeps naming the place it was made at.
		#resolveEventCoords(eventId)
		{
			if (String(eventId) === LIVE_ROUTE_POINT_ID)
			{
				const live = this.#timelineLivePosition(this.state.selectedEmployeeId);

				return live ? [live.lat, live.lon] : null;
			}

			return this.eventCoordsById?.[String(eventId)] ?? null;
		}

		// Highlight the active event: redraw its marker with data.active (enlarge + halo) and
		// draw the previous one the way it is drawn with nothing chosen. Icons support active (stage 3).
		//
		// Nothing chosen is the icon as built, not the built icon with active switched off: the pin the day
		// ends on is BUILT active - an open route is the selected state of its employee (route-assets) - and
		// switched off it turned into the disc of a route nobody opened, sunk onto the dot under it.
		//
		// Both markers are read through #eventMarkerAsDrawn and never off eventMarkerById directly: that
		// map holds the icon the assets were BUILT with, and selecting the stop the day ends at would
		// otherwise undo the substitution the verdict asks for - the halo would land on the icon the user
		// no longer sees.
		#setActiveEvent(eventId)
		{
			const targetMarker = (eventId === null || eventId === undefined)
				? null
				: this.#eventMarkerAsDrawn(eventId);
			const targetId = targetMarker ? targetMarker.id : null;
			// Kept even when the marker stays the same: two rows of one stack share it, and the row chosen
			// last is the one whose own point takes the outline once the stack comes apart.
			this.#activeEventId = targetMarker ? String(eventId) : null;

			if (this.activeEventMarkerId === targetId)
			{
				return;
			}

			const previousMarkerId = this.activeEventMarkerId;
			// Before the previous marker is drawn: #eventMarkerAsDrawn reads the choice off this.
			this.activeEventMarkerId = targetId;

			if (previousMarkerId)
			{
				const prevId = Object.keys(this.eventMarkerById ?? {})
					.find((id) => this.eventMarkerById[id].id === previousMarkerId);
				if (prevId !== undefined)
				{
					this.mapRef?.addMarkers([this.#eventMarkerAsDrawn(prevId)]);
				}
			}

			if (targetMarker)
			{
				this.mapRef?.addMarkers([this.#markerWithActive(targetMarker, true)]);
			}

			this.#redrawRouteEndDot(previousMarkerId);
		}

		/**
		 * The one marker of the route the choice reaches without being its own: the dot under the pin an open
		 * day ends on.
		 *
		 * The pin itself cannot show that it was chosen. It is BUILT selected - an open route IS the selected
		 * state of its employee (route-assets pushTerminalAvatar, `active: !lastPositionOnly`) - so its shape
		 * says the same thing chosen or not, and switching the state off would turn it into the disc of a
		 * route nobody opened. That leaves the dot under it, and the outline it takes is the one every other
		 * point of the day answers a choice with.
		 *
		 * Sent whenever the choice arrives on that pin or leaves it, and at no other turn: the dot is no event
		 * of the route - route-assets pushes it past eventMarkerById - so every other choice passes it by.
		 *
		 * @param {?string} previousMarkerId the marker the choice stood on before this turn
		 */
		#redrawRouteEndDot(previousMarkerId)
		{
			const pinId = this.#openRouteTerminalMarker?.id ?? null;
			if (pinId === null || (this.activeEventMarkerId !== pinId && previousMarkerId !== pinId))
			{
				return;
			}

			const dot = this.#findRouteEndDot(this.#selfRouteBuiltMarkers);
			if (dot === null)
			{
				return;
			}

			// Nothing chosen is the icon as built, the same rule the pin above is drawn by.
			this.mapRef?.addMarkers([
				this.activeEventMarkerId === pinId ? this.#markerWithActive(dot, true) : dot,
			]);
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

		// A marker tap names a point of its own; the button names none, so while the camera keeps to the
		// user's own live position the sheet opens on the row that means the same thing - the map goes on
		// following that position under it. Except while the verdict holds the employee on the stop the
		// day ends at: there the position is suppressed into the stop's own row and a live row named here
		// would double it - the defect the button was curbed against - so the sheet opens unselected and
		// the verdict keeps the only word. chosenByUser is what the branch already stands on: the mode is
		// pressed, and the centring of the live row must keep it pressed rather than refit around it (the
		// sheet reads nothing off the flag - the row it may seed rides in the id).
		#onCheckInsButtonClick = async (markerId, employeeId) => {
			const selectedItemId = getCheckInIdFromMarker(this.#tappedEndOfDay(markerId));
			const isFollowingOwnLivePosition = this.state.isFitToMeActive && this.#isSelfEmployee(employeeId);

			if (selectedItemId === null && isFollowingOwnLivePosition && !this.#isStandingOnEndStop())
			{
				return this.openTimelineAtEvent(LIVE_ROUTE_POINT_ID, employeeId, { chosenByUser: true });
			}

			return this.openTimelineAtEvent(selectedItemId, employeeId);
		};

		/**
		 * The marker a tap really means. The pin of an open day hovers a dot radius above its point and covers
		 * only the top of the dot the line ends on, so the ring left around its tip is a target of its own -
		 * and it stands for the same place. The dot is no event of the route, so the checkInId minted into its
		 * id names no row: taken at face value it opened the sheet on a row that does not exist and left the
		 * camera and the choice with nothing to land on. The pin answers for both.
		 *
		 * @param {string} markerId
		 * @returns {string}
		 */
		#tappedEndOfDay(markerId)
		{
			return markerId === this.#findRouteEndDot(this.#selfRouteBuiltMarkers)?.id
				? (this.#openRouteTerminalMarker?.id ?? markerId)
				: markerId;
		}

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

			if (this.search?.hasSearchText())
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
						onClick: () => {
							CheckInV3Analytics.sendDrawerOpen(
								DrawerOpenSectionEnum.CHECKIN,
								DrawerOpenElementEnum.ADD_CHECKIN_BUTTON,
							);

							void this.#holdSheet(CheckInForm.openInBottomSheet({
								parentWidget: this.props.parentWidget,
								analyticsElement: CheckinSentElementEnum.CHECKIN_SECTION.getValue(),
								onCheckInAdded: this.#onManualCheckInAdded,
								shouldShowSuccessToast: false,
							}));
						},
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
		/**
		 * @param {CheckInV3ContentProps} props
		 * @return {Content}
		 */
		Content: (props) => new Content(props),
	};
});
