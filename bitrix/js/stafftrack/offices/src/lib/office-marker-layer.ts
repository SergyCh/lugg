import { Dom, Event, Loc, Type } from 'main.core';
import { EventEmitter, type BaseEvent } from 'main.core.events';
import { Center as NotificationCenter } from 'ui.notification';
import { CheckInMapEventType } from 'location.core';
import {
	buildIconKey,
	CI_OFFICE_PIN,
	CI_TREMBLE_CYCLE_S,
	CLUSTER_MAX_SHOWCASE_MEMBERS,
	MarkerIconFactory,
	MarkerType,
	OFFICE_PLATE_MAX_FACES,
	PLATE_MIN_ZOOM,
} from 'location.check-in';

import { officeApi, type Office, type OfficeEmployee } from './api/office-api';
import { getOfficeIdFromMarker, getOfficeMarkerId } from './marker-ids';
import { frameCenterOffset, measureMapFrame, type MapFrameInsets } from './map-frame';
import { createOfficeClusterIcon, type OfficeClusterIcon } from './office-cluster-icon';
import { OfficeClusterShowcase } from './office-cluster-showcase';
import { isMotionReduced } from './office-cluster-cycle';
import { planOfficeReveal, REVEAL_DURATION_MS, type RevealRect } from './office-reveal';
import { startMarkerHold, type MarkerHold } from './marker-intro';

import './office-marker.css';

const NO_PLATE_CLASS = 'ci-zoom-no-plate';
const FIT_BOUNDS_MAX_ZOOM = 16;
const FOCUS_ZOOM = 16;
const OFFICE_PLATE_HALF_WIDTH = 120;
const OFFICE_MARKER_EXTENTS: Readonly<Partial<MapFrameInsets>> = Object.freeze({
	top: CI_OFFICE_PIN.DISC + CI_OFFICE_PIN.KANT,
	right: OFFICE_PLATE_HALF_WIDTH,
	bottom: 64,
	left: OFFICE_PLATE_HALF_WIDTH,
});
const LIST_ERROR_BALLOON_ID = 'stafftrack-offices-list-error';
const MARKER_KEYBOARD_ATTRIBUTE = 'data-keyboard-ready';
const MARKER_ACTIVATION_KEYS: ReadonlySet<string> = new Set(['Enter', ' ', 'Spacebar']);
const CLUSTER_MARKER_SELECTOR = '.stafftrack-offices-cluster-marker';
const CLUSTER_COUNT_SELECTOR = '[data-count]';
const CLUSTER_OFFICES_SELECTOR = '[data-office-ids]';
const TREMBLE_SLOT_PROPERTY = '--ci-tremble-slot';
const PLATE_SELECTOR = '.ci-office-plate';

type OfficeCoords = [number, number];

type ClusteringOptions = {
	animated: boolean,
	clusterIconFactory: (markerConfigs: unknown[]) => OfficeClusterIcon,
};

type FitAllOfficesOptions = {
	evenUnderRoute?: boolean,
};

type FitBoundsOptions = {
	maxZoom: number,
	padding?: MapFrameInsets,
	offset?: [number, number],
	skipClusterTransition?: boolean,
};

type MapSettings = {
	fitBoundsPadding: MapFrameInsets,
};

export type OfficeMarkerHandle = {
	getElement: () => HTMLElement,
};

export type OfficesMapSurface = {
	mapZoom: number,
	markers: Map<string, OfficeMarkerHandle>,
	addMarkers: (markers: OfficeMarker[]) => void,
	removeMarkers: (markerIds: string[]) => void,
	enableClustering: (options: ClusteringOptions) => void,
	disableClustering: () => void,
	fitBounds: (bounds: OfficeCoords[], options: FitBoundsOptions) => void,
	updateSettings: (settings: MapSettings) => void,
	subscribeToCameraMove: (handler: () => void) => () => void,
	onceSettled?: (handler: () => void) => () => void,
	panBy?: (offset: [number, number], options: { duration: number }) => void,
	subscribeToUserMove?: (handler: () => void) => () => void,
	getMarkerConfig?: (markerId: string) => unknown,
	setClusterIcon?: (markerIds: string[], icon: OfficeClusterIcon) => void,
};

export type OfficeRevealPlacement = {
	popup: RevealRect | null,
	followsMarker: boolean,
};

export type OfficeRevealStage = 'open' | 'content';

export type OfficeSelectionListener = (officeId: number | null, markerElement: HTMLElement | null) => void;

export type OfficeUpdateResult = {
	isOnMap: boolean,
	isMoved: boolean,
};

export type OfficeUpdateOptions = {
	isStaffChanged?: boolean,
};

export type OfficeMarkerLayerOptions = {
	engine: OfficesMapSurface,
	container: HTMLElement,
	onSelectionChange?: OfficeSelectionListener,
	onOfficesRendered?: () => void,
	onPlateVisibilityChange?: () => void,
	waitBeforeIntro?: () => Promise<void>,
};

type OfficeMarkerFace = {
	id: number,
	name: string,
	avatarUrl: string | null,
};

type OfficeIconData = {
	officeId: number,
	title: string,
	name: string,
	avatarUrl?: string,
	live: boolean,
	assignedCount: number,
	isEmployeeListAvailable: boolean,
	active: boolean,
	tremble: number | null,
	employees?: OfficeMarkerFace[],
	assignedLabel?: string,
};

type OfficeMarker = {
	id: string,
	config: {
		coords: OfficeCoords,
		markerIcon: Record<string, unknown>,
		markerType: string,
		officeId: number,
		avatarUrl?: string,
		name: string,
		live: boolean,
		appear?: boolean,
	},
};

type MarkerPaintOptions = {
	appear?: boolean,
};

function rectOf(element: HTMLElement): RevealRect
{
	const { left, top, width, height } = element.getBoundingClientRect();

	return { left, top, width, height };
}

function markerRectOf(element: HTMLElement): RevealRect
{
	const pin = rectOf(element);
	const plate = element.querySelector(PLATE_SELECTOR);
	const plateRect = plate instanceof HTMLElement ? rectOf(plate) : null;

	if (plateRect === null || plateRect.width === 0 || plateRect.height === 0)
	{
		return pin;
	}

	const left = Math.min(pin.left, plateRect.left);
	const top = Math.min(pin.top, plateRect.top);
	const right = Math.max(pin.left + pin.width, plateRect.left + plateRect.width);
	const bottom = Math.max(pin.top + pin.height, plateRect.top + plateRect.height);

	return { left, top, width: right - left, height: bottom - top };
}

function hasCoords(office: Office): boolean
{
	return Type.isNumber(office?.address?.latitude) && Type.isNumber(office?.address?.longitude);
}

function coordsOf(office: Office): OfficeCoords
{
	return [office.address.latitude, office.address.longitude];
}

function isAtSamePoint(office: Office, other: Office): boolean
{
	return office.address.latitude === other.address.latitude
		&& office.address.longitude === other.address.longitude
	;
}

export class OfficeMarkerLayer
{
	#engine: OfficesMapSurface;
	#container: HTMLElement;
	#onSelectionChange: OfficeSelectionListener | null;
	#onOfficesRendered: (() => void) | null;
	#onPlateVisibilityChange: (() => void) | null;
	#offices: Map<number, Office> = new Map();
	#officesBeforeList: Map<number, Office> = new Map();
	#visibleOfficeIds: Set<number> = new Set();
	#requestedOfficeIds: number[] | null = null;
	#isListSettled: boolean = false;
	#selectedOfficeId: number | null = null;
	#focusedOfficeId: number | null = null;
	#listErrorShown: boolean = false;
	#routeMode: boolean = false;
	#handlers: Record<string, (event: BaseEvent) => void>;
	#markerDomObserver: MutationObserver | null = null;
	#accessibilityFrameId: number | null = null;
	#clusterShowcase: OfficeClusterShowcase = new OfficeClusterShowcase();
	#paintedTremble: Map<number, number | null> = new Map();
	#waitBeforeIntro: (() => Promise<void>) | null;
	#markerHold: MarkerHold | null = null;
	#cancelIntroWait: (() => void) | null = null;
	#unsubscribeFromUserMove: (() => void) | null = null;
	#isCameraTakenByUser: boolean = false;

	constructor(options: OfficeMarkerLayerOptions)
	{
		this.#engine = options.engine;
		this.#container = options.container;
		this.#onSelectionChange = options.onSelectionChange ?? null;
		this.#onOfficesRendered = options.onOfficesRendered ?? null;
		this.#onPlateVisibilityChange = options.onPlateVisibilityChange ?? null;
		this.#waitBeforeIntro = options.waitBeforeIntro ?? null;
		this.#handlers = {
			[CheckInMapEventType.MAP_LOADED]: this.#handleMapLoaded,
			[CheckInMapEventType.ZOOM_CHANGED]: this.#handleZoomChanged,
			[CheckInMapEventType.MARKER_CLICKED]: this.#handleMarkerClicked,
			[CheckInMapEventType.CLUSTER_CLICKED]: this.#handleClusterClicked,
		};

		Object.entries(this.#handlers).forEach(
			([event, handler]) => EventEmitter.subscribe(this.#engine, event, handler),
		);

		this.#unsubscribeFromUserMove = this.#engine.subscribeToUserMove?.(() => {
			this.#isCameraTakenByUser = true;
		}) ?? null;
	}

	getOffices(): Promise<Office[] | null>
	{
		return officeApi.getList();
	}

	getMarkerElement(officeId: number): HTMLElement | null
	{
		return this.#visibleOfficeIds.has(officeId) ? this.#markerElementOf(officeId) : null;
	}

	showOffices(officeIds: number[] | null): void
	{
		this.#requestedOfficeIds = officeIds;

		if (!this.#isListSettled)
		{
			return;
		}

		const nextIds = this.#resolveVisibleOfficeIds();
		const hiddenIds = [...this.#visibleOfficeIds].filter((id) => !nextIds.has(id));
		const shownIds = [...nextIds].filter((id) => !this.#visibleOfficeIds.has(id));

		this.#visibleOfficeIds = nextIds;

		if (hiddenIds.length > 0)
		{
			this.#engine.removeMarkers(hiddenIds.map((id) => getOfficeMarkerId(id)));
		}

		if (this.#focusedOfficeId !== null && !nextIds.has(this.#focusedOfficeId))
		{
			this.#focusedOfficeId = null;
		}

		if (this.#selectedOfficeId !== null && !nextIds.has(this.#selectedOfficeId))
		{
			this.selectOffice(null);
		}

		this.#repaintMarkers(shownIds);
		this.#syncTrembleQueue();
		this.fitAllOffices();
	}

	isRouteMode(): boolean
	{
		return this.#routeMode;
	}

	setRouteMode(isOn: boolean): void
	{
		if (this.#routeMode === isOn)
		{
			return;
		}

		this.#routeMode = isOn;

		if (isOn)
		{
			this.#engine.disableClustering();
			Dom.addClass(this.#container, NO_PLATE_CLASS);

			return;
		}

		this.#engine.enableClustering({ animated: true, clusterIconFactory: createOfficeClusterIcon });
		this.#applyPlateVisibility(this.#engine.mapZoom);
	}

	fitAllOffices({ evenUnderRoute = false }: FitAllOfficesOptions = {}): void
	{
		const coords = this.#visibleOffices().map((office) => coordsOf(office));

		if ((this.#routeMode && !evenUnderRoute) || coords.length === 0)
		{
			return;
		}

		this.#engine.fitBounds(coords, {
			maxZoom: FIT_BOUNDS_MAX_ZOOM,
			...this.#frameOf(coords, this.#framePadding()),
			skipClusterTransition: true,
		});
	}

	addOffice(office: Office): boolean
	{
		if (!hasCoords(office))
		{
			return false;
		}

		// The list being loaded was asked for before this office existed
		if (!this.#isListSettled)
		{
			this.#officesBeforeList.set(office.id, office);

			return false;
		}

		const isFirstOffice = this.#offices.size === 0;
		this.#offices.set(office.id, office);
		this.#visibleOfficeIds = this.#resolveVisibleOfficeIds();
		if (isFirstOffice)
		{
			this.#putOfficesOnMap(this.#framePadding());
		}

		// The focus repaints the marker of the office, which puts a new one on the map
		const isFocused = this.focusOffice(office.id);
		this.#syncTrembleQueue();

		return isFocused;
	}

	placeOffice(office: Office, { isStaffChanged = false }: OfficeUpdateOptions = {}): boolean
	{
		if (this.#offices.has(office.id))
		{
			return this.updateOffice(office, { isStaffChanged }).isOnMap;
		}

		if (!hasCoords(office))
		{
			return false;
		}

		if (!this.#isListSettled)
		{
			this.#officesBeforeList.set(office.id, office);

			return false;
		}

		const isFirstOffice = this.#offices.size === 0;
		this.#offices.set(office.id, office);
		this.#visibleOfficeIds = this.#resolveVisibleOfficeIds();

		if (isFirstOffice)
		{
			this.#putOfficesOnMap(this.#framePadding(), { appear: true });
		}
		else
		{
			this.#repaintMarkers([office.id], { appear: true });
		}

		this.#syncTrembleQueue();

		return this.#visibleOfficeIds.has(office.id);
	}

	updateOffice(office: Office, { isStaffChanged = false }: OfficeUpdateOptions = {}): OfficeUpdateResult
	{
		const known = this.#offices.get(office.id);
		if (!known)
		{
			return { isOnMap: this.addOffice(office), isMoved: false };
		}

		// The plate shows the staff as the list counts them, while a single office card carries its own slice
		const takesFaces = isStaffChanged && known.isEmployeeListAvailable && office.isEmployeeListAvailable;

		this.#offices.set(office.id, {
			...office,
			assignedCount: isStaffChanged ? office.assignedCount : known.assignedCount,
			isEmployeeListAvailable: known.isEmployeeListAvailable,
			employees: takesFaces ? office.employees : known.employees,
		});
		this.#repaintMarkers([office.id]);

		return {
			isOnMap: this.#visibleOfficeIds.has(office.id),
			isMoved: !isAtSamePoint(known, office),
		};
	}

	removeOffice(officeId: number): void
	{
		this.#officesBeforeList.delete(officeId);

		if (!this.#offices.delete(officeId))
		{
			return;
		}

		if (this.#visibleOfficeIds.delete(officeId))
		{
			this.#engine.removeMarkers([getOfficeMarkerId(officeId)]);
		}

		if (this.#focusedOfficeId === officeId)
		{
			this.#focusedOfficeId = null;
		}

		if (this.#selectedOfficeId === officeId)
		{
			this.selectOffice(null);
		}

		this.#paintedTremble.delete(officeId);
		this.#syncTrembleQueue();
	}

	destroy(): void
	{
		Object.entries(this.#handlers).forEach(
			([event, handler]) => EventEmitter.unsubscribe(this.#engine, event, handler),
		);

		this.#markerDomObserver?.disconnect();
		this.#markerDomObserver = null;

		this.#clusterShowcase.dispose();
		this.#cancelIntroWait?.();
		this.#cancelIntroWait = null;
		this.#markerHold?.dispose();
		this.#unsubscribeFromUserMove?.();
		this.#unsubscribeFromUserMove = null;
		Dom.style(this.#container, TREMBLE_SLOT_PROPERTY, null);

		if (this.#accessibilityFrameId !== null)
		{
			cancelAnimationFrame(this.#accessibilityFrameId);
			this.#accessibilityFrameId = null;
		}
	}

	getSelectedOfficeId(): number | null
	{
		return this.#selectedOfficeId;
	}

	selectOffice(officeId: number | null): void
	{
		if (this.#selectedOfficeId === officeId)
		{
			return;
		}

		const previousIds = [this.#selectedOfficeId, this.#focusedOfficeId];

		this.#selectedOfficeId = officeId;
		this.#focusedOfficeId = null;
		this.#isCameraTakenByUser = false;

		this.#repaintMarkers([...previousIds, officeId]);

		this.#onSelectionChange?.(officeId, officeId === null ? null : this.#markerElementOf(officeId));
	}

	revealOffice(officeId: number, placement: OfficeRevealPlacement, stage: OfficeRevealStage): boolean
	{
		const element = this.#markerElementOf(officeId);

		if (
			officeId !== this.#selectedOfficeId
			|| this.#isCameraTakenByUser
			|| element === null
			|| !element.isConnected
			|| !this.#engine.panBy
		)
		{
			return false;
		}

		const shift = planOfficeReveal({
			map: rectOf(this.#container),
			marker: markerRectOf(element),
			popup: placement.popup,
			popupFollowsMarker: placement.followsMarker,
			onlyWhenHidden: stage === 'content',
		});

		if (shift === null)
		{
			return false;
		}

		this.#engine.panBy([-shift.dx, -shift.dy], { duration: isMotionReduced() ? 0 : REVEAL_DURATION_MS });

		return true;
	}

	focusOffice(officeId: number): boolean
	{
		const office = this.#offices.get(officeId);

		if (!office || !this.#visibleOfficeIds.has(officeId))
		{
			return false;
		}

		const previousFocusedId = this.#focusedOfficeId;

		this.#focusedOfficeId = officeId;

		this.#repaintMarkers([previousFocusedId, officeId]);
		this.#engine.fitBounds([coordsOf(office)], {
			maxZoom: FOCUS_ZOOM,
			offset: frameCenterOffset(this.#framePadding()),
		});

		return true;
	}

	#repaintMarkers(officeIds: (number | null)[], options: MarkerPaintOptions = {}): void
	{
		const repainted = [...new Set(officeIds)]
			.filter((id): id is number => id !== null && this.#visibleOfficeIds.has(id))
		;

		if (repainted.length === 0)
		{
			return;
		}

		this.#engine.addMarkers(this.#createOfficeMarkers(repainted, options));
		this.#applyMarkerAccessibility(repainted);
		this.#repaintClustersOf(repainted);
	}

	#repaintClustersOf(officeIds: number[]): void
	{
		const engine = this.#engine;
		if (!engine.getMarkerConfig || !engine.setClusterIcon)
		{
			return;
		}

		this.#container.querySelectorAll<HTMLElement>(CLUSTER_OFFICES_SELECTOR).forEach((cluster) => {
			const memberIds = (cluster.dataset.officeIds ?? '').split(',').map(Number);
			if (!memberIds.some((officeId) => officeIds.includes(officeId)))
			{
				return;
			}

			const markerIds = memberIds.map((officeId) => getOfficeMarkerId(officeId));
			const configs = markerIds.map((markerId) => engine.getMarkerConfig?.(markerId));
			engine.setClusterIcon?.(markerIds, createOfficeClusterIcon(configs, false));
		});
	}

	#markerElementOf(officeId: number): HTMLElement | null
	{
		return this.#engine.markers?.get(getOfficeMarkerId(officeId))?.getElement() ?? null;
	}

	#applyMarkerAccessibility(officeIds: number[]): void
	{
		officeIds.forEach((officeId) => {
			const element = this.#markerElementOf(officeId);
			const office = this.#offices.get(officeId);

			if (element === null || !office)
			{
				return;
			}

			Dom.attr(element, 'role', 'button');
			Dom.attr(element, 'tabindex', '0');
			Dom.attr(element, 'aria-haspopup', 'dialog');
			Dom.attr(element, 'aria-label', office.title);

			if (Dom.attr(element, MARKER_KEYBOARD_ATTRIBUTE) === 'Y')
			{
				return;
			}

			Dom.attr(element, MARKER_KEYBOARD_ATTRIBUTE, 'Y');
			Event.bind(element, 'keydown', (event: KeyboardEvent) => this.#activateMarkerByKey(event, officeId));
		});
	}

	#activateMarkerByKey(event: KeyboardEvent, officeId: number): void
	{
		if (!MARKER_ACTIVATION_KEYS.has(event.key))
		{
			return;
		}

		event.preventDefault();
		this.selectOffice(officeId);
	}

	#observeMarkerDom(): void
	{
		if (this.#markerDomObserver !== null)
		{
			return;
		}

		this.#markerDomObserver = new MutationObserver(() => this.#scheduleAccessibility());
		this.#markerDomObserver.observe(this.#container, { childList: true, subtree: true });
	}

	#scheduleAccessibility(): void
	{
		if (this.#accessibilityFrameId !== null)
		{
			return;
		}

		this.#accessibilityFrameId = requestAnimationFrame(() => {
			this.#accessibilityFrameId = null;
			this.#applyMarkerAccessibility([...this.#visibleOfficeIds]);
			this.#applyClusterAccessibility();
		});
	}

	#applyClusterAccessibility(): void
	{
		this.#container.querySelectorAll<HTMLElement>(CLUSTER_MARKER_SELECTOR).forEach((cluster) => {
			const count = cluster.querySelector<HTMLElement>(CLUSTER_COUNT_SELECTOR)?.dataset.count ?? '';

			Dom.attr(cluster, 'tabindex', '0');
			Dom.attr(cluster, 'aria-label', Loc.getMessage(
				'STAFFTRACK_OFFICES_CLUSTER_ARIA_LABEL',
				{ '#COUNT#': count },
			) ?? '');

			if (Dom.attr(cluster, MARKER_KEYBOARD_ATTRIBUTE) === 'Y')
			{
				return;
			}

			Dom.attr(cluster, MARKER_KEYBOARD_ATTRIBUTE, 'Y');
			Event.bind(cluster, 'keydown', this.#activateClusterByKey);
		});
	}

	#activateClusterByKey = (event: KeyboardEvent): void => {
		if (!MARKER_ACTIVATION_KEYS.has(event.key))
		{
			return;
		}

		event.preventDefault();
		(event.currentTarget as HTMLElement).click();
	};

	#handleMapLoaded = (): void => {
		this.#applyPlateVisibility(this.#engine.mapZoom);
		void this.#renderOffices();
	};

	#handleZoomChanged = (event: BaseEvent): void => {
		this.#applyPlateVisibility(event.getData()?.zoom);
		this.#scheduleAccessibility();
	};

	#handleMarkerClicked = (event: BaseEvent): void => {
		this.selectOffice(getOfficeIdFromMarker(event.getData()?.markerId));
	};

	#handleClusterClicked = (event: BaseEvent): void => {
		this.#frameCluster(event.getData()?.markerIds);
	};

	async #renderOffices(): Promise<void>
	{
		const offices = await officeApi.getList();

		if (offices === null)
		{
			this.#showListLoadError();
		}
		else
		{
			this.#listErrorShown = false;
		}

		// Without the list the map keeps the offices it knows, including those created while it was loading
		this.#isListSettled = true;
		this.#offices = new Map(
			[...(offices ?? this.#offices.values()), ...this.#officesBeforeList.values()]
				.filter((office) => hasCoords(office))
				.map((office) => [office.id, office]),
		);
		this.#officesBeforeList.clear();
		this.#visibleOfficeIds = this.#resolveVisibleOfficeIds();
		this.#applyTrembleSlot();

		if (this.#offices.size === 0)
		{
			return;
		}

		const introHold = this.#markerHold === null ? startMarkerHold({ container: this.#container }) : null;
		this.#markerHold ??= introHold;

		const padding = this.#framePadding();
		const markers = this.#putOfficesOnMap(padding);

		if (!this.#routeMode && markers.length > 0)
		{
			const coords = markers.map((marker) => marker.config.coords);

			this.#engine.fitBounds(coords, { maxZoom: FIT_BOUNDS_MAX_ZOOM, ...this.#frameOf(coords, padding) });
		}

		if (introHold !== null)
		{
			this.#revealMarkersOnceSettled(introHold);
		}

		this.#onOfficesRendered?.();
	}

	#revealMarkersOnceSettled(hold: MarkerHold): void
	{
		const reveal = (): void => {
			this.#cancelIntroWait = null;

			if (this.#waitBeforeIntro === null)
			{
				hold.reveal();

				return;
			}

			this.#waitBeforeIntro().then(hold.reveal).catch(hold.reveal);
		};

		if (this.#engine.onceSettled)
		{
			this.#cancelIntroWait = this.#engine.onceSettled(reveal);
		}
		else
		{
			reveal();
		}
	}

	#putOfficesOnMap(padding: MapFrameInsets, options: MarkerPaintOptions = {}): OfficeMarker[]
	{
		const markers = this.#createOfficeMarkers([...this.#visibleOfficeIds], options);

		if (!this.#routeMode)
		{
			this.#engine.enableClustering({ animated: false, clusterIconFactory: createOfficeClusterIcon });
		}

		this.#engine.addMarkers(markers);
		this.#applyMarkerAccessibility([...this.#visibleOfficeIds]);

		if (!this.#routeMode)
		{
			this.#engine.enableClustering({ animated: true, clusterIconFactory: createOfficeClusterIcon });
		}

		this.#applyClusterAccessibility();
		this.#observeMarkerDom();
		this.#clusterShowcase.observe(this.#container);

		this.#engine.updateSettings({ fitBoundsPadding: padding });

		return markers;
	}

	#resolveVisibleOfficeIds(): Set<number>
	{
		if (this.#requestedOfficeIds === null)
		{
			return new Set(this.#offices.keys());
		}

		return new Set(this.#requestedOfficeIds.filter((id) => this.#offices.has(id)));
	}

	#visibleOffices(): Office[]
	{
		return [...this.#visibleOfficeIds].map((id) => this.#offices.get(id) as Office);
	}

	#frameCluster(markerIds: unknown): void
	{
		const coords = (Array.isArray(markerIds) ? markerIds : [])
			.map((markerId) => getOfficeIdFromMarker(markerId))
			.filter((officeId): officeId is number => officeId !== null && this.#visibleOfficeIds.has(officeId))
			.map((officeId) => coordsOf(this.#offices.get(officeId) as Office))
		;

		if (coords.length === 0)
		{
			return;
		}

		this.#engine.fitBounds(coords, { maxZoom: FIT_BOUNDS_MAX_ZOOM, ...this.#frameOf(coords, this.#framePadding()) });
	}

	#frameOf(coords: unknown[], padding: MapFrameInsets): { padding: MapFrameInsets, offset?: [number, number] }
	{
		return coords.length === 1 ? { padding, offset: frameCenterOffset(padding) } : { padding };
	}

	#framePadding(): MapFrameInsets
	{
		return measureMapFrame(this.#container, OFFICE_MARKER_EXTENTS);
	}

	#createOfficeMarkers(officeIds: number[], { appear = false }: MarkerPaintOptions = {}): OfficeMarker[]
	{
		const markers: OfficeMarker[] = [];

		officeIds.forEach((officeId) => {
			const office = this.#offices.get(officeId);

			if (!office)
			{
				return;
			}

			const iconData = this.#createOfficeIconData(office);
			const markerIcon = MarkerIconFactory.createIconByType(MarkerType.OFFICE, iconData);

			if (!markerIcon)
			{
				return;
			}

			this.#paintedTremble.set(office.id, iconData.tremble);

			markers.push({
				id: getOfficeMarkerId(office.id),
				config: {
					coords: coordsOf(office),
					markerIcon: { ...markerIcon, iconKey: buildIconKey(MarkerType.OFFICE, iconData) },
					markerType: MarkerType.OFFICE,
					officeId: office.id,
					...('avatarUrl' in iconData ? { avatarUrl: iconData.avatarUrl } : {}),
					name: iconData.name,
					live: iconData.live,
					...(appear ? { appear } : {}),
				},
			});
		});

		return markers;
	}

	#createOfficeIconData(office: Office): OfficeIconData
	{
		const isListAvailable = office.isEmployeeListAvailable === true;
		const avatarUrl = this.#firstPhotoUrl(office);

		return {
			officeId: office.id,
			title: office.title,
			name: office.title,
			...(avatarUrl === null ? {} : { avatarUrl }),
			live: isListAvailable && this.#hasPresentEmployee(office.employees),
			assignedCount: office.assignedCount,
			isEmployeeListAvailable: isListAvailable,
			active: office.id === this.#selectedOfficeId || office.id === this.#focusedOfficeId,
			tremble: this.#trembleOrderOf(office.id),
			...(isListAvailable
				? { employees: this.#createPlateFaces(office.employees) }
				: { assignedLabel: this.#createAssignedLabel(office.assignedCount) }
			),
		};
	}

	#isTrembling(): boolean
	{
		return this.#visibleOfficeIds.size > 0 && this.#visibleOfficeIds.size <= CLUSTER_MAX_SHOWCASE_MEMBERS;
	}

	#trembleOrderOf(officeId: number): number | null
	{
		if (!this.#isTrembling())
		{
			return null;
		}

		return [...this.#offices.keys()]
			.filter((id) => this.#visibleOfficeIds.has(id))
			.indexOf(officeId)
		;
	}

	#applyTrembleSlot(): void
	{
		if (this.#isTrembling())
		{
			Dom.style(this.#container, TREMBLE_SLOT_PROPERTY, `${CI_TREMBLE_CYCLE_S / this.#visibleOfficeIds.size}s`);
		}
		else
		{
			Dom.style(this.#container, TREMBLE_SLOT_PROPERTY, null);
		}
	}

	#syncTrembleQueue(): void
	{
		this.#applyTrembleSlot();

		const shifted = [...this.#visibleOfficeIds].filter((officeId) => (
			this.#paintedTremble.has(officeId)
			&& this.#paintedTremble.get(officeId) !== this.#trembleOrderOf(officeId)
		));

		this.#repaintMarkers(shifted);
	}

	#firstPhotoUrl(office: Office): string | null
	{
		const [photo] = Array.isArray(office.photos) ? office.photos : [];

		return photo?.previewUrl || photo?.url || null;
	}

	#hasPresentEmployee(employees: OfficeEmployee[]): boolean
	{
		return Array.isArray(employees) && employees.some((employee) => employee.presence === 'present');
	}

	#createPlateFaces(employees: OfficeEmployee[]): OfficeMarkerFace[]
	{
		return (Array.isArray(employees) ? employees : [])
			.slice(0, OFFICE_PLATE_MAX_FACES)
			.map((employee) => ({
				id: employee.id,
				name: employee.name,
				avatarUrl: employee.avatar,
			}))
		;
	}

	#createAssignedLabel(assignedCount: number): string
	{
		if (!Type.isNumber(assignedCount))
		{
			return '';
		}

		return Loc.getMessagePlural(
			'STAFFTRACK_OFFICES_MARKER_ASSIGNED',
			assignedCount,
			{ '#COUNT#': String(assignedCount) },
		) ?? '';
	}

	#applyPlateVisibility(zoom: unknown): void
	{
		if (!Type.isNumber(zoom))
		{
			return;
		}

		const hadPlate = !Dom.hasClass(this.#container, NO_PLATE_CLASS);
		const hasPlate = !this.#routeMode && zoom >= PLATE_MIN_ZOOM;

		if (hasPlate)
		{
			Dom.removeClass(this.#container, NO_PLATE_CLASS);
		}
		else
		{
			Dom.addClass(this.#container, NO_PLATE_CLASS);
		}

		if (hadPlate !== hasPlate)
		{
			this.#onPlateVisibilityChange?.();
		}
	}

	#showListLoadError(): void
	{
		if (this.#listErrorShown)
		{
			return;
		}

		this.#listErrorShown = true;

		NotificationCenter.notify({
			id: LIST_ERROR_BALLOON_ID,
			content: Loc.getMessage('STAFFTRACK_OFFICES_LIST_LOAD_ERROR') ?? '',
			testId: LIST_ERROR_BALLOON_ID,
			useAirDesign: true,
		});
	}
}
