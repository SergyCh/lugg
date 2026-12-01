import { Dom, Loc, Runtime, Tag, Text, Type } from 'main.core';
import { EventEmitter, type BaseEvent } from 'main.core.events';
import { type MessageEvent } from 'main.sidepanel';
import { FocusNavigator } from 'ui.a11y';
import { Center as NotificationCenter } from 'ui.notification';

import { OSM } from 'location.osm';
import { Factory } from 'location.source';
import { MapZoomControls } from 'stafftrack.map-zoom-controls';

import { officeApi, type Office, type OfficeReadOutcome, type SearchEmployee } from '../lib/api/office-api';
import { OFFICES_MAP_ENGINE_CODE, OfficesMapEngine } from '../lib/map-engine/map-engine';
import {
	MAP_OVERLAY_ATTRIBUTE,
	measureMapFrame,
	type MapFrameInsets,
	type MapFrameMeasure,
} from '../lib/map-frame';
import { MAP_PALETTE_CONTEXT_CLASS, readMapPalette, toEngineColors, type MapPalette } from '../lib/map-palette';
import { OfficeFormOpener, type OfficeFormMapView, type OfficeFormOpenOptions } from '../lib/office-form-opener';
import { OfficeMarkerLayer, type OfficeUpdateOptions } from '../lib/office-marker-layer';
import { OfficePush } from '../lib/office-push';
import { resolveListItem, type SearchView } from '../lib/search/search-resolver';

import {
	OfficeDeleteDialog,
	preloadDeleteWindow,
	type OfficeDeleteOutcome,
} from './office-delete/office-delete-dialog';
import { OfficeDetailPopup, type OfficeDetailRefreshOptions } from './office-detail/office-detail-popup';
import { OfficeSearch } from './search/office-search';
import { SearchEmptyState } from './search/search-empty-state';
import { SearchResultsMenu } from './search/search-results-menu';

import './offices.css';

const MAP_CONTAINER_CLASS = 'stafftrack-offices-map';
const MAP_CONTAINER_FALLBACK_ID_PREFIX = 'stafftrack-offices-map-container-';
const CREATE_OFFICE_CLICK_EVENT = 'BX.Stafftrack.Offices:onCreateOfficeClick';
const SLIDER_MESSAGE_EVENT = 'SidePanel.Slider:onMessage';
const OFFICE_SAVED_MESSAGE = 'stafftrack:office-form:saved';
const OFFICE_GONE_MESSAGE = 'stafftrack:office-form:gone';
const OFFICE_DENIED_MESSAGE = 'stafftrack:office-form:denied';
const SEARCH_ERROR_BALLOON_ID = 'stafftrack-offices-search-employees-error';
const OFFICE_GONE_BALLOON_ID = 'stafftrack-offices-office-gone';
const EDIT_LOAD_ERROR_BALLOON_ID = 'stafftrack-offices-edit-load-error';
const EDIT_ACCESS_DENIED_BALLOON_ID = 'stafftrack-offices-edit-access-denied';
const DELETE_LOAD_ERROR_BALLOON_ID = 'stafftrack-offices-delete-load-error';
const DELETE_ACCESS_DENIED_BALLOON_ID = 'stafftrack-offices-delete-access-denied';
const OFFICE_DELETED_BALLOON_ID = 'stafftrack-offices-office-deleted';
const ROUTE_MODE_EXTENSION = 'stafftrack.route-mode';
const ROUTE_ERROR_BALLOON_ID = 'stafftrack-offices-route-error';
const ROUTE_EMPTY_STATE = 'empty';

type RouteModeSurface = {
	open: (employeeId: number) => Promise<void>,
	fit: () => boolean,
	destroy: () => void,
};

type RouteModeExports = {
	RouteMode: new (options: {
		layer: unknown,
		offices: unknown,
		container: HTMLElement,
		palette: MapPalette | null,
		onStateChange: (state: string) => void,
	}) => RouteModeSurface,
	RouteLayer: new (options: { engine: OfficesMapEngine, measureFrame: MapFrameMeasure }) => unknown,
};

type MapParams = {
	sourceCode: string,
	sourceParams: Record<string, unknown>,
	languageId: string,
	sourceLanguageId: string,
	mapCenter: {
		latitude: number,
		longitude: number,
	},
	focusOfficeId?: number | null,
	focusRouteUserId?: number | null,
	searchContainerId?: string,
	officeForm?: {
		isPhotoUploadAvailable: boolean,
	},
};

type PinnedEmployee = {
	officeId: number,
	employee: SearchEmployee,
};

type OfficeChangeRequest = {
	isStaffChanged: boolean,
};

const isPositiveId = (id: number): boolean => Number.isInteger(id) && id > 0;

export class Offices
{
	#container: HTMLElement;
	#params: MapParams;
	#markerLayer: OfficeMarkerLayer | null = null;
	#officePush: OfficePush | null = null;
	#detailPopup: OfficeDetailPopup | null = null;
	#zoomControls: MapZoomControls | null = null;
	#engine: OfficesMapEngine | null = null;
	#search: OfficeSearch | null = null;
	#resultsMenu: SearchResultsMenu | null = null;
	#emptyState: SearchEmptyState | null = null;
	#isEmptyStateShown: boolean = false;
	#isSearchApplied: boolean = false;
	#pinned: PinnedEmployee | null = null;
	#listOfficeIds: number[] = [];
	#cancelPendingSelection: (() => void) | null = null;
	#pendingFocusOfficeId: number | null = null;
	#pendingSearchOfficeId: number | null = null;
	#linkedOfficeId: number | null = null;
	#routeMode: RouteModeSurface | null = null;
	#routeModeLoading: Promise<void> | null = null;
	#routeOfficeId: number | null = null;
	#isRouteEmpty: boolean = false;
	#areOfficesRendered: boolean = false;
	#palette: MapPalette | null = null;
	#isEditedOfficeLoading: boolean = false;
	#isDeletedOfficeLoading: boolean = false;
	#deleteDialog: OfficeDeleteDialog | null = null;
	#officeChangeRequests: Map<number, OfficeChangeRequest> = new Map();
	// Office ids are never reused, so a read answered after the push of a deletion carries a stale office
	#officeIdsDeletedByPush: Set<number> = new Set();
	#officeIdsToldGone: Set<number> = new Set();

	constructor(container: HTMLElement, params: MapParams)
	{
		this.#container = container;
		this.#params = params;
		this.#mountMap();
		this.#officePush = new OfficePush({
			// A push does not tell whether the staff changed, so the plate takes the count of the office it reads
			onOfficeChanged: (officeId: number) => this.#handleOfficeChanged(officeId, { isStaffChanged: true }),
			onOfficeDeleted: this.#handleOfficeDeleted,
		});

		if (this.#isOfficeFormAvailable())
		{
			EventEmitter.subscribe(CREATE_OFFICE_CLICK_EVENT, this.#openCreateOfficeForm);
			EventEmitter.subscribe(SLIDER_MESSAGE_EVENT, this.#handleSliderMessage);
		}
	}

	#mountMap(): void
	{
		const params = this.#params;
		if (!Type.isStringFilled(params?.sourceCode)
			|| !Type.isStringFilled(params.languageId)
			|| !Type.isStringFilled(params.sourceLanguageId))
		{
			return;
		}

		const source = Factory.create(
			params.sourceCode,
			params.languageId,
			params.sourceLanguageId,
			{ ...params.sourceParams, mapEngine: OFFICES_MAP_ENGINE_CODE },
		);

		if (!(source instanceof OSM))
		{
			return;
		}

		Dom.addClass(this.#container, MAP_CONTAINER_CLASS);

		const engine = source.checkinMap as unknown as OfficesMapEngine;

		this.#engine = engine;

		this.#detailPopup = new OfficeDetailPopup({
			subscribeToCameraMove: (handler: () => void) => engine.subscribeToCameraMove(handler),
			getMapContainer: () => engine.getMapContainer(),
			onClose: () => this.#markerLayer?.selectOffice(null),
			onPlaced: (officeId, placement, stage) => this.#markerLayer?.revealOffice(officeId, placement, stage),
			isEditAvailable: this.#isOfficeFormAvailable(),
			onEdit: this.#editOffice,
			onDelete: this.#deleteOffice,
			onOfficeGone: (officeId: number) => {
				this.#dropOffice(officeId);
				this.#tellOfficeGone(officeId);
			},
		});

		this.#markerLayer = new OfficeMarkerLayer({
			engine,
			container: this.#container,
			onSelectionChange: this.#showOfficeDetail,
			onOfficesRendered: this.#handleOfficesRendered,
			onPlateVisibilityChange: () => this.#detailPopup?.refitToMarker(),
		});

		const focusOfficeId = Number(params.focusOfficeId);
		const focusRouteUserId = Number(params.focusRouteUserId);

		if (isPositiveId(focusRouteUserId))
		{
			this.#routeOfficeId = isPositiveId(focusOfficeId) ? focusOfficeId : null;
			this.focusEmployeeRoute(focusRouteUserId);
		}
		else
		{
			this.#linkedOfficeId = isPositiveId(focusOfficeId) ? focusOfficeId : null;
			this.focusOffice(focusOfficeId);
		}

		this.#zoomControls = new MapZoomControls({
			engine,
			container: this.#container,
			testIdPrefix: 'stafftrack-offices',
			overlayAttribute: MAP_OVERLAY_ATTRIBUTE,
			fit: {
				label: Loc.getMessage('STAFFTRACK_OFFICES_MAP_FIT') ?? '',
				testId: 'stafftrack-offices-map-fit',
				onClick: this.#fitMap,
			},
		});

		this.#palette = this.#readPalette();

		source.checkinMap.init({
			containerId: `#${this.#ensureContainerId()}`,
			mapCenter: [params.mapCenter.latitude, params.mapCenter.longitude],
			colorScheme: 'light',
			colors: toEngineColors(this.#palette),
		});

		this.#setMapAccessibleName();
		this.#mountSearch();
	}

	#mountSearch(): void
	{
		const { searchContainerId } = this.#params;
		const searchContainer = Type.isStringFilled(searchContainerId)
			? document.getElementById(searchContainerId)
			: null
		;

		if (searchContainer === null)
		{
			return;
		}

		this.#emptyState = new SearchEmptyState({ container: this.#container });
		this.#search = new OfficeSearch({
			container: searchContainer,
			getOffices: () => this.#markerLayer?.getOffices() ?? Promise.resolve(null),
			searchEmployees: (query: string) => officeApi.searchEmployees(query),
			onView: this.#applySearchView,
		});
		this.#resultsMenu = new SearchResultsMenu({
			bindElement: this.#search.getInputElement(),
			onSelect: (item) => this.#applySearchView(resolveListItem(item, this.#listOfficeIds)),
		});
	}

	focusOffice(officeId: number): void
	{
		if (!isPositiveId(officeId))
		{
			return;
		}

		this.#pendingFocusOfficeId = officeId;
		this.#focusPendingOffice();
	}

	focusEmployeeRoute(userId: number): void
	{
		if (!isPositiveId(userId) || this.#engine === null || this.#markerLayer === null)
		{
			return;
		}

		this.#routeModeLoading = (this.#routeModeLoading ?? Promise.resolve())
			.then(() => this.#openRoute(userId))
		;
	}

	async #openRoute(userId: number): Promise<void>
	{
		const engine = this.#engine;
		const markerLayer = this.#markerLayer;

		if (engine === null || markerLayer === null)
		{
			return;
		}

		const extension = await Runtime.loadExtension(ROUTE_MODE_EXTENSION).catch(() => null);
		const { RouteMode, RouteLayer } = (extension ?? {}) as unknown as RouteModeExports;

		if (!Type.isFunction(RouteMode) || !Type.isFunction(RouteLayer))
		{
			this.#showRouteLoadError();

			return;
		}

		if (this.#engine === null)
		{
			return;
		}

		this.#routeMode ??= new RouteMode({
			layer: new RouteLayer({ engine, measureFrame: this.#measureFrame }),
			offices: markerLayer,
			container: this.#container,
			palette: this.#palette,
			onStateChange: this.#handleRouteStateChange,
		});

		await this.#routeMode.open(userId);
	}

	#showRouteLoadError(): void
	{
		this.#notify(ROUTE_ERROR_BALLOON_ID, 'STAFFTRACK_OFFICES_ROUTE_LOAD_ERROR');
	}

	destroy(): void
	{
		EventEmitter.unsubscribe(CREATE_OFFICE_CLICK_EVENT, this.#openCreateOfficeForm);
		EventEmitter.unsubscribe(SLIDER_MESSAGE_EVENT, this.#handleSliderMessage);
		this.#officePush?.destroy();
		this.#officePush = null;
		this.#deleteDialog?.close();
		this.#deleteDialog = null;
		this.#dropPendingSelection();
		this.#search?.destroy();
		this.#search = null;
		this.#resultsMenu?.destroy();
		this.#resultsMenu = null;
		this.#emptyState?.hide();
		this.#emptyState = null;
		this.#routeMode?.destroy();
		this.#routeMode = null;
		this.#routeModeLoading = null;
		this.#markerLayer?.destroy();
		this.#markerLayer = null;
		this.#detailPopup?.destroy();
		this.#detailPopup = null;
		this.#zoomControls?.destroy();
		this.#zoomControls = null;
		this.#engine = null;
	}

	#focusPendingOffice(): number | null
	{
		const officeId = this.#pendingFocusOfficeId;

		if (officeId === null || this.#markerLayer?.focusOffice(officeId) !== true)
		{
			return null;
		}

		this.#pendingFocusOfficeId = null;

		return officeId;
	}

	#measureFrame = (extents: Partial<MapFrameInsets> = {}): MapFrameInsets => measureMapFrame(this.#container, extents);

	#fitMap = (): void => {
		if (this.#routeMode?.fit() === true)
		{
			return;
		}

		this.#markerLayer?.fitAllOffices({ evenUnderRoute: true });
	};

	#handleOfficesRendered = (): void => {
		this.#areOfficesRendered = true;
		const isLinkedOfficeAwaited = this.#linkedOfficeId !== null
			&& this.#pendingFocusOfficeId === this.#linkedOfficeId
		;
		const focusedOfficeId = this.#focusPendingOffice();
		this.#pendingFocusOfficeId = null;

		const pendingSearchOfficeId = this.#pendingSearchOfficeId;
		this.#pendingSearchOfficeId = null;

		if (pendingSearchOfficeId !== null)
		{
			this.#selectOfficeWhenSettled(pendingSearchOfficeId);
		}

		if (isLinkedOfficeAwaited)
		{
			this.#openLinkedOffice(focusedOfficeId);
		}
		this.#frameEmptyRoute();
	};

	#openLinkedOffice(focusedOfficeId: number | null): void
	{
		const linkedOfficeId = this.#linkedOfficeId;

		if (linkedOfficeId === null || focusedOfficeId !== linkedOfficeId)
		{
			this.#linkedOfficeId = null;

			return;
		}

		this.#selectOfficeWhenSettled(linkedOfficeId);
	}

	#handleRouteStateChange = (state: string): void => {
		this.#isRouteEmpty = state === ROUTE_EMPTY_STATE;
		this.#frameEmptyRoute();
	};

	#frameEmptyRoute(): void
	{
		if (!this.#isRouteEmpty || !this.#areOfficesRendered)
		{
			return;
		}

		if (this.#routeOfficeId !== null && this.#markerLayer?.focusOffice(this.#routeOfficeId) === true)
		{
			return;
		}

		this.#markerLayer?.fitAllOffices({ evenUnderRoute: true });
	}

	#showOfficeDetail = (officeId: number | null, markerElement: HTMLElement | null): void => {
		if (officeId !== null && this.#linkedOfficeId !== null)
		{
			// Another office chosen while the map flies to the linked one takes the place of its card
			if (officeId !== this.#linkedOfficeId)
			{
				this.#dropPendingSelection();
			}

			this.#linkedOfficeId = null;
		}

		if (officeId === null || markerElement === null)
		{
			this.#detailPopup?.close();

			return;
		}

		const pinnedEmployee = this.#pinned?.officeId === officeId ? this.#pinned.employee : null;

		this.#detailPopup?.open(officeId, markerElement, { pinnedEmployee });
	};

	#isOfficeFormAvailable(): boolean
	{
		return Type.isPlainObject(this.#params?.officeForm);
	}

	#getOfficeFormOptions(): OfficeFormOpenOptions
	{
		const { sourceCode, sourceParams, languageId, sourceLanguageId, officeForm } = this.#params;

		return {
			source: { sourceCode, sourceParams, languageId, sourceLanguageId },
			mapView: this.#getMapView(),
			isPhotoUploadAvailable: officeForm?.isPhotoUploadAvailable === true,
		};
	}

	#openCreateOfficeForm = (): void => {
		OfficeFormOpener.openCreate(this.#getOfficeFormOptions());
	};

	#editOffice = async (officeId: number): Promise<void> => {
		if (this.#isEditedOfficeLoading)
		{
			return;
		}

		this.#isEditedOfficeLoading = true;

		const outcome = await this.#readOffice(officeId);

		this.#isEditedOfficeLoading = false;

		if (this.#markerLayer === null)
		{
			return;
		}

		if (outcome.kind === 'notFound')
		{
			this.#dropOffice(officeId);
			this.#tellOfficeGone(officeId);

			return;
		}

		if (outcome.kind === 'failed')
		{
			this.#notify(EDIT_LOAD_ERROR_BALLOON_ID, 'STAFFTRACK_OFFICES_EDIT_LOAD_ERROR');

			return;
		}

		// The fresh card goes on the page first, so a right taken away takes the button with it
		this.#applyOffice(outcome.office);

		if (outcome.office.canEdit !== true)
		{
			this.#notify(EDIT_ACCESS_DENIED_BALLOON_ID, 'STAFFTRACK_OFFICES_EDIT_ACCESS_DENIED');

			return;
		}

		OfficeFormOpener.openEdit({
			...this.#getOfficeFormOptions(),
			office: outcome.office,
			onClose: this.#restoreFocusAfterEdit,
		});
	};

	#restoreFocusAfterEdit = (): void => {
		if (this.#engine === null || this.#detailPopup?.focusEditButton() === true)
		{
			return;
		}

		this.#focusOutsideCard();
	};

	#focusOutsideCard(): void
	{
		const searchField = this.#search?.getInputElement() ?? null;
		if (searchField !== null && FocusNavigator.focusFirst(searchField) !== null)
		{
			return;
		}

		FocusNavigator.focusContainer(this.#container);
	}

	#deleteOffice = async (officeId: number): Promise<void> => {
		if (this.#isDeletedOfficeLoading || this.#deleteDialog !== null)
		{
			return;
		}

		this.#isDeletedOfficeLoading = true;
		preloadDeleteWindow();

		const outcome = await this.#readOffice(officeId);

		this.#isDeletedOfficeLoading = false;

		if (this.#markerLayer === null)
		{
			return;
		}

		if (outcome.kind === 'notFound')
		{
			this.#dropOffice(officeId);
			this.#tellOfficeGone(officeId);

			return;
		}

		if (outcome.kind === 'failed')
		{
			this.#notify(DELETE_LOAD_ERROR_BALLOON_ID, 'STAFFTRACK_OFFICES_DELETE_LOAD_ERROR');

			return;
		}

		const { office } = outcome;

		// The fresh card goes on the page first, so a right taken away takes the button with it
		this.#applyOffice(office);

		if (office.canDelete !== true)
		{
			this.#notify(DELETE_ACCESS_DENIED_BALLOON_ID, 'STAFFTRACK_OFFICES_DELETE_ACCESS_DENIED');

			return;
		}

		const deleteDialog = new OfficeDeleteDialog({
			office,
			onOutcome: (deletion: OfficeDeleteOutcome) => this.#handleDeleteOutcome(deletion, office),
			onClose: () => {
				this.#releaseDeleteDialog(deleteDialog);
				this.#restoreFocusAfterDelete();
			},
		});

		this.#deleteDialog = deleteDialog;
		this.#detailPopup?.setAutoHide(false);

		if (!await deleteDialog.show() && this.#deleteDialog === deleteDialog)
		{
			this.#releaseDeleteDialog(deleteDialog);
			this.#notify(DELETE_LOAD_ERROR_BALLOON_ID, 'STAFFTRACK_OFFICES_DELETE_LOAD_ERROR');
		}
	};

	#releaseDeleteDialog(deleteDialog: OfficeDeleteDialog): void
	{
		if (this.#deleteDialog !== deleteDialog)
		{
			return;
		}

		this.#deleteDialog = null;
		this.#detailPopup?.setAutoHide(true);
	}

	#handleDeleteOutcome(outcome: OfficeDeleteOutcome, office: Office): void
	{
		switch (outcome.kind)
		{
			case 'deleted':
				this.#dropOffice(outcome.officeId);
				this.#notifyDeleted(office, outcome);
				if (outcome.target !== null)
				{
					// The staff of the target has grown, and its own push may come later than the answer
					void this.#handleOfficeChanged(outcome.target.id, { isStaffChanged: true });
				}
				break;
			case 'gone':
				this.#dropOffice(outcome.officeId);
				this.#notify(OFFICE_GONE_BALLOON_ID, 'STAFFTRACK_OFFICES_OFFICE_GONE');
				break;
			case 'denied':
				this.#notify(DELETE_ACCESS_DENIED_BALLOON_ID, 'STAFFTRACK_OFFICES_DELETE_ACCESS_DENIED');
				void this.#rereadDeniedOffice(outcome.officeId);
				break;
			case 'targetGone':
				this.#dropOffice(outcome.targetOfficeId);
				break;
			default:
				break;
		}
	}

	#notifyDeleted(office: Office, outcome: Extract<OfficeDeleteOutcome, { kind: 'deleted' }>): void
	{
		const { target, movedCount } = outcome;
		const title = Text.encode(office.title);
		const content = target !== null && movedCount !== null && movedCount > 0
			? Loc.getMessagePlural('STAFFTRACK_OFFICES_DELETE_DONE_MOVED', movedCount, {
				'#TITLE#': title,
				'#TARGET#': Text.encode(target.title),
				'#COUNT#': String(movedCount),
			})
			: Loc.getMessage('STAFFTRACK_OFFICES_DELETE_DONE', { '#TITLE#': title })
		;

		NotificationCenter.notify({
			id: OFFICE_DELETED_BALLOON_ID,
			content: content ?? '',
			testId: OFFICE_DELETED_BALLOON_ID,
			useAirDesign: true,
		});
	}

	#restoreFocusAfterDelete(): void
	{
		if (this.#engine === null || this.#detailPopup?.focusDeleteButton() === true)
		{
			return;
		}

		this.#focusOutsideCard();
	}

	#applyOffice(office: Office, { isStaffChanged = false }: OfficeUpdateOptions = {}): void
	{
		const markerLayer = this.#markerLayer;
		if (markerLayer === null)
		{
			return;
		}

		officeApi.rememberOffice(office);

		const { isMoved } = markerLayer.updateOffice(office, { isStaffChanged });

		// The route keeps the camera; the focus repaints the marker, so the card binds to it afterwards
		if (isMoved && !markerLayer.isRouteMode())
		{
			this.focusOffice(office.id);
		}

		this.#refreshOfficeDetail(office, markerLayer, { dropPinnedEmployee: isStaffChanged });
	}

	#refreshOfficeDetail(
		office: Office,
		markerLayer: OfficeMarkerLayer,
		options: OfficeDetailRefreshOptions = {},
	): void
	{
		const focusedElement = document.activeElement;

		this.#detailPopup?.refresh(office, markerLayer.getMarkerElement(office.id), options);

		// A card redrawn without the right to edit takes the focused edit button with it
		if (focusedElement?.isConnected === false && FocusNavigator.isFocusLost())
		{
			this.#restoreFocusAfterEdit();
		}
	}

	#dropOffice(officeId: number): void
	{
		this.#dropMarker(officeId);

		if (this.#detailPopup?.getOfficeId() === officeId)
		{
			this.#detailPopup.close();
		}
	}

	#dropMarker(officeId: number): void
	{
		officeApi.forgetOffice(officeId);
		this.#markerLayer?.removeOffice(officeId);
	}

	async #rereadDeniedOffice(officeId: number): Promise<void>
	{
		if (this.#detailPopup?.getOfficeId() !== officeId)
		{
			return;
		}

		const outcome = await this.#readOffice(officeId);

		if (outcome.kind === 'notFound')
		{
			this.#dropOffice(officeId);
		}
		else if (outcome.kind === 'loaded')
		{
			this.#applyOffice(outcome.office);
		}
	}

	async #readOffice(officeId: number): Promise<OfficeReadOutcome>
	{
		const outcome = await officeApi.getOffice(officeId);

		return outcome.kind === 'loaded' && this.#officeIdsDeletedByPush.has(officeId)
			? { kind: 'notFound' }
			: outcome
		;
	}

	#handleSliderMessage = (event: BaseEvent): void => {
		const [message]: [MessageEvent] = event.getData();
		const data = message?.getData();
		const officeId = Number(data?.officeId);

		switch (message?.getEventId())
		{
			case OFFICE_SAVED_MESSAGE:
				this.#handleOfficeSaved(data?.office as Office | undefined, data?.mode, data?.isStaffChanged === true);
				break;
			case OFFICE_GONE_MESSAGE:
				if (isPositiveId(officeId))
				{
					this.#dropOffice(officeId);
				}
				break;
			case OFFICE_DENIED_MESSAGE:
				if (isPositiveId(officeId))
				{
					void this.#rereadDeniedOffice(officeId);
				}
				break;
			default:
				break;
		}
	};

	#handleOfficeChanged = async (
		officeId: number,
		{ isStaffChanged = false }: OfficeUpdateOptions = {},
	): Promise<void> => {
		// A newer read replaces the pending one and inherits its staff change, or the plate falls back to the old count
		const request: OfficeChangeRequest = {
			isStaffChanged: isStaffChanged || this.#officeChangeRequests.get(officeId)?.isStaffChanged === true,
		};
		this.#officeChangeRequests.set(officeId, request);
		const outcome = await officeApi.getOffice(officeId);

		if (this.#officeChangeRequests.get(officeId) !== request)
		{
			return;
		}

		this.#officeChangeRequests.delete(officeId);
		const markerLayer = this.#markerLayer;

		if (markerLayer === null)
		{
			return;
		}

		if (outcome.kind === 'loaded')
		{
			officeApi.rememberOffice(outcome.office);
			markerLayer.placeOffice(outcome.office, { isStaffChanged: request.isStaffChanged });

			if (this.#detailPopup?.getOfficeId() === officeId)
			{
				this.#refreshOfficeDetail(outcome.office, markerLayer);
			}
		}
		else if (outcome.kind === 'notFound')
		{
			this.#dropOffice(officeId);
		}
	};

	#handleOfficeDeleted = (officeId: number): void => {
		// A change still being read would put the office back on the map
		this.#officeChangeRequests.delete(officeId);
		this.#officeIdsDeletedByPush.add(officeId);

		const deleteDialog = this.#deleteDialog?.getOfficeId() === officeId ? this.#deleteDialog : null;

		// The answer to the own request tells about the deletion by itself
		if (deleteDialog?.isDeleting() === true)
		{
			this.#dropMarker(officeId);

			return;
		}

		const isOnScreen = deleteDialog !== null || this.#detailPopup?.getOfficeId() === officeId;

		if (deleteDialog !== null)
		{
			// A window still loading closes without telling it closed
			deleteDialog.close();
			this.#releaseDeleteDialog(deleteDialog);
		}

		this.#dropOffice(officeId);

		if (isOnScreen)
		{
			this.#tellOfficeGone(officeId);
		}
	};

	#tellOfficeGone(officeId: number): void
	{
		// The push of a deletion and the answer to a read in flight both find the office gone
		if (this.#officeIdsToldGone.has(officeId))
		{
			return;
		}

		this.#officeIdsToldGone.add(officeId);
		this.#notify(OFFICE_GONE_BALLOON_ID, 'STAFFTRACK_OFFICES_OFFICE_GONE');
	}

	#handleOfficeSaved(office: Office | undefined, mode: unknown, isStaffChanged: boolean): void
	{
		if (!office || !Number.isInteger(office.id))
		{
			return;
		}

		if (mode === 'edit')
		{
			// The new staff replaces the employee a search pinned to the card of this office
			if (isStaffChanged && this.#pinned?.officeId === office.id)
			{
				this.#pinned = null;
			}

			this.#applyOffice(office, { isStaffChanged });

			return;
		}

		officeApi.rememberOffice(office);
		// A narrowed search would hide the created office, so the map goes back to all offices
		this.#resetSearch();
		// Until the list is on the map, the office waits for it as any other focus does
		if (this.#markerLayer?.addOffice(office) !== true)
		{
			this.focusOffice(office.id);
		}
	}

	#getMapView(): OfficeFormMapView
	{
		const engine = this.#engine;
		const center = engine?.getCenter() ?? null;
		if (engine === null || center === null)
		{
			return { center: this.#params.mapCenter, zoom: null };
		}

		return { center, zoom: engine.getZoom() };
	}

	#resetSearch(): void
	{
		if (!this.#isSearchApplied)
		{
			return;
		}

		this.#search?.reset();
		this.#applySearchView({ kind: 'all' });
	}

	#applySearchView = (view: SearchView): void => {
		if (view.kind === 'unchanged')
		{
			this.#resultsMenu?.close();
			this.#notifySearchError();

			return;
		}

		if (view.kind === 'all' && !this.#isSearchApplied)
		{
			return;
		}

		this.#isSearchApplied = view.kind !== 'all';
		this.#dropPendingSelection();
		this.#pendingFocusOfficeId = null;

		if (view.kind !== 'all' && view.kind !== 'empty' && view.notifyError)
		{
			this.#notifySearchError();
		}

		this.#resultsMenu?.close();
		this.#hideEmptyState();
		this.#pinned = null;
		this.#markerLayer?.selectOffice(null);

		switch (view.kind)
		{
			case 'all':
				this.#markerLayer?.showOffices(null);
				break;
			case 'single':
				this.#pinned = view.pinned === null ? null : { officeId: view.officeId, employee: view.pinned };
				this.#markerLayer?.showOffices(view.visibleOfficeIds ?? [view.officeId]);

				if (view.visibleOfficeIds)
				{
					this.focusOffice(view.officeId);
				}

				this.#selectOfficeWhenSettled(view.officeId);
				break;
			case 'list':
				this.#listOfficeIds = view.officeIds;
				this.#markerLayer?.showOffices(view.officeIds);
				this.#resultsMenu?.show(view.items);
				break;
			case 'empty':
				this.#emptyState?.show(view.reason);
				this.#isEmptyStateShown = true;
				break;
			default:
				break;
		}
	};

	#selectOfficeWhenSettled(officeId: number): void
	{
		const select = (): void => {
			this.#cancelPendingSelection = null;
			this.#selectRenderedOffice(officeId);
		};

		if (this.#engine === null)
		{
			select();

			return;
		}

		this.#cancelPendingSelection = this.#engine.whenCameraSettled(select);
	}

	#selectRenderedOffice(officeId: number): void
	{
		if (this.#markerLayer?.getMarkerElement(officeId) === null)
		{
			this.#pendingSearchOfficeId = officeId;

			return;
		}

		this.#markerLayer?.selectOffice(officeId);
	}

	#dropPendingSelection(): void
	{
		this.#cancelPendingSelection?.();
		this.#cancelPendingSelection = null;
		this.#pendingSearchOfficeId = null;
		this.#linkedOfficeId = null;
	}

	#hideEmptyState(): void
	{
		if (!this.#isEmptyStateShown)
		{
			return;
		}

		this.#isEmptyStateShown = false;
		this.#emptyState?.hide();
	}

	#notifySearchError(): void
	{
		this.#notify(SEARCH_ERROR_BALLOON_ID, 'STAFFTRACK_OFFICES_SEARCH_EMPLOYEES_ERROR');
	}

	#notify(id: string, messageId: string): void
	{
		NotificationCenter.notify({
			id,
			content: Loc.getMessage(messageId) ?? '',
			testId: id,
			useAirDesign: true,
		});
	}

	#readPalette(): MapPalette
	{
		const probe = Tag.render`<div class="${MAP_PALETTE_CONTEXT_CLASS}" hidden></div>`;

		Dom.append(probe, this.#container);

		try
		{
			return readMapPalette(probe);
		}
		finally
		{
			Dom.remove(probe);
		}
	}

	#setMapAccessibleName(): void
	{
		const label = Loc.getMessage('STAFFTRACK_OFFICES_MAP_ARIA_LABEL');
		const canvas = this.#container.querySelector('canvas');

		if (canvas === null || !Type.isStringFilled(label))
		{
			return;
		}

		canvas.setAttribute('aria-label', label);
	}

	#ensureContainerId(): string
	{
		if (this.#container.id === '')
		{
			this.#container.id = `${MAP_CONTAINER_FALLBACK_ID_PREFIX}${Text.getRandom(8).toLowerCase()}`;
		}

		return this.#container.id;
	}
}
