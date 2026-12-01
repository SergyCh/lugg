declare type CheckInV3TrackPoint = {
	id: number | string | null,
	lat: number,
	lon: number,
	time: number,
	gapBefore?: boolean,
	address?: string,
};

declare type CheckInV3RouteMarker = {
	id: number | string | null,
	kind: string,
	lat: number | null,
	lon: number | null,
	time: number | null,
	dateCreate?: string,
	duration?: number | null,
	observedDuration?: number | null,
	address?: string | null,
	description?: string,
	auto?: { time: number, lat?: number | null, lon?: number | null } | null,
	subKind?: 'day_start' | 'day_end',
};

declare type CheckInV3RouteData = {
	markers: Array<CheckInV3RouteMarker>,
	track: Array<CheckInV3TrackPoint>,
	isDayClosed: boolean,
};

declare type CheckInV3Employee = {
	id: number,
	name: string,
	avatar: string | null,
	firstName?: string,
	lastName?: string,
	secondName?: string,
	position?: string,
	checkInId?: number | string | null,
	checkInsCount?: number,
	manualCheckInsCount?: number,
};

declare type CheckInV3StayBase = {
	id: string | number,
	lat: number,
	lng: number,
	avatarUrl: string | null,
	name: string,
	employeeId: number | null,
	isNumbered: boolean,
};

declare type CheckInV3HeldStayBase = CheckInV3RouteData & {
	employeeId: number | null,
	name: string,
	avatarUrl: string | null,
	base: CheckInV3StayBase | null,
};

declare type CheckInV3StayVerdictState = {
	verdict: string | null,
	confirmations: number,
	exitAccuracyMeters: number | null,
};

declare type CheckInV3StackDisc = { kind: 'manual', num: number } | { kind: 'auto' | 'green' | 'checker' };

declare type CheckInV3MarkerData = {
	id?: number | string | null,
	name?: string,
	avatarUrl?: string | null,
	time?: string,
	isAuto?: boolean,
	isDayClosed?: boolean,
	checkInCount?: number,
	active?: boolean,
	live?: boolean,
	tremble?: number | null,
	pathColor?: string,
	stale?: boolean,
	pulse?: boolean,
	collapsedOnly?: boolean,
	num?: number,
	durationSec?: number | null,
	discs?: Array<CheckInV3StackDisc>,
	count?: number,
	hasDayStart?: boolean,
	hasDayFinish?: boolean,
	members?: Array<{ id: number, avatarUrl: string | null, name: string }>,
};

declare type CheckInV3MapMarker = {
	id: string,
	config: {
		coords: Array<number>,
		markerIcon: { type: string, data: CheckInV3MarkerData },
		zIndex?: number,
		animate?: boolean,
		overlay?: boolean,
	},
};

declare type CheckInV3LayerOptions = {
	color?: string,
	weight?: number,
	opacity?: number,
	dashArray?: string,
	gradientStops?: Array<[number, string]>,
};

declare type CheckInV3LiveTail = {
	last: Array<number>,
	backgroundLayerId: string | null,
	mainLayerId: string,
	basePoints: Array<Array<number>>,
	baseTimeSec: number | null,
	drawnGeometry: Array<Array<Array<number>>>,
	drawnGeometryTimes: Array<Array<number>>,
	freshFromSec: number | null,
	mainOptions?: CheckInV3LayerOptions,
	bridgeOptions?: CheckInV3LayerOptions,
	bridgeLayerId: string,
	detachedBackgroundLayerId: string,
	detachedMainLayerId: string,
};

declare type CheckInV3LiveTailSent = {
	onSegment: boolean,
	backgroundLayerId: string | null,
	mainLayerId: string,
	bridgeLayerId: string | null,
	points: Array<Array<number>> | null,
};

declare type CheckInV3LivePathFix = {
	latitude: number,
	longitude: number,
	timeSec: number,
	accuracyMeters?: number | null,
	gapBefore?: boolean,
};

declare type CheckInV3LivePathCovered = {
	geometry: Array<Array<Array<number>>> | null,
	length: number,
	lastFix: CheckInV3LivePathFix | null,
	blockedFix: CheckInV3LivePathFix | null,
	vertexCount: number,
	cursor: number,
	judged: number,
	judgedFix: CheckInV3LivePathFix | null,
	run: {
		fromIndex: number,
		departureMeters: number,
		final: boolean,
		breakIndex: number,
		judgedEdges: number,
		foldBefore: number | null,
	} | null,
};

declare type CheckInV3LiveTailSmoothMemo = {
	firstFix: CheckInV3LivePathFix,
	settledLastFix: CheckInV3LivePathFix,
	settledCount: number,
	settledPoints: Array<{ latitude: number, longitude: number }>,
};

declare type CheckInV3OpenRouteData = CheckInV3RouteData & { employee: CheckInV3Employee };

declare type CheckInV3TeamRoute = {
	color: string,
	lane: number,
	routeLayerIds: Array<string>,
	routeMarkerIds: Array<string>,
	terminalMarker: CheckInV3MapMarker | null,
	lastPointTime: number,
	data: CheckInV3RouteData,
};

declare type CheckInV3TeamFanout = {
	trackByLane: Map<number, Array<CheckInV3TrackPoint>>,
	shiftedByLane: Map<number, Array<{ lat: number, lon: number }>>,
};

declare type CheckInV3HeldOwnProjection = {
	routeData: CheckInV3RouteData | null,
	projected: CheckInV3RouteData | null,
};

declare type CheckInV3StoredCheckIn = {
	id: number | string,
	userId: number,
	entityType: number,
	latitude?: number | null,
	longitude?: number | null,
	dateCreate?: string,
	dateCreateSec?: number,
};

declare type CheckInV3GeoPositionParams = {
	status: string,
	latitude: number,
	longitude: number,
	timestamp?: number,
	accuracyMeters?: number | null,
};
