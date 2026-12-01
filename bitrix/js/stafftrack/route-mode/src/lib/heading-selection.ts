import {
	doesRouteFitView,
	findClearHeadings,
	findHeadingsWithinStretch,
	selectHeadingArrows,
} from 'location.check-in';
import { HEADING_SETTLE_MS, ROUTE_FULLY_VISIBLE_MARGIN_PX } from 'stafftrack.route-view';

type HeadingLayerId = string | number;

type ScreenRect = {
	left: number,
	right: number,
	top: number,
	bottom: number,
};

export type HeadingScene = {
	arrows: Array<{ order: number, outline: number[], axis: number[] }>,
	lines: Array<{ width: number, path: number[] }>,
};

export type HeadingScreenPoint = {
	order: number,
	x: number,
	y: number,
};

export type HeadingSpacingCandidate = {
	order: number,
	rect: ScreenRect,
	outline?: number[],
};

export type HeadingMapSurface = {
	getMapContainer?: () => HTMLElement | null,
	getMarkerElements?: (ids: string[]) => HTMLElement[],
	getHeadingLayerIds?: () => HeadingLayerId[],
	projectHeadingScene?: (layerId: HeadingLayerId) => HeadingScene | null,
	projectLayerPoints?: (layerId: HeadingLayerId) => HeadingScreenPoint[],
	setHeadingArrowsShown?: (orders: Iterable<number>) => void,
	setHeadingLayerVisible?: (isVisible: boolean) => void,
	subscribeToCameraSettled?: (handler: () => void) => () => void,
	subscribeToHeadingLayersAdded?: (handler: () => void) => () => void,
};

export type HeadingRules = {
	doesRouteFitView: (view: ScreenRect, routeRects: ScreenRect[], margin?: number) => boolean,
	findClearHeadings: (arrows: HeadingScene['arrows'], lines: HeadingScene['lines']) => Set<number>,
	findHeadingsWithinStretch: (arrows: HeadingScene['arrows'], lines: HeadingScene['lines']) => Set<number>,
	selectHeadingArrows: (candidates: HeadingSpacingCandidate[]) => Set<number>,
};

export type HeadingSelectionOptions = {
	surface: HeadingMapSurface,
	routeMarkerIds: () => string[],
	rules?: HeadingRules,
};

const MOBILE_MAP_RULES: HeadingRules = {
	doesRouteFitView,
	findClearHeadings,
	findHeadingsWithinStretch,
	selectHeadingArrows,
};

const isDrawn = (rect: DOMRect): boolean => rect.width > 0 || rect.height > 0;

export class HeadingSelection
{
	#surface: HeadingMapSurface;
	#routeMarkerIds: () => string[];
	#rules: HeadingRules;
	#isSettling: boolean = false;
	#settleTimer: ReturnType<typeof setTimeout> | null = null;
	#unsubscribeCamera: (() => void) | null;
	#unsubscribeHeadingLayers: (() => void) | null;

	constructor(options: HeadingSelectionOptions)
	{
		this.#surface = options.surface;
		this.#routeMarkerIds = options.routeMarkerIds;
		this.#rules = options.rules ?? MOBILE_MAP_RULES;
		this.#unsubscribeCamera = this.#surface.subscribeToCameraSettled?.(() => this.refresh()) ?? null;
		this.#unsubscribeHeadingLayers = this.#surface.subscribeToHeadingLayersAdded?.(() => this.refresh()) ?? null;
	}

	hold(): void
	{
		this.#isSettling = true;
		this.refresh();
		this.#clearSettleTimer();
		this.#settleTimer = setTimeout(() => {
			this.#settleTimer = null;
			this.#isSettling = false;
			this.refresh();
		}, HEADING_SETTLE_MS);
	}

	refresh(): void
	{
		const container = this.#surface.getMapContainer?.() ?? null;

		if (container === null)
		{
			return;
		}

		if (this.#isSettling || this.#routeFitsView(container))
		{
			this.#surface.setHeadingLayerVisible?.(false);

			return;
		}

		this.#surface.setHeadingLayerVisible?.(true);

		const candidates = (this.#surface.getHeadingLayerIds?.() ?? []).flatMap((layerId) => (
			this.#placeableCandidates(layerId)
		));

		this.#surface.setHeadingArrowsShown?.(this.#rules.selectHeadingArrows(candidates));
	}

	destroy(): void
	{
		this.#clearSettleTimer();
		this.#isSettling = false;
		this.#unsubscribeCamera?.();
		this.#unsubscribeCamera = null;
		this.#unsubscribeHeadingLayers?.();
		this.#unsubscribeHeadingLayers = null;
	}

	#routeFitsView(container: HTMLElement): boolean
	{
		const routeRects = (this.#surface.getMarkerElements?.(this.#routeMarkerIds()) ?? [])
			.map((element) => element.getBoundingClientRect())
			.filter((rect) => isDrawn(rect));

		return this.#rules.doesRouteFitView(
			container.getBoundingClientRect(),
			routeRects,
			ROUTE_FULLY_VISIBLE_MARGIN_PX,
		);
	}

	#placeableCandidates(layerId: HeadingLayerId): HeadingSpacingCandidate[]
	{
		const placeable = this.#placeableOutlines(layerId);

		return (this.#surface.projectLayerPoints?.(layerId) ?? [])
			.filter((point) => placeable === null || placeable.has(point.order))
			.map((point) => ({
				order: point.order,
				rect: { left: point.x, right: point.x, top: point.y, bottom: point.y },
				outline: placeable?.get(point.order),
			}));
	}

	#placeableOutlines(layerId: HeadingLayerId): Map<number, number[]> | null
	{
		const scene = this.#surface.projectHeadingScene?.(layerId) ?? null;

		if (scene === null)
		{
			return null;
		}

		const clear = this.#rules.findClearHeadings(scene.arrows, scene.lines);
		const within = this.#rules.findHeadingsWithinStretch(scene.arrows, scene.lines);

		return new Map(
			scene.arrows
				.filter((arrow) => clear.has(arrow.order) && within.has(arrow.order))
				.map((arrow) => [arrow.order, arrow.outline]),
		);
	}

	#clearSettleTimer(): void
	{
		if (this.#settleTimer !== null)
		{
			clearTimeout(this.#settleTimer);
			this.#settleTimer = null;
		}
	}
}
