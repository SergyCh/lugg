/* eslint-disable */
type RouteModeOptions = {
	layer: BX.Stafftrack.RouteLayer;
	offices: RouteOfficeSurface;
	container?: HTMLElement | null;
	api?: RouteSource;
	palette?: BX.Stafftrack.RouteView.MapPalette | null;
	onStateChange?: (state: RouteModeStateValue, day: RouteDay | null) => void;
};

type RouteLayerOptions = {
	engine: RouteMapSurface;
	measureFrame?: RouteFrameMeasure;
};

type RouteMapSurface = HeadingMapSurface & {
	addLayers: (layers: RouteMapLayer[]) => void;
	removeLayers: (ids: string[]) => void;
	addMarkers: (markers: RouteMapMarker[]) => void;
	removeMarkers: (ids: string[]) => void;
	fitBounds: (bounds: RouteCoords[], options: FitBoundsOptions) => void;
	setLayerPath?: (layerId: string, path: RouteCoords[], options: LayerPathOptions) => void;
	isStyleReady?: () => boolean;
};

type HeadingMapSurface = {
	getMapContainer?: () => HTMLElement | null;
	getMarkerElements?: (ids: string[]) => HTMLElement[];
	getHeadingLayerIds?: () => HeadingLayerId[];
	projectHeadingScene?: (layerId: HeadingLayerId) => HeadingScene | null;
	projectLayerPoints?: (layerId: HeadingLayerId) => HeadingScreenPoint[];
	setHeadingArrowsShown?: (orders: Iterable<number>) => void;
	setHeadingLayerVisible?: (isVisible: boolean) => void;
	subscribeToCameraSettled?: (handler: () => void) => () => void;
	subscribeToHeadingLayersAdded?: (handler: () => void) => () => void;
};

type HeadingLayerId = string | number;

type HeadingScene = {
	arrows: Array<{
		order: number;
		outline: number[];
		axis: number[];
	}>;
	lines: Array<{
		width: number;
		path: number[];
	}>;
};

type HeadingScreenPoint = {
	order: number;
	x: number;
	y: number;
};

type RouteMapLayer = BX.Stafftrack.RouteView.RouteAssets['layers'][number];

type RouteMapMarker = {
	id: string;
	config: {
		coords: RouteCoords;
		markerIcon: Record<string, unknown>;
	};
};

type RouteCoords = [number, number];

type FitBoundsOptions = {
	maxZoom: number;
	padding?: RouteFrameInsets;
	offset?: [number, number];
	skipClusterTransition?: boolean;
};

type RouteFrameInsets = {
	top: number;
	right: number;
	bottom: number;
	left: number;
};

type LayerPathOptions = {
	animated: boolean;
	duration: number;
};

type RouteFrameMeasure = (extents?: Partial<RouteFrameInsets>) => RouteFrameInsets;

type RouteRenderOptions = {
	fitFrame?: boolean;
	appear?: boolean;
};

type RouteCenterOptions = {
	maxZoom?: number;
};

type RouteOfficeSurface = {
	setRouteMode: (isOn: boolean) => void;
};

type RouteSource = {
	get: (employeeId: number) => Promise<RouteDay>;
};

type RouteDay = {
	employee: RouteDayEmployee | null;
	pullTag: string;
	track: BX.Stafftrack.RouteView.DayTrackPoint[];
	markers: BX.Stafftrack.RouteView.DayMarker[];
	isDayClosed: boolean;
	timing: BX.Stafftrack.RouteView.DayTiming;
};

type RouteDayEmployee = {
	id: number;
	name: string;
	workPosition: string;
	avatar: string;
};

type RouteModeStateValue = typeof BX.Stafftrack.RouteModeState[keyof typeof BX.Stafftrack.RouteModeState];

declare namespace BX.Stafftrack {
	class RouteMode {
		constructor(options: RouteModeOptions);
		getState(): RouteModeStateValue;
		getDay(): RouteDay | null;
		getEmployeeId(): number;
		getPalette(): BX.Stafftrack.RouteView.MapPalette;
		open(employeeId: number): Promise<void>;
		fit(): boolean;
		reload(): Promise<void>;
		destroy(): void;
	}

	class RouteLayer extends BX.Event.EventEmitter {
		constructor(options: RouteLayerOptions);
		render(assets: BX.Stafftrack.RouteView.RouteAssets, options?: RouteRenderOptions): void;
		update(assets: BX.Stafftrack.RouteView.RouteAssets): void;
		fit(): boolean;
		setActive(markerId: string | null): void;
		centerOn(checkInId: number, options?: RouteCenterOptions): void;
		hide(): void;
		destroy(): void;
	}

	const RouteModeState: Readonly<{
		LOADING: "loading";
		READY: "ready";
		EMPTY: "empty";
		ERROR: "error";
	}>;

	function buildDayAssets(day: RouteDay, palette?: BX.Stafftrack.RouteView.MapPalette): BX.Stafftrack.RouteView.RouteAssets;

	const ROUTE_MARKER_CLICK_EVENT = "marker-click";

	class RouteApi {
		get(employeeId: number): Promise<RouteDay>;
	}

	const routeApi: RouteApi;

	const ROUTE_ACCESS_DENIED = "STAFFTRACK_ROUTE_ACCESS_DENIED";

	const ROUTE_REQUEST_FAILED = "STAFFTRACK_ROUTE_REQUEST_FAILED";
}
