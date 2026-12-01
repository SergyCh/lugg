/* eslint-disable */
type RoutePoint = {
	ts: number;
	coords: RouteCoords;
	gapBefore?: boolean;
};

type RouteCoords = [number, number];

type RouteSegment = {
	gap: boolean;
	points: RouteCoords[];
	times: number[];
};

type RouteTrackPoint = {
	ts: number;
	coords: RouteCoords;
	gapBefore?: boolean;
};

type RouteLayerPaint = {
	plan: DayGradientPlanItem[];
	kant: string;
};

type DayGradientPlanItem = {
	gradientStops?: GradientStops;
	color: string;
};

type GradientStops = [[0, string], [1, string]];

type RouteLayerSpec = {
	id: string;
	config: {
		type: 'polyline';
		points: RouteCoords[];
		options: RouteLayerOptions;
	};
};

type RouteLayerOptions = {
	color: string;
	weight: number;
	opacity: number;
	lineCap: string;
	lineJoin: string;
	dashArray?: string;
	gradientStops?: GradientStops;
};

type RouteMarker = {
	id: string | number;
	coords: RouteCoords;
	isManual: boolean;
};

type RouteStackItem = {
	point?: RouteMarker;
	stack?: RouteStack;
};

type RouteStack = {
	type: string;
	count: number;
	coords: RouteCoords;
	points: RouteMarker[];
};

type NumberedRouteMarker = RouteMarker & {
	markerId: string;
	num: number | null;
	type: string;
};

type RouteProjection = {
	index: number;
	t: number;
	coords: RouteCoords;
};

type RouteStackDisc = {
	kind: string;
	num?: number;
};

type RoutePoint = {
	id: number | string;
	checkInId: number | null;
	kind: string;
	num: number | null;
	isNumbered: boolean;
	isAutoStay: boolean;
	coords: RouteCoords;
	time: number | null;
	timeLabel: string;
	durationSec: number;
	observedDurationSec: number | null;
	address: string;
	note: string;
	files: unknown[] | null;
	gapBefore: boolean;
	gapBeforeSec: number;
	pausedBeforeSec: number;
	gapAfterSec?: number;
	pausedAfterSec?: number;
	isFirst: boolean;
	isLast: boolean;
	isSynthetic: boolean;
	awaitingAddress: boolean;
};

type RouteAssetsOptions = {
	isDayClosed?: boolean;
	employee?: RouteEmployee | null;
	colors?: DayColors;
	kant?: string;
};

type RouteEmployee = {
	id: number;
	name: string;
	avatar: string;
};

type DayColors = {
	from: string;
	to: string;
	closed: string;
};

type RouteAssets = {
	layers: RouteMapLayerSpec[];
	markers: RouteMarkerAsset[];
	eventCoordsById: Map<number, RouteCoords>;
	markerIdByCheckInId: Map<number, string>;
};

type RouteMapLayerSpec = RouteLayerSpec | RouteHeadingLayerSpec;

type RouteHeadingLayerSpec = {
	id: string;
	config: {
		type: 'headings';
		points: HeadingCandidate[];
	};
};

type HeadingCandidate = {
	lat: number;
	lng: number;
	bearing: number;
	order: number;
	straightMercatorMeters: number;
};

type RouteMarkerAsset = {
	id: string;
	type: string;
	coords: RouteCoords;
	memberIds: string[];
	data: RouteMarkerData;
};

type RouteMarkerData = {
	num?: number;
	durationSec?: number;
	count?: number;
	discs?: RouteStackDisc[];
	avatarUrl?: string;
	name?: string;
	id?: number;
	isAuto?: boolean;
	time?: string;
	active?: boolean;
	pathColor?: string;
	checkInCount?: number;
};

type HeadingSegment = {
	gap?: boolean;
	points?: RouteCoords[];
};

type HeadingCandidateOptions = {
	stepMeters?: number;
	maxCandidates?: number;
};

type DayMarker = {
	id: number;
	kind?: string;
	lat?: number | null;
	lon?: number | null;
	address?: string;
	time?: number | null;
	duration?: number | null;
	observedDuration?: number | null;
	description?: string;
	files?: unknown[] | null;
	dateCreate?: string;
};

type DayTrackPoint = {
	id?: number;
	lat: number;
	lon: number;
	time?: number | null;
	address?: string;
	gapBefore?: boolean;
	gapBeforeSec?: number;
	pausedBeforeSec?: number;
};

type RoutePointOptions = {
	isDayClosed?: boolean;
	isToday?: boolean;
	isAddressWaitExpired?: (checkInId: number) => boolean;
	timing?: DayTiming | null;
};

type DayTiming = {
	serverNow?: number | null;
	isDayLive?: boolean | null;
	dayStartTimestamp?: number | null;
	dayCloseTimestamp?: number | null;
	headGapSec?: number;
	headPausedSec?: number;
	tailPausedSec?: number;
	tailPauseOpen?: boolean;
	durationsSuppressed?: boolean;
};

type AddressRow = {
	address?: string;
	checkInId?: number | null;
	awaitingAddress?: boolean;
};

type AddressText = {
	state: string;
	text?: string;
};

type DotRow = {
	kind?: string;
	isDayClosed?: boolean;
	isNumbered?: boolean;
	num?: number | null;
};

type TimelineDay = {
	markers?: DayMarker[] | null;
	track?: DayTrackPoint[] | null;
	isDayClosed?: boolean;
	timing?: DayTiming | null;
	isAddressWaitExpired?: (checkInId: number) => boolean;
};

type TimelineRow = {
	kind: string;
	id: string;
	checkInId: number | null;
	blockId: string;
	num: number | null;
	isNumbered: boolean;
	isAutoStay: boolean;
	dashedRailBefore: boolean;
	gapDurationLabel: string | null;
	gapState: string | null;
	gapNote: string | null;
	gapAfterDurationLabel: string | null;
	gapAfterState: string | null;
	gapAfterNote: string | null;
	isFirst: boolean;
	isLast: boolean;
	timeLabel: string;
	durationLabel: string | null;
	address: string;
	note: string;
	files: unknown[] | null;
	coords: RouteCoords | null;
	pathShare: number | null;
	isDayClosed: boolean;
	isSynthetic: boolean;
	awaitingAddress: boolean;
};

type TimelineSummary = {
	dateLabel: string;
	checkInsLabel: string;
	distanceLabel: string;
};

type AddressByCheckInId = Record<string | number, string | null | undefined>;

type PatchedDay = {
	markers: DayMarker[];
	track: DayTrackPoint[];
};

type ShareTrackPoint = {
	ts?: number | null;
	coords: RouteCoords;
};

type GradientSegment = Pick<RouteSegment, 'gap' | 'points'>;

type RailRow = {
	pathShare: number | null;
};

type MapPalette = {
	primary: string;
	success: string;
	grey: string;
	warning: string;
	white: string;
	kant: string;
	surface: string;
	softBlue1: string;
	softBlue2: string;
	heading: string;
};

declare namespace BX.Stafftrack.RouteView {
	function buildRouteSegments(track: RoutePoint[]): RouteSegment[];

	function distanceMeters(a: RouteCoords, b: RouteCoords): number;

	function buildRouteLayers(segments: RouteSegment[], paint: RouteLayerPaint): RouteLayerSpec[];

	function stackRoutePoints(markers: RouteMarker[], radiusMeters?: number): RouteStackItem[];

	const STACK_RADIUS_METERS = 30;

	function getRoutePointMarkerId(pointId: string | number): string;

	function getRouteStackMarkerId(topPointId: string | number): string;

	function projectPoint(track: RouteCoords[], point: RouteCoords): RouteProjection | null;

	function projectionFraction(point: RouteCoords, a: RouteCoords, b: RouteCoords): number;

	function interpolatePoint(a: RouteCoords, b: RouteCoords, t: number): RouteCoords;

	function buildStackDiscs(points: NumberedRouteMarker[]): RouteStackDisc[];

	const DiscKind: Readonly<{
		MANUAL: "manual";
		AUTO: "auto";
	}>;

	function smoothPath(track: RoutePoint[]): RoutePoint[];

	function buildRouteAssets(points?: RoutePoint[], track?: RouteTrackPoint[], options?: RouteAssetsOptions): RouteAssets;

	function buildHeadingCandidates(segments: HeadingSegment[] | null, options?: HeadingCandidateOptions): HeadingCandidate[];

	const ROUTE_HEADINGS_LAYER_ID = "route-headings";

	function collectRouteBounds({ layers, markers }: Pick<RouteAssets, 'layers' | 'markers'>): RouteCoords[];

	function withActiveMarker(markers: RouteMarkerAsset[], markerId: string | null): RouteMarkerAsset[];

	function buildRoutePoints(markers?: DayMarker[], track?: DayTrackPoint[], options?: RoutePointOptions): RoutePoint[];

	function countSignificantEvents(markers: DayMarker[] | null | undefined): number;

	function dayZoneOffset(markers: DayMarker[] | null | undefined): number | null;

	function routeDistanceMeters(track?: DayTrackPoint[]): number;

	const MarkerKind: Readonly<{
		MANUAL: "manual";
		STAY: "stay";
		MERGED: "merged";
	}>;

	const RoutePointKind: Readonly<{
		START: "start";
		END: "end";
		MANUAL: "manual";
		MERGED: "merged";
		AUTO: "auto";
	}>;

	function formatGapDuration(gapSec: unknown, labelSec?: unknown): string | null;

	function formatTimeOffset(minutes: number): string;

	function isVisibleGap(gapSec: unknown): boolean;

	function roundGapMinutes(sec: number): number;

	function formatDistance(distanceMeters?: number | null): string;

	function headerDayLabel(markers: DayMarker[] | null | undefined, track: DayTrackPoint[] | null | undefined, selectedTimestampSec: number): string;

	function resolveAddressText(row: AddressRow | null | undefined): AddressText;

	const AddressState: Readonly<{
		READY: "ready";
		LOADING: "loading";
		NOT_LOADED: "notLoaded";
		UNKNOWN: "unknown";
	}>;

	const ADDRESS_WAIT_MS = 10000;

	function resolveDotVariant(row: DotRow | null | undefined): string;

	function isFinishRow(row: DotRow | null | undefined): boolean;

	const DotVariant: Readonly<{
		NUMBER: "number";
		AUTO: "auto";
		START: "start";
		FINISH: "finish";
	}>;

	function buildTimelineRows(points?: RoutePoint[], day?: TimelineDay): TimelineRow[];

	function buildTimelineSummary(day?: TimelineDay): TimelineSummary;

	function checkInIdOf(point: {
		id?: number | string;
		checkInId?: number | null;
	}): number | null;

	const GapState: Readonly<{
		NO_DATA: "no-data";
		PAUSED: "paused";
	}>;

	function patchAddresses(markers: DayMarker[] | null | undefined, track: DayTrackPoint[] | null | undefined, addressByCheckInId: AddressByCheckInId | null | undefined): PatchedDay | null;

	function pathShareAt(track: ShareTrackPoint[] | null | undefined, coords: RouteCoords | null | undefined, time?: number | null): number | null;

	function mixHexColors(fromHex: unknown, toHex: unknown, fraction: number): string | null;

	function buildDayGradientPlan(segments: GradientSegment[], colors: DayColors, isDayClosed: boolean): DayGradientPlanItem[];

	function dayColorAt(track: ShareTrackPoint[] | null | undefined, coords: RouteCoords | null | undefined, time: number | null, colors: DayColors, isDayClosed: boolean): string;

	function railShares(rows: RailRow[]): Array<number | null>;

	const HEADING_SETTLE_MS = 900;

	const LIGHT_MAP_PALETTE: Readonly<MapPalette>;

	const ROUTE_APPEAR_DROP_MS = 140;

	const ROUTE_APPEAR_DROP_SETTLE_MS = 220;

	const ROUTE_APPEAR_FIT_WAIT_MS = 750;

	const ROUTE_APPEAR_GROW_TOTAL_MS = 1400;

	const ROUTE_APPEAR_MIN_SEGMENT_MS = 120;

	const ROUTE_FULLY_VISIBLE_MARGIN_PX = 24;

	const ROUTE_GROW_ANIMATION_MS = 600;
}
