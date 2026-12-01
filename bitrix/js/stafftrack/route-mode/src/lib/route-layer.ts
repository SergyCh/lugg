import { Dom } from 'main.core';
import { EventEmitter, type BaseEvent } from 'main.core.events';
import { CheckInMapEventType } from 'location.core';
import { MarkerIconFactory } from 'location.check-in';
import {
	collectRouteBounds,
	ROUTE_APPEAR_DROP_SETTLE_MS,
	ROUTE_APPEAR_FIT_WAIT_MS,
	ROUTE_GROW_ANIMATION_MS,
	withActiveMarker,
	type RouteAssets,
	type RouteMarkerAsset,
} from 'stafftrack.route-view';

import { HeadingSelection, type HeadingMapSurface } from './heading-selection';
import { isLineLayer, planGrow, seedLines } from './route-appear';
import { diffRoute, type RouteDiff } from './route-diff';

const FIT_BOUNDS_MAX_ZOOM = 16;
const MAP_EDGE_GAP = 20;
const ROUTE_MARKER_EXTENTS: Readonly<Partial<RouteFrameInsets>> = Object.freeze({
	top: 56,
	right: 12,
	bottom: 12,
	left: 12,
});

export const ROUTE_MARKER_CLICK_EVENT = 'marker-click';
export const ROUTE_HOLD_CLASS = 'stafftrack-offices-map--route-hold';
export const ROUTE_DROP_CLASS = 'stafftrack-offices-map--route-drop';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

type RouteCoords = [number, number];

type RouteMapLayer = RouteAssets['layers'][number];

type RouteMapMarker = {
	id: string,
	config: {
		coords: RouteCoords,
		markerIcon: Record<string, unknown>,
	},
};

type PendingRender = {
	assets: RouteAssets,
	options: RouteRenderOptions,
};

type PendingCenter = {
	checkInId: number,
	options: RouteCenterOptions,
};

type LayerPathOptions = {
	animated: boolean,
	duration: number,
};

export type RouteFrameInsets = {
	top: number,
	right: number,
	bottom: number,
	left: number,
};

export type RouteFrameMeasure = (extents?: Partial<RouteFrameInsets>) => RouteFrameInsets;

type FitBoundsOptions = {
	maxZoom: number,
	padding?: RouteFrameInsets,
	offset?: [number, number],
	skipClusterTransition?: boolean,
};

export type RouteMapSurface = HeadingMapSurface & {
	addLayers: (layers: RouteMapLayer[]) => void,
	removeLayers: (ids: string[]) => void,
	addMarkers: (markers: RouteMapMarker[]) => void,
	removeMarkers: (ids: string[]) => void,
	fitBounds: (bounds: RouteCoords[], options: FitBoundsOptions) => void,
	setLayerPath?: (layerId: string, path: RouteCoords[], options: LayerPathOptions) => void,
	isStyleReady?: () => boolean,
};

export type RouteLayerOptions = {
	engine: RouteMapSurface,
	measureFrame?: RouteFrameMeasure,
};

export type RouteCenterOptions = {
	maxZoom?: number,
};

export type RouteRenderOptions = {
	fitFrame?: boolean,
	appear?: boolean,
};

const isActive = (marker: RouteMarkerAsset): boolean => marker.data.active === true;

const isUnchanged = (diff: RouteDiff): boolean => (
	diff.grow.length === 0
	&& diff.addLayers.length === 0
	&& diff.removeLayerIds.length === 0
	&& diff.upsertMarkers.length === 0
	&& diff.removeMarkerIds.length === 0
);

const measureEdgeGap: RouteFrameMeasure = (extents = {}) => ({
	top: MAP_EDGE_GAP + (extents.top ?? 0),
	right: MAP_EDGE_GAP + (extents.right ?? 0),
	bottom: MAP_EDGE_GAP + (extents.bottom ?? 0),
	left: MAP_EDGE_GAP + (extents.left ?? 0),
});

const centerOffset = (padding: RouteFrameInsets): [number, number] => [
	(padding.left - padding.right) / 2,
	(padding.top - padding.bottom) / 2,
];

const prefersReducedMotion = (): boolean => window.matchMedia?.(REDUCED_MOTION_QUERY).matches === true;

function checkInIdByMarkerId(markerIdByCheckInId: Map<number, string>): Map<string, number>
{
	const byMarkerId = new Map<string, number>();

	markerIdByCheckInId.forEach((markerId, checkInId) => byMarkerId.set(markerId, checkInId));

	return byMarkerId;
}

function toMapMarkers(assets: RouteMarkerAsset[]): RouteMapMarker[]
{
	const markers: RouteMapMarker[] = [];

	assets.forEach((asset) => {
		const markerIcon = MarkerIconFactory.createIconByType(asset.type, asset.data);

		if (!markerIcon)
		{
			return;
		}

		markers.push({ id: asset.id, config: { coords: asset.coords, markerIcon } });
	});

	return markers;
}

export class RouteLayer extends EventEmitter
{
	#engine: RouteMapSurface;
	#measureFrame: RouteFrameMeasure;
	#drawn: RouteAssets | null = null;
	#markers: RouteMarkerAsset[] = [];
	#activeMarkerId: string | null = null;
	#layerIds: string[] = [];
	#markerIds: string[] = [];
	#eventCoordsById: Map<number, RouteCoords> = new Map();
	#checkInIdByMarkerId: Map<string, number> = new Map();
	#headings: HeadingSelection;
	#appearTimers: Array<ReturnType<typeof setTimeout>> = [];
	#revealTimer: ReturnType<typeof setTimeout> | null = null;
	#pendingReveal: (() => void) | null = null;
	#pendingRender: PendingRender | null = null;
	#pendingCenter: PendingCenter | null = null;

	constructor(options: RouteLayerOptions)
	{
		super();
		this.setEventNamespace('BX.Stafftrack.RouteLayer');

		this.#engine = options.engine;
		this.#measureFrame = options.measureFrame ?? measureEdgeGap;
		this.#headings = new HeadingSelection({ surface: this.#engine, routeMarkerIds: () => this.#markerIds });

		EventEmitter.subscribe(this.#engine, CheckInMapEventType.MARKER_CLICKED, this.#handleMarkerClicked);
		EventEmitter.subscribe(this.#engine, CheckInMapEventType.MAP_LOADED, this.#handleMapLoaded);
	}

	render(assets: RouteAssets, options: RouteRenderOptions = {}): void
	{
		this.hide();

		if (this.#shouldWaitForStyle(options))
		{
			this.#pendingRender = { assets, options };

			return;
		}

		this.#drawn = assets;
		this.#markers = assets.markers;
		this.#eventCoordsById = assets.eventCoordsById;
		this.#checkInIdByMarkerId = checkInIdByMarkerId(assets.markerIdByCheckInId);

		const isAppearing = options.appear === true && options.fitFrame !== false && this.#canAppear();

		if (assets.layers.length > 0)
		{
			this.#layerIds = assets.layers.map((layer) => layer.id);
			this.#engine.addLayers(isAppearing ? seedLines(assets.layers) : assets.layers);
		}

		const markers = toMapMarkers(assets.markers);

		if (markers.length > 0)
		{
			this.#markerIds = markers.map((marker) => marker.id);

			if (isAppearing)
			{
				this.#setContainerClass(ROUTE_HOLD_CLASS, true);
			}

			this.#engine.addMarkers(markers);
		}

		if (this.#layerIds.length === 0 && this.#markerIds.length === 0)
		{
			return;
		}

		this.#headings.hold();

		if (options.fitFrame === false)
		{
			return;
		}

		this.#fitFrame(assets);

		if (isAppearing)
		{
			this.#playAppear(assets);
		}
	}

	update(assets: RouteAssets): void
	{
		if (this.#pendingRender !== null)
		{
			this.#pendingRender = { ...this.#pendingRender, assets };

			return;
		}

		this.#flushReveal();

		const drawn = this.#drawn;

		if (drawn === null || this.#appearTimers.length > 0 || !this.#engine.setLayerPath)
		{
			this.render(assets, { fitFrame: false });

			return;
		}

		const next: RouteAssets = { ...assets, markers: withActiveMarker(assets.markers, this.#activeMarkerId) };
		const diff = diffRoute({ ...drawn, markers: this.#markers }, next);

		if (diff.kind === 'redraw')
		{
			this.render(assets, { fitFrame: false });

			return;
		}

		this.#drawn = next;
		this.#markers = next.markers;
		this.#eventCoordsById = next.eventCoordsById;
		this.#checkInIdByMarkerId = checkInIdByMarkerId(next.markerIdByCheckInId);
		this.#applyGrow(diff);
	}

	fit(): boolean
	{
		if (this.#pendingRender !== null)
		{
			const { assets } = this.#pendingRender;

			if (assets.markers.length + assets.layers.length === 0)
			{
				return false;
			}

			this.#pendingCenter = null;

			return true;
		}

		if (this.#drawn === null || this.#markerIds.length + this.#layerIds.length === 0)
		{
			return false;
		}

		this.#fitFrame(this.#drawn);

		return true;
	}

	setActive(markerId: string | null): void
	{
		this.#activeMarkerId = markerId;

		const next = withActiveMarker(this.#markers, markerId);
		const repainted = next.filter((marker, index) => isActive(marker) !== isActive(this.#markers[index]));

		this.#markers = next;

		if (repainted.length > 0)
		{
			this.#engine.addMarkers(toMapMarkers(repainted));
			this.#headings.refresh();
		}
	}

	centerOn(checkInId: number, options: RouteCenterOptions = {}): void
	{
		if (this.#pendingRender !== null)
		{
			this.#pendingCenter = { checkInId, options };

			return;
		}

		const coords = this.#eventCoordsById.get(checkInId);

		if (coords === undefined)
		{
			return;
		}

		this.#engine.fitBounds([coords], {
			maxZoom: options.maxZoom ?? FIT_BOUNDS_MAX_ZOOM,
			offset: centerOffset(this.#measureFrame()),
			skipClusterTransition: true,
		});
	}

	hide(): void
	{
		this.#cancelAppear();
		this.#cancelReveal();
		this.#pendingRender = null;
		this.#pendingCenter = null;

		if (this.#layerIds.length > 0)
		{
			this.#engine.removeLayers(this.#layerIds);
			this.#layerIds = [];
		}

		if (this.#markerIds.length > 0)
		{
			this.#engine.removeMarkers(this.#markerIds);
			this.#markerIds = [];
		}

		this.#drawn = null;
		this.#markers = [];
		this.#activeMarkerId = null;
		this.#eventCoordsById = new Map();
		this.#checkInIdByMarkerId = new Map();
	}

	destroy(): void
	{
		EventEmitter.unsubscribe(this.#engine, CheckInMapEventType.MARKER_CLICKED, this.#handleMarkerClicked);
		EventEmitter.unsubscribe(this.#engine, CheckInMapEventType.MAP_LOADED, this.#handleMapLoaded);
		this.#headings.destroy();
		this.hide();
	}

	#canAppear(): boolean
	{
		return (
			Boolean(this.#engine.setLayerPath)
			&& this.#engine.isStyleReady?.() === true
			&& !prefersReducedMotion()
		);
	}

	#shouldWaitForStyle(options: RouteRenderOptions): boolean
	{
		return (
			options.appear === true
			&& options.fitFrame !== false
			&& Boolean(this.#engine.setLayerPath)
			&& this.#engine.isStyleReady?.() === false
			&& !prefersReducedMotion()
		);
	}

	#playAppear(assets: RouteAssets): void
	{
		const pathById = new Map(
			assets.layers.filter((layer) => isLineLayer(layer)).map((layer) => [layer.id, layer.config.points]),
		);

		this.#scheduleAppear(ROUTE_APPEAR_FIT_WAIT_MS, () => {
			this.#setContainerClass(ROUTE_HOLD_CLASS, false);
			this.#setContainerClass(ROUTE_DROP_CLASS, true);
		});

		let at = ROUTE_APPEAR_FIT_WAIT_MS + ROUTE_APPEAR_DROP_SETTLE_MS;

		this.#scheduleAppear(at, () => this.#setContainerClass(ROUTE_DROP_CLASS, false));

		planGrow(assets.layers).forEach((step) => {
			this.#scheduleAppear(at, () => {
				step.layerIds.forEach((layerId) => {
					this.#engine.setLayerPath?.(layerId, pathById.get(layerId) ?? [], {
						animated: true,
						duration: step.durationMs,
					});
				});
				this.#headings.hold();
			});
			at += step.durationMs;
		});
	}

	#scheduleAppear(delay: number, step: () => void): void
	{
		const timer = setTimeout(() => {
			this.#appearTimers = this.#appearTimers.filter((item) => item !== timer);
			step();
		}, delay);

		this.#appearTimers.push(timer);
	}

	#applyGrow(diff: RouteDiff): void
	{
		const markers = toMapMarkers(diff.upsertMarkers);
		const removedLayerIds = new Set(diff.removeLayerIds);
		const removedMarkerIds = new Set(diff.removeMarkerIds);

		const keptLayerIds = this.#layerIds.filter((id) => !removedLayerIds.has(id));

		this.#layerIds = [
			...keptLayerIds,
			...diff.addLayers.map((layer) => layer.id).filter((id) => !keptLayerIds.includes(id)),
		];
		this.#markerIds = [
			...this.#markerIds.filter((id) => !removedMarkerIds.has(id)),
			...markers.map((marker) => marker.id).filter((id) => !this.#markerIds.includes(id)),
		];

		diff.grow.forEach(({ layerId, path }) => {
			this.#engine.setLayerPath?.(layerId, path, { animated: true, duration: ROUTE_GROW_ANIMATION_MS });
		});

		const reveal = (): void => {
			if (diff.removeLayerIds.length > 0)
			{
				this.#engine.removeLayers(diff.removeLayerIds);
			}

			if (diff.addLayers.length > 0)
			{
				this.#engine.addLayers(diff.addLayers);
			}

			if (diff.removeMarkerIds.length > 0)
			{
				this.#engine.removeMarkers(diff.removeMarkerIds);
			}

			if (markers.length > 0)
			{
				this.#engine.addMarkers(markers);
			}
		};

		if (diff.grow.length === 0)
		{
			reveal();
		}
		else
		{
			this.#pendingReveal = reveal;
			this.#revealTimer = setTimeout(() => this.#flushReveal(), ROUTE_GROW_ANIMATION_MS);
		}

		if (!isUnchanged(diff))
		{
			this.#headings.hold();
		}
	}

	#flushReveal(): void
	{
		const reveal = this.#pendingReveal;

		this.#cancelReveal();
		reveal?.();
	}

	#cancelReveal(): void
	{
		if (this.#revealTimer !== null)
		{
			clearTimeout(this.#revealTimer);
			this.#revealTimer = null;
		}

		this.#pendingReveal = null;
	}

	#cancelAppear(): void
	{
		this.#appearTimers.forEach((timer) => clearTimeout(timer));
		this.#appearTimers = [];
		this.#setContainerClass(ROUTE_HOLD_CLASS, false);
		this.#setContainerClass(ROUTE_DROP_CLASS, false);
	}

	#setContainerClass(className: string, isOn: boolean): void
	{
		const container = this.#engine.getMapContainer?.() ?? null;

		if (container === null)
		{
			return;
		}

		if (isOn)
		{
			Dom.addClass(container, className);
		}
		else
		{
			Dom.removeClass(container, className);
		}
	}

	#fitFrame(assets: RouteAssets): void
	{
		const bounds = collectRouteBounds(assets);
		const padding = this.#measureFrame(ROUTE_MARKER_EXTENTS);

		this.#engine.fitBounds(bounds, {
			maxZoom: FIT_BOUNDS_MAX_ZOOM,
			padding,
			...(bounds.length === 1 ? { offset: centerOffset(padding) } : {}),
		});
	}

	#handleMapLoaded = (): void => {
		const pending = this.#pendingRender;

		if (pending === null)
		{
			return;
		}

		const activeMarkerId = this.#activeMarkerId;
		const pendingCenter = this.#pendingCenter;

		this.#pendingRender = null;
		this.render(pending.assets, pending.options);
		this.setActive(activeMarkerId);

		if (pendingCenter !== null)
		{
			this.centerOn(pendingCenter.checkInId, pendingCenter.options);
		}
	};

	#handleMarkerClicked = (event: BaseEvent): void => {
		const checkInId = this.#checkInIdByMarkerId.get(event.getData()?.markerId);

		if (checkInId !== undefined)
		{
			this.emit(ROUTE_MARKER_CLICK_EVENT, { checkInId });
		}
	};
}
