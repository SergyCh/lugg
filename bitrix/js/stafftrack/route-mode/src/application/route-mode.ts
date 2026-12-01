import { Dom, Event, Loc, Runtime, Tag, Type } from 'main.core';
import { type BaseEvent } from 'main.core.events';
import { AirButtonStyle, Button, ButtonSize, type ButtonOptions } from 'ui.buttons';
import {
	ADDRESS_WAIT_MS,
	buildRouteAssets,
	buildRoutePoints,
	buildTimelineRows,
	buildTimelineSummary,
	LIGHT_MAP_PALETTE,
	patchAddresses,
	type AddressByCheckInId,
	type DayColors,
	type DayTrackPoint,
	type MapPalette,
	type RouteAssets,
	type RouteAssetsOptions,
	type RouteCoords,
	type RoutePoint,
	type RouteTrackPoint,
	type TimelineRow,
	type TimelineSummary,
} from 'stafftrack.route-view';

import { routeApi, type RouteDay } from '../lib/api/route-api';
import { ROUTE_MARKER_CLICK_EVENT, type RouteLayer } from '../lib/route-layer';
import { RoutePull } from '../lib/route-pull';

import './route-mode.css';

const TIMELINE_EXTENSION = 'stafftrack.route-timeline';
const ROUTE_MAP_CLASS = 'stafftrack-offices-map--route';
const CENTER_MAX_ZOOM = 16;
const PANEL_ERROR_TEST_ID = 'stafftrack-route-panel-error';
const PANEL_RETRY_TEST_ID = 'stafftrack-route-panel-retry';
const MAP_OVERLAY_ATTRIBUTE = 'data-map-overlay';
const PANEL_COLLAPSED_CLASS = '--collapsed';

export const RouteModeState = Object.freeze({
	LOADING: 'loading',
	READY: 'ready',
	EMPTY: 'empty',
	ERROR: 'error',
});

export type RouteModeStateValue = typeof RouteModeState[keyof typeof RouteModeState];

export type RouteSource = {
	get: (employeeId: number) => Promise<RouteDay>,
};

export type RouteOfficeSurface = {
	setRouteMode: (isOn: boolean) => void,
};

type TimelineDayOptions = {
	colors: DayColors,
	isDayClosed: boolean,
};

type TimelinePanel = {
	setDay: (
		rows: TimelineRow[],
		summary: TimelineSummary | null,
		employee: RouteDay['employee'] | null,
		options: TimelineDayOptions,
	) => void,
	setState: (state: string) => void,
	selectRow: (checkInId: number | null) => void,
	destroy: () => void,
};

type TimelinePanelOptions = {
	onRowSelect: (checkInId: number | null) => void,
	onRetry: () => void,
	onCollapsedChange: (isCollapsed: boolean) => void,
};

type TimelinePanelFactory = new (container: HTMLElement, options: TimelinePanelOptions) => TimelinePanel;

type DayView = {
	assets: RouteAssets,
	rows: TimelineRow[],
	summary: TimelineSummary,
};

type LoadOptions = {
	silent?: boolean,
};

export type RouteModeOptions = {
	layer: RouteLayer,
	offices: RouteOfficeSurface,
	container?: HTMLElement | null,
	api?: RouteSource,
	palette?: MapPalette | null,
	onStateChange?: (state: RouteModeStateValue, day: RouteDay | null) => void,
};

const hasTime = (point: DayTrackPoint): boolean => Type.isNumber(point.time) && Number.isFinite(point.time);

const routeLine = (track: DayTrackPoint[]): RouteTrackPoint[] => track
	.filter((point) => hasTime(point))
	.map((point) => ({
		ts: point.time as number,
		coords: [point.lat, point.lon] as RouteCoords,
		gapBefore: point.gapBefore,
	}))
;

const isEmptyDay = (day: RouteDay): boolean => day.markers.length === 0 && day.track.length === 0;

type AddressWaitPredicate = (checkInId: number) => boolean;

const neverExpired: AddressWaitPredicate = () => false;

function collectAddressLessIds(points: Array<{ id?: number | null, address?: string }>, into: Set<number>): void
{
	points.forEach((point) => {
		const id = point?.id;

		if (Type.isNumber(id) && (id as number) > 0 && !Type.isStringFilled(point?.address))
		{
			into.add(id as number);
		}
	});
}

function addressLessCheckInIds(day: RouteDay): Set<number>
{
	const ids = new Set<number>();

	collectAddressLessIds(day.markers, ids);

	const track = day.track;

	if (track.length > 0)
	{
		collectAddressLessIds([track[0], track[track.length - 1]], ids);
	}

	return ids;
}

function dayPoints(day: RouteDay, isAddressWaitExpired: AddressWaitPredicate = neverExpired): RoutePoint[]
{
	return buildRoutePoints(
		day.markers,
		day.track,
		{
			isDayClosed: day.isDayClosed,
			isToday: true,
			isAddressWaitExpired,
			timing: day.timing,
		},
	);
}

const dayColorsOf = (palette: MapPalette): DayColors => ({
	from: palette.success,
	to: palette.primary,
	closed: palette.success,
});

const paintOf = (palette: MapPalette): Pick<RouteAssetsOptions, 'colors' | 'kant'> => ({
	colors: dayColorsOf(palette),
	kant: palette.kant,
});

const dayAssets = (day: RouteDay, points: RoutePoint[], palette: MapPalette): RouteAssets => buildRouteAssets(
	points,
	routeLine(day.track),
	{ isDayClosed: day.isDayClosed, employee: day.employee, ...paintOf(palette) },
);

export function buildDayAssets(day: RouteDay, palette: MapPalette = LIGHT_MAP_PALETTE): RouteAssets
{
	return dayAssets(day, dayPoints(day), palette);
}

type DayTimeline = Pick<DayView, 'rows' | 'summary'>;

function buildDayTimeline(day: RouteDay, isAddressWaitExpired: AddressWaitPredicate, points?: RoutePoint[]): DayTimeline
{
	return {
		rows: buildTimelineRows(points ?? dayPoints(day, isAddressWaitExpired), { ...day, isAddressWaitExpired }),
		summary: buildTimelineSummary(day),
	};
}

function buildDayView(day: RouteDay, isAddressWaitExpired: AddressWaitPredicate, palette: MapPalette): DayView
{
	const points = dayPoints(day, isAddressWaitExpired);

	return { assets: dayAssets(day, points, palette), ...buildDayTimeline(day, isAddressWaitExpired, points) };
}

export class RouteMode
{
	#layer: RouteLayer;
	#offices: RouteOfficeSurface;
	#container: HTMLElement | null;
	#api: RouteSource;
	#palette: MapPalette;
	#onStateChange: ((state: RouteModeStateValue, day: RouteDay | null) => void) | null;
	#employeeId: number = 0;
	#generation: number = 0;
	#state: RouteModeStateValue = RouteModeState.LOADING;
	#day: RouteDay | null = null;
	#view: DayView | null = null;
	#selectedCheckInId: number | null = null;
	#pull: RoutePull | null = null;
	#panel: TimelinePanel | null = null;
	#panelHost: HTMLElement | null = null;
	#panelLoading: Promise<void> | null = null;
	#addressWaitExpiredIds: Set<number> = new Set();
	#addressWaitDeadlines: Map<number, number> = new Map();
	#addressWaitTimer: ReturnType<typeof setTimeout> | null = null;

	constructor(options: RouteModeOptions)
	{
		this.#layer = options.layer;
		this.#offices = options.offices;
		this.#container = options.container ?? null;
		this.#api = options.api ?? routeApi;
		this.#palette = options.palette ?? { ...LIGHT_MAP_PALETTE };
		this.#onStateChange = options.onStateChange ?? null;

		this.#layer.subscribe(ROUTE_MARKER_CLICK_EVENT, this.#handleMarkerClick);
	}

	getState(): RouteModeStateValue
	{
		return this.#state;
	}

	getDay(): RouteDay | null
	{
		return this.#day;
	}

	getEmployeeId(): number
	{
		return this.#employeeId;
	}

	getPalette(): MapPalette
	{
		return this.#palette;
	}

	async open(employeeId: number): Promise<void>
	{
		this.#employeeId = employeeId;
		this.#day = null;
		this.#view = null;
		this.#selectedCheckInId = null;
		this.#offices.setRouteMode(true);
		this.#markRouteMap(true);
		this.#stopWatching();
		this.#stopAddressWait();
		this.#mountPanel();

		await this.#load();
	}

	fit(): boolean
	{
		return this.#layer.fit();
	}

	async reload(): Promise<void>
	{
		if (this.#employeeId <= 0)
		{
			return;
		}

		await this.#load();
	}

	destroy(): void
	{
		this.#generation += 1;
		this.#day = null;
		this.#view = null;
		this.#selectedCheckInId = null;
		this.#layer.unsubscribe(ROUTE_MARKER_CLICK_EVENT, this.#handleMarkerClick);
		this.#stopWatching();
		this.#stopAddressWait();
		this.#unmountPanel();
		this.#layer.destroy();
		this.#offices.setRouteMode(false);
		this.#markRouteMap(false);
	}

	#markRouteMap(isOn: boolean): void
	{
		if (this.#container === null)
		{
			return;
		}

		if (isOn)
		{
			Dom.addClass(this.#container, ROUTE_MAP_CLASS);
		}
		else
		{
			Dom.removeClass(this.#container, ROUTE_MAP_CLASS);
		}
	}

	async #load({ silent = false }: LoadOptions = {}): Promise<void>
	{
		this.#generation += 1;
		const generation = this.#generation;
		const isQuiet = silent && this.#view !== null;

		if (!isQuiet)
		{
			this.#setState(RouteModeState.LOADING);
		}

		try
		{
			const day = await this.#api.get(this.#employeeId);

			if (generation === this.#generation)
			{
				this.#showDay(day, isQuiet);
			}
		}
		catch
		{
			if (generation !== this.#generation || isQuiet)
			{
				return;
			}

			this.#day = null;
			this.#view = null;
			this.#layer.hide();
			this.#setState(RouteModeState.ERROR);
		}
	}

	#showDay(day: RouteDay, isQuiet: boolean = false): void
	{
		this.#day = day;
		this.#watchDay(day);

		if (isEmptyDay(day))
		{
			this.#view = null;
			this.#selectedCheckInId = null;
			this.#stopAddressWait();
			this.#layer.hide();
			this.#pushDay();
			this.#setState(RouteModeState.EMPTY);

			return;
		}

		this.#view = buildDayView(day, this.#isAddressWaitExpired, this.#palette);

		if (isQuiet)
		{
			this.#layer.update(this.#view.assets);
		}
		else
		{
			this.#layer.render(this.#view.assets, { appear: true });
		}

		this.#pushDay();
		this.#restoreSelection(!isQuiet);
		this.#setState(RouteModeState.READY);
		this.#syncAddressWait(day);
	}

	#watchDay(day: RouteDay): void
	{
		if (this.#pull !== null)
		{
			return;
		}

		this.#pull = new RoutePull({
			employeeId: this.#employeeId,
			pullTag: day.pullTag,
			onDayChanged: () => {
				void this.#load({ silent: true });
			},
			onAddresses: this.#applyAddresses,
		});
	}

	#stopWatching(): void
	{
		this.#pull?.destroy();
		this.#pull = null;
	}

	#isAddressWaitExpired = (checkInId: number): boolean => this.#addressWaitExpiredIds.has(checkInId);

	#syncAddressWait(day: RouteDay): void
	{
		const waiting = addressLessCheckInIds(day);
		const deadline = Date.now() + ADDRESS_WAIT_MS;

		this.#addressWaitExpiredIds.forEach((checkInId) => {
			if (!waiting.has(checkInId))
			{
				this.#addressWaitExpiredIds.delete(checkInId);
			}
		});

		this.#addressWaitDeadlines.forEach((_, checkInId) => {
			if (!waiting.has(checkInId))
			{
				this.#addressWaitDeadlines.delete(checkInId);
			}
		});

		waiting.forEach((checkInId) => {
			if (!this.#addressWaitExpiredIds.has(checkInId) && !this.#addressWaitDeadlines.has(checkInId))
			{
				this.#addressWaitDeadlines.set(checkInId, deadline);
			}
		});

		this.#scheduleAddressWait();
	}

	#scheduleAddressWait(): void
	{
		if (this.#addressWaitTimer !== null)
		{
			clearTimeout(this.#addressWaitTimer);
			this.#addressWaitTimer = null;
		}

		if (this.#addressWaitDeadlines.size === 0)
		{
			return;
		}

		const earliest = Math.min(...this.#addressWaitDeadlines.values());

		this.#addressWaitTimer = setTimeout(this.#handleAddressWaitOver, Math.max(0, earliest - Date.now()));
	}

	#stopAddressWait(): void
	{
		if (this.#addressWaitTimer !== null)
		{
			clearTimeout(this.#addressWaitTimer);
			this.#addressWaitTimer = null;
		}

		this.#addressWaitExpiredIds.clear();
		this.#addressWaitDeadlines.clear();
	}

	#handleAddressWaitOver = (): void => {
		this.#addressWaitTimer = null;

		const now = Date.now();

		this.#addressWaitDeadlines.forEach((deadline, checkInId) => {
			if (deadline <= now)
			{
				this.#addressWaitDeadlines.delete(checkInId);
				this.#addressWaitExpiredIds.add(checkInId);
			}
		});

		this.#scheduleAddressWait();
		this.#rebuildTimeline();
	};

	#rebuildTimeline(): void
	{
		const day = this.#day;
		const view = this.#view;

		if (day === null || view === null)
		{
			return;
		}

		this.#view = { ...view, ...buildDayTimeline(day, this.#isAddressWaitExpired) };
		this.#pushDay();
	}

	#applyAddresses = (addresses: AddressByCheckInId): void => {
		const day = this.#day;

		if (day === null)
		{
			return;
		}

		const patched = patchAddresses(day.markers, day.track, addresses);

		if (patched === null)
		{
			return;
		}

		this.#day = { ...day, markers: patched.markers, track: patched.track };

		this.#syncAddressWait(this.#day);
		this.#rebuildTimeline();
	};

	#setState(state: RouteModeStateValue): void
	{
		this.#state = state;
		this.#panel?.setState(state);
		this.#onStateChange?.(state, this.#day);
	}

	#mountPanel(): void
	{
		if (this.#panelLoading !== null || this.#container === null)
		{
			return;
		}

		this.#panelHost = Tag.render`<div class="stafftrack-offices-route-panel" data-testid="stafftrack-offices-route-panel"></div>`;
		Dom.attr(this.#panelHost, MAP_OVERLAY_ATTRIBUTE, true);
		Dom.append(this.#panelHost, this.#container);

		this.#panelLoading = this.#loadPanel();
	}

	async #loadPanel(): Promise<void>
	{
		const extension = await Runtime.loadExtension(TIMELINE_EXTENSION).catch(() => null);
		const { RouteTimeline } = (extension ?? {}) as unknown as { RouteTimeline: TimelinePanelFactory };
		const host = this.#panelHost;

		if (host === null)
		{
			return;
		}

		if (!Type.isFunction(RouteTimeline))
		{
			this.#panelLoading = null;
			this.#showPanelError();

			return;
		}

		this.#panel = new RouteTimeline(host, {
			onRowSelect: this.#handleRowSelect,
			onRetry: this.#handleRetry,
			onCollapsedChange: this.#handlePanelCollapsedChange,
		});

		this.#panel.setState(this.#state);
		this.#pushDay();
		this.#panel.selectRow(this.#selectedCheckInId);
	}

	#showPanelError(): void
	{
		const host = this.#panelHost;

		if (host === null)
		{
			return;
		}

		const retryOptions: Partial<ButtonOptions> = {
			useAirDesign: true,
			text: Loc.getMessage('STAFFTRACK_ROUTE_MODE_PANEL_RETRY') ?? '',
			style: AirButtonStyle.OUTLINE,
			size: ButtonSize.SMALL,
			dataset: { testid: PANEL_RETRY_TEST_ID },
		};
		const retry = new Button(retryOptions as ButtonOptions);

		Event.bind(retry.getContainer(), 'click', this.#handlePanelRetry);
		Dom.clean(host);
		Dom.append(
			Tag.render`
				<div class="stafftrack-route-mode-panel-error" data-testid="${PANEL_ERROR_TEST_ID}">
					<div class="stafftrack-route-mode-panel-error__text">
						${Loc.getMessage('STAFFTRACK_ROUTE_MODE_PANEL_LOAD_ERROR') ?? ''}
					</div>
					${retry.render()}
				</div>
			`,
			host,
		);
	}

	#handlePanelRetry = (): void => {
		if (this.#panelLoading !== null || this.#panelHost === null)
		{
			return;
		}

		Dom.clean(this.#panelHost);
		this.#panelLoading = this.#loadPanel();
	};

	#unmountPanel(): void
	{
		this.#panel?.destroy();
		this.#panel = null;
		this.#panelLoading = null;

		if (this.#panelHost !== null)
		{
			Dom.remove(this.#panelHost);
			this.#panelHost = null;
		}
	}

	#pushDay(): void
	{
		const view = this.#view;

		this.#panel?.setDay(view?.rows ?? [], view?.summary ?? null, this.#day?.employee ?? null, {
			colors: dayColorsOf(this.#palette),
			isDayClosed: this.#day?.isDayClosed === true,
		});
	}

	#restoreSelection(scrollPanel: boolean): void
	{
		const checkInId = this.#selectedCheckInId;

		this.#layer.setActive(this.#markerIdOf(checkInId));

		if (scrollPanel)
		{
			this.#panel?.selectRow(checkInId);
		}
	}

	#markerIdOf(checkInId: number | null): string | null
	{
		if (checkInId === null)
		{
			return null;
		}

		return this.#view?.assets.markerIdByCheckInId.get(checkInId) ?? null;
	}

	#handleRowSelect = (checkInId: number | null): void => {
		this.#selectedCheckInId = checkInId;
		this.#layer.setActive(this.#markerIdOf(checkInId));

		if (checkInId !== null)
		{
			this.#layer.centerOn(checkInId, { maxZoom: CENTER_MAX_ZOOM });
		}
	};

	#handleMarkerClick = (event: BaseEvent): void => {
		const checkInId = event.getData()?.checkInId ?? null;

		this.#selectedCheckInId = checkInId;
		this.#layer.setActive(this.#markerIdOf(checkInId));
		this.#panel?.selectRow(checkInId);
	};

	#handlePanelCollapsedChange = (isCollapsed: boolean): void => {
		if (this.#panelHost === null)
		{
			return;
		}

		if (isCollapsed)
		{
			Dom.addClass(this.#panelHost, PANEL_COLLAPSED_CLASS);
		}
		else
		{
			Dom.removeClass(this.#panelHost, PANEL_COLLAPSED_CLASS);
		}
	};

	#handleRetry = (): void => {
		void this.reload();
	};
}
