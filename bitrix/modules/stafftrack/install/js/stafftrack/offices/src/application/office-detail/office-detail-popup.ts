import { Dom, Event, Loc, Page, Tag, Type } from 'main.core';
import { type BaseEvent, EventEmitter } from 'main.core.events';
import { Popup, type PositionEvent } from 'main.popup';
import { Line } from 'ui.system.skeleton';

import { officeApi, type Office, type SearchEmployee } from '../../lib/api/office-api';
import { REVEAL_GAP, REVEAL_TOP_INSET, type RevealRect } from '../../lib/office-reveal';

import {
	type CardBounds,
	type CardPosition,
	type CardSize,
	clampCardPosition,
	getCardClipInsets,
} from './card-position';
import { createOfficeAddress } from './office-address';
import { createOfficeDeleteButton } from './office-delete-button';
import { createOfficeEditButton } from './office-edit-button';
import { createOfficeEmployees } from './office-employees';
import { createOfficeHeader } from './office-header';
import { OfficeNoAccess } from './office-no-access';
import { OfficePhotos } from './office-photos';
import { OfficeRouteButton } from './office-route-button';

import './office-detail.css';

const POPUP_ID = 'stafftrack-office-detail';
const POPUP_WIDTH = 340;
const POPUP_CLASS = 'stafftrack-offices-detail-popup';
const CARD_TEST_ID = 'stafftrack-offices-detail';
const LOADING_TEST_ID = 'stafftrack-offices-detail-loading';
const ERROR_TEST_ID = 'stafftrack-offices-detail-error';
const ASSIGNED_COUNT_TEST_ID = 'stafftrack-offices-detail-assigned-count';
const CLOSE_TEST_ID = 'stafftrack-offices-detail-close';
const CLOSE_ICON_SELECTOR = '.popup-window-close-icon';
const CARD_CLASS = 'stafftrack-offices-detail';
const LAYER_CLASS = 'stafftrack-offices-detail-layer';
const SLIDER_OPEN_EVENT = 'SidePanel.Slider:onOpenStart';
const SLIDER_CLOSE_EVENTS = ['SidePanel.Slider:onCloseComplete', 'SidePanel.Slider:onDestroy'];
const POINTER_INPUT = 'pointer';
const TAP_INPUT = 'tap';
const ESCAPE_INPUT = 'escape';
const ESCAPE_KEY_CODE = 27;
const CARD_MIN_HEIGHT = 180;
const PLATE_SELECTOR = '.ci-office-plate';
const REHANG_CLASS = '--rehanging';
const REHANG_DURATION_MS = 200;
const SKELETON_LINES = [
	[POPUP_WIDTH, 132, 12],
	[180, 20, 4],
	[240, 14, 4],
];

type RootWindow = Window & {
	BX?: {
		Event?: {
			EventEmitter?: typeof EventEmitter,
		},
	},
};

function getSliderEventEmitter(): typeof EventEmitter
{
	return (Page.getRootWindow() as RootWindow).BX?.Event?.EventEmitter ?? EventEmitter;
}

function getSlider(event: BaseEvent): unknown
{
	const [sliderEvent] = event.getData() ?? [];

	return sliderEvent?.getSlider?.() ?? sliderEvent;
}

type FrameGeometry = {
	origin: CardPosition,
	bounds: CardBounds,
	size: CardSize,
	bind: CardBounds,
	markerOverhang: number,
};

type CardPlacement = {
	geometry: FrameGeometry,
	position: CardPosition,
	hanging: CardPosition,
};

type MarkerExtent = {
	height: number,
	overhang: number,
};

export type OfficeDetailPlacement = {
	popup: RevealRect,
	followsMarker: boolean,
};

export type OfficeDetailPlacementStage = 'open' | 'content';

export type OfficeDetailPopupOptions = {
	subscribeToCameraMove: (handler: () => void) => () => void,
	getMapContainer: () => HTMLElement | null,
	onClose: () => void,
	onPlaced?: (
		officeId: number,
		placement: OfficeDetailPlacement,
		stage: OfficeDetailPlacementStage,
	) => boolean | void,
	isEditAvailable?: boolean,
	onEdit?: (officeId: number) => void,
	onDelete?: (officeId: number) => void,
	onOfficeGone?: (officeId: number) => void,
};

export type OfficeDetailOpenOptions = {
	pinnedEmployee?: SearchEmployee | null,
};

export type OfficeDetailRefreshOptions = {
	dropPinnedEmployee?: boolean,
};

export class OfficeDetailPopup
{
	#options: OfficeDetailPopupOptions;
	#popup: Popup | null = null;
	#officeId: number | null = null;
	#pinnedEmployee: SearchEmployee | null = null;
	#bindElement: HTMLElement | null = null;
	#unsubscribeFromCameraMove: (() => void) | null = null;
	#photos: OfficePhotos | null = null;
	#staffPaging: AbortController | null = null;
	#editButton: HTMLElement | null = null;
	#deleteButton: HTMLElement | null = null;
	#requestId: number = 0;
	#frameGeometry: FrameGeometry | null = null;
	#markerOffset: CardPosition | null = null;
	#markerOffsetOverhang: number | null = null;
	#rehangTimerId: ReturnType<typeof setTimeout> | null = null;
	#isContentPlaced: boolean = false;
	#placement: CardPlacement | null = null;
	#layer: HTMLElement | null = null;
	#openSliders: Set<unknown> = new Set();
	#unsubscribeFromSliders: (() => void) | null = null;
	#heldInputs: Set<string> = new Set();
	#routeButton: OfficeRouteButton | null = null;
	#isRouteMenuShown: boolean = false;
	#isAutoHideHeld: boolean = false;

	constructor(options: OfficeDetailPopupOptions)
	{
		this.#options = options;
	}

	getOfficeId(): number | null
	{
		return this.#officeId;
	}

	open(officeId: number, bindElement: HTMLElement, options: OfficeDetailOpenOptions = {}): void
	{
		const pinnedEmployee = options.pinnedEmployee ?? null;

		if (this.#officeId === officeId && this.#pinnedEmployee?.id === pinnedEmployee?.id)
		{
			return;
		}

		this.#dropPopup();

		this.#officeId = officeId;
		this.#pinnedEmployee = pinnedEmployee;
		this.#bindElement = bindElement;
		this.#popup = new Popup({
			id: POPUP_ID,
			bindElement,
			targetContainer: this.#getLayer() ?? undefined,
			className: POPUP_CLASS,
			width: POPUP_WIDTH,
			padding: 0,
			contentPadding: 0,
			angle: true,
			closeIcon: true,
			closeByEsc: true,
			autoHide: true,
			cacheable: false,
			ariaLabel: Loc.getMessage('STAFFTRACK_OFFICES_DETAIL_ARIA_LABEL') ?? '',
			focusTrap: {
				restoreFocus: bindElement,
			},
			content: this.#renderLoading(),
			bindOptions: {
				forceTop: true,
				forceLeft: true,
				forceBindPosition: true,
			},
			events: {
				onPopupClose: this.#handlePopupClose,
				onBeforeAdjustPosition: this.#handleBeforeAdjustPosition,
			},
		});

		this.#popup.show();
		this.#markCloseIcon();
		this.#subscribeToSliders();
		this.#unsubscribeFromCameraMove = this.#options.subscribeToCameraMove(this.#handleCameraMove);

		this.#requestId += 1;

		this.#reportPlacement('open');

		void this.#loadOffice(officeId, this.#requestId);
	}

	refresh(
		office: Office,
		bindElement: HTMLElement | null,
		{ dropPinnedEmployee = false }: OfficeDetailRefreshOptions = {},
	): void
	{
		const popup = this.#popup;

		if (popup === null || this.#officeId !== office.id)
		{
			return;
		}

		const hadEditFocus = this.#editButton !== null && this.#editButton === document.activeElement;
		const hadDeleteFocus = this.#deleteButton !== null && this.#deleteButton === document.activeElement;

		// The details still on their way are older than the data given here
		this.#requestId += 1;

		if (dropPinnedEmployee)
		{
			this.#pinnedEmployee = null;
		}

		if (bindElement !== null)
		{
			this.#bindElement = bindElement;
			popup.setBindElement(bindElement);
			popup.getFocusTrap()?.setRestoreFocus(bindElement);
		}

		this.#showOffice(popup, office);

		if (hadEditFocus)
		{
			this.focusEditButton();
		}

		if (hadDeleteFocus)
		{
			this.focusDeleteButton();
		}
	}

	focusEditButton(): boolean
	{
		if (this.#editButton === null)
		{
			return false;
		}

		this.#editButton.focus();

		return true;
	}

	focusDeleteButton(): boolean
	{
		if (this.#deleteButton === null)
		{
			return false;
		}

		this.#deleteButton.focus();

		return true;
	}

	// A window opened above the card takes clicks that the card would read as clicks outside it
	setAutoHide(isEnabled: boolean): void
	{
		this.#isAutoHideHeld = !isEnabled;
		this.#syncClosingWithSliders();
	}

	close(): void
	{
		this.#popup?.close();
	}

	refitToMarker(): void
	{
		this.#handleCameraMove();
	}

	destroy(): void
	{
		this.#dropPopup();
		Dom.remove(this.#layer);
		this.#layer = null;
	}

	#getLayer(): HTMLElement | null
	{
		const container = this.#options.getMapContainer();

		if (container === null)
		{
			return null;
		}

		if (this.#layer?.parentElement !== container)
		{
			Dom.remove(this.#layer);
			this.#layer = Tag.render`<div class="${LAYER_CLASS}"></div>`;
			Dom.prepend(this.#layer, container);
		}

		return this.#layer;
	}

	#markCloseIcon(): void
	{
		const closeIcon = this.#popup?.getPopupContainer().querySelector(CLOSE_ICON_SELECTOR);

		if (closeIcon instanceof HTMLElement)
		{
			Dom.attr(closeIcon, 'data-testid', CLOSE_TEST_ID);
		}
	}

	#dropPopup(): void
	{
		const popup = this.#popup;

		this.#resetState();
		popup?.destroy();
	}

	#resetState(): void
	{
		this.#requestId += 1;
		this.#unsubscribeFromCameraMove?.();
		this.#unsubscribeFromCameraMove = null;
		this.#unsubscribeFromSliders?.();
		this.#unsubscribeFromSliders = null;
		this.#openSliders.clear();
		this.#heldInputs.clear();
		this.#photos?.destroy();
		this.#stopStaffPaging();
		this.#routeButton?.destroy();
		this.#routeButton = null;
		this.#isRouteMenuShown = false;
		this.#editButton = null;
		this.#deleteButton = null;
		this.#frameGeometry = null;
		this.#markerOffset = null;
		this.#markerOffsetOverhang = null;
		this.#stopRehang();
		this.#isContentPlaced = false;
		this.#placement = null;
		this.#officeId = null;
		this.#pinnedEmployee = null;
		this.#bindElement = null;
		this.#popup = null;
		this.#photos = null;
	}

	#subscribeToSliders(): void
	{
		const emitter = getSliderEventEmitter();

		emitter.subscribe(SLIDER_OPEN_EVENT, this.#handleSliderOpen);
		SLIDER_CLOSE_EVENTS.forEach((eventName) => emitter.subscribe(eventName, this.#handleSliderClose));
		this.#toggleInputListeners(true);

		this.#unsubscribeFromSliders = (): void => {
			emitter.unsubscribe(SLIDER_OPEN_EVENT, this.#handleSliderOpen);
			SLIDER_CLOSE_EVENTS.forEach((eventName) => emitter.unsubscribe(eventName, this.#handleSliderClose));
			this.#toggleInputListeners(false);
		};
	}

	#toggleInputListeners(isBound: boolean): void
	{
		const toggle = isBound ? Event.bind : Event.unbind;

		toggle(document, 'pointerdown', this.#handlePointerDown, true);
		toggle(document, 'pointerup', this.#handlePointerUp, true);
		toggle(document, 'pointermove', this.#handlePointerMove, true);
		toggle(document, 'pointercancel', this.#handlePointerRelease, true);
		toggle(document, 'click', this.#handlePointerRelease, true);
		toggle(document, 'keydown', this.#handleKeyDown, true);
		toggle(document, 'keyup', this.#handleKeyUp, true);
		toggle(window, 'blur', this.#handleWindowBlur);
	}

	#handlePointerDown = (event: PointerEvent): void => {
		if (event.isPrimary)
		{
			this.#dropInputs([POINTER_INPUT, TAP_INPUT]);
		}

		if (event.button === 0 && event.isPrimary)
		{
			this.#heldInputs.add(POINTER_INPUT);
		}
	};

	#handlePointerUp = (event: PointerEvent): void => {
		if (event.pointerType === 'mouse')
		{
			this.#releaseInput(POINTER_INPUT);
		}
		else if (this.#heldInputs.delete(POINTER_INPUT))
		{
			this.#heldInputs.add(TAP_INPUT);
		}
	};

	#handlePointerMove = (event: PointerEvent): void => {
		if (event.pointerType === 'mouse' && event.buttons === 0)
		{
			this.#releaseInput(POINTER_INPUT);
		}
	};

	#handlePointerRelease = (): void => {
		this.#releaseInput(POINTER_INPUT);
		this.#releaseInput(TAP_INPUT);
	};

	#handleKeyDown = (event: KeyboardEvent): void => {
		this.#dropInputs([TAP_INPUT]);

		if (isEscape(event))
		{
			this.#heldInputs.add(ESCAPE_INPUT);
		}
	};

	#handleKeyUp = (event: KeyboardEvent): void => {
		if (isEscape(event))
		{
			this.#releaseInput(ESCAPE_INPUT);
		}
	};

	#handleWindowBlur = (): void => {
		this.#releaseInput(POINTER_INPUT);
		this.#releaseInput(TAP_INPUT);
		this.#releaseInput(ESCAPE_INPUT);
	};

	#releaseInput(input: string): void
	{
		if (!this.#heldInputs.has(input))
		{
			return;
		}

		setTimeout(() => {
			if (this.#heldInputs.delete(input))
			{
				this.#syncClosingWithSliders();
			}
		}, 0);
	}

	#dropInputs(inputs: string[]): void
	{
		const dropped = inputs.filter((input) => this.#heldInputs.delete(input));

		if (dropped.length > 0)
		{
			this.#syncClosingWithSliders();
		}
	}

	#handleSliderOpen = (event: BaseEvent): void => {
		this.#heldInputs.clear();
		this.#openSliders.add(getSlider(event));
		this.#syncClosingWithSliders();
	};

	#handleSliderClose = (event: BaseEvent): void => {
		if (this.#openSliders.delete(getSlider(event)))
		{
			this.#syncClosingWithSliders();
		}
	};

	#syncClosingWithSliders(): void
	{
		const isClosable = this.#openSliders.size === 0
			&& this.#heldInputs.size === 0
			&& !this.#isRouteMenuShown
		;

		this.#popup?.setAutoHide(isClosable && !this.#isAutoHideHeld);
		this.#popup?.setClosingByEsc(isClosable);
	}

	#handleRouteMenuToggle = (isShown: boolean): void => {
		this.#isRouteMenuShown = isShown;
		this.#syncClosingWithSliders();
	};

	#handlePopupClose = (): void => {
		this.#resetState();
		this.#options.onClose();
	};

	#handleCameraMove = (): void => {
		if (this.#bindElement !== null && !this.#bindElement.isConnected)
		{
			this.close();

			return;
		}

		this.#frameGeometry = this.#readGeometry();

		try
		{
			this.#popup?.adjustPosition();
		}
		finally
		{
			this.#frameGeometry = null;
		}

		this.#routeButton?.adjustMenuPosition();
	};

	#handleBeforeAdjustPosition = (event: BaseEvent): void => {
		const popup = this.#popup;
		const isCameraFrame = this.#frameGeometry !== null;
		const geometry = this.#frameGeometry ?? this.#readGeometry();

		if (popup === null || geometry === null)
		{
			return;
		}

		const desired = event as PositionEvent;
		const position = this.#placeCard(geometry, isCameraFrame);

		this.#placement = { geometry, position, hanging: this.#hangAtMarker(geometry) };

		desired.left = position.left;
		desired.top = position.top;

		popup.setAngle({ offset: ((geometry.bind.left + geometry.bind.right) / 2) - position.left });
		this.#clipToMap(position, geometry);
	};

	#clipToMap(position: CardPosition, geometry: FrameGeometry): void
	{
		const { top, right, bottom, left } = getCardClipInsets(position, geometry.size, geometry.bounds);

		Dom.style(this.#popup?.getPopupContainer(), 'clipPath', `inset(${top}px ${right}px ${bottom}px ${left}px)`);
	}

	#placeCard(geometry: FrameGeometry, isCameraFrame: boolean): CardPosition
	{
		const { bind, bounds, size } = geometry;

		if (this.#markerOffset === null || (!isCameraFrame && isOverlapping(bind, bounds)))
		{
			const fitted = clampCardPosition(this.#hangAtMarker(geometry), size, bounds);

			this.#markerOffset = {
				left: fitted.left - bind.left,
				top: fitted.top - bind.top,
			};
			this.#markerOffsetOverhang = geometry.markerOverhang;

			return fitted;
		}

		this.#followMarkerOverhang(geometry.markerOverhang);

		return {
			left: bind.left + this.#markerOffset.left,
			top: bind.top + this.#markerOffset.top,
		};
	}

	#followMarkerOverhang(overhang: number): void
	{
		const previous = this.#markerOffsetOverhang;

		this.#markerOffsetOverhang = overhang;

		if (this.#markerOffset === null || previous === null || previous === overhang)
		{
			return;
		}

		this.#markerOffset = {
			left: this.#markerOffset.left,
			top: this.#markerOffset.top + overhang - previous,
		};
		this.#startRehang();
	}

	#startRehang(): void
	{
		const container = this.#popup?.getPopupContainer();

		if (!container)
		{
			return;
		}

		this.#stopRehang();
		Dom.addClass(container, REHANG_CLASS);
		this.#rehangTimerId = setTimeout(() => this.#stopRehang(), REHANG_DURATION_MS);
	}

	#stopRehang(): void
	{
		if (this.#rehangTimerId !== null)
		{
			clearTimeout(this.#rehangTimerId);
			this.#rehangTimerId = null;
		}

		Dom.removeClass(this.#popup?.getPopupContainer(), REHANG_CLASS);
	}

	#hangAtMarker({ bind, markerOverhang }: FrameGeometry): CardPosition
	{
		return {
			left: bind.left + Number(Popup.getOption('offsetLeft')) - Number(Popup.getOption('angleLeftOffset')),
			top: bind.bottom + markerOverhang + Number(Popup.getOption('offsetTop')) + getAngleHeight(),
		};
	}

	#reportPlacement(stage: OfficeDetailPlacementStage): void
	{
		const officeId = this.#officeId;
		const placement = this.#placement;
		const onPlaced = this.#options.onPlaced;

		if (officeId === null || placement === null || !onPlaced)
		{
			return;
		}

		const followsMarker = this.#followsMarker();
		const { geometry, hanging } = placement;
		const position = followsMarker ? hanging : placement.position;
		const fittedOffset = this.#markerOffset;

		if (followsMarker)
		{
			this.#markerOffset = { left: hanging.left - geometry.bind.left, top: hanging.top - geometry.bind.top };
			this.#markerOffsetOverhang = geometry.markerOverhang;
		}

		const popup = {
			left: geometry.origin.left + position.left,
			top: geometry.origin.top + position.top,
			width: geometry.size.width,
			height: geometry.size.height,
		};

		if (onPlaced(officeId, { popup, followsMarker }, stage) !== true && this.#officeId === officeId)
		{
			this.#markerOffset = fittedOffset;
		}
	}

	#followsMarker(): boolean
	{
		const container = this.#popup?.getPopupContainer();

		return !container || getComputedStyle(container).position !== 'fixed';
	}

	#getMarkerExtent(): MarkerExtent
	{
		const element = this.#bindElement;

		if (element === null)
		{
			return { height: 0, overhang: 0 };
		}

		const box = element.getBoundingClientRect();
		const plate = element.querySelector(PLATE_SELECTOR)?.getBoundingClientRect() ?? null;
		const bottom = plate !== null && plate.height > 0 ? Math.max(box.bottom, plate.bottom) : box.bottom;

		return { height: bottom - box.top, overhang: bottom - box.bottom };
	}

	#readGeometry(): FrameGeometry | null
	{
		const popup = this.#popup;
		const layer = this.#layer;
		const map = this.#options.getMapContainer();

		if (popup === null || layer === null || map === null || this.#bindElement === null)
		{
			return null;
		}

		const origin = layer.getBoundingClientRect();
		const bounds = toLayerBounds(map.getBoundingClientRect(), origin);
		const marker = this.#getMarkerExtent();

		this.#applyAvailableHeight(bounds, marker.height);

		const size = popup.getPopupContainer().getBoundingClientRect();

		return {
			origin: { left: origin.left, top: origin.top },
			bounds,
			size: { width: size.width, height: size.height },
			bind: toLayerBounds(this.#bindElement.getBoundingClientRect(), origin),
			markerOverhang: marker.overhang + Math.max(0, REVEAL_GAP - getAngleHeight()),
		};
	}

	#applyAvailableHeight(bounds: CardBounds, markerHeight: number): void
	{
		const card = this.#popup?.getPopupContainer().querySelector(`.${CARD_CLASS}`);

		if (!(card instanceof HTMLElement))
		{
			return;
		}

		const available = Math.max(
			CARD_MIN_HEIGHT,
			bounds.bottom - bounds.top - REVEAL_TOP_INSET - markerHeight - (REVEAL_GAP * 2),
		);

		Dom.style(card, 'maxHeight', `${available}px`);
	}

	async #loadOffice(officeId: number, requestId: number): Promise<void>
	{
		const office = await officeApi.getById(officeId);

		if (this.#requestId !== requestId || this.#popup === null)
		{
			return;
		}

		this.#showOffice(this.#popup, office);
	}

	#showOffice(popup: Popup, office: Office | null): void
	{
		this.#editButton = null;
		this.#deleteButton = null;
		this.#stopStaffPaging();
		popup.setContent(office === null ? this.#renderError() : this.#renderCard(office));
		this.#setAccessibleName(office);
		popup.adjustPosition();

		if (!this.#isContentPlaced)
		{
			this.#isContentPlaced = true;
			this.#reportPlacement('content');
		}

		this.#photos?.activate();
	}

	#setAccessibleName(office: Office | null): void
	{
		const container = this.#popup?.getPopupContainer();

		if (!container)
		{
			return;
		}

		const name = office === null
			? Loc.getMessage('STAFFTRACK_OFFICES_DETAIL_ARIA_LABEL')
			: office.title
		;

		Dom.attr(container, 'aria-label', Type.isStringFilled(name) ? name : null);
	}

	#renderLoading(): HTMLElement
	{
		return Tag.render`
			<div class="stafftrack-offices-detail__loading" data-testid="${LOADING_TEST_ID}" aria-busy="true">
				${SKELETON_LINES.map(([width, height, radius]) => Line(width, height, radius))}
			</div>
		`;
	}

	#renderError(): HTMLElement
	{
		return Tag.render`
			<div class="stafftrack-offices-detail__error" data-testid="${ERROR_TEST_ID}">
				${Loc.getMessage('STAFFTRACK_OFFICES_DETAIL_LOAD_ERROR') ?? ''}
			</div>
		`;
	}

	#renderCard(office: Office): HTMLElement
	{
		this.#photos?.destroy();
		this.#photos = new OfficePhotos(office.photos);
		this.#routeButton?.destroy();
		this.#isRouteMenuShown = false;
		this.#routeButton = new OfficeRouteButton({
			destination: office.address,
			onMenuToggle: this.#handleRouteMenuToggle,
			getMenuContainer: () => this.#layer,
		});
		this.#syncClosingWithSliders();

		return Tag.render`
			<div class="stafftrack-offices-detail-frame">
				${this.#renderActions(office)}
				<div class="stafftrack-offices-detail" data-testid="${CARD_TEST_ID}" data-office-id="${office.id}">
					${this.#photos.getContainer()}
					<div class="stafftrack-offices-detail__body">
						${createOfficeHeader(office)}
						${createOfficeAddress(office.address, this.#routeButton.render())}
						${this.#renderAssignedCount(office)}
						${this.#renderStaff(office)}
					</div>
				</div>
			</div>
		`;
	}

	// The actions stay above the photos while the card scrolls under them
	#renderActions(office: Office): HTMLElement | null
	{
		if (this.#options.isEditAvailable === true && office.canEdit === true)
		{
			this.#editButton = createOfficeEditButton(() => this.#options.onEdit?.(office.id));
		}

		if (office.canDelete === true)
		{
			this.#deleteButton = createOfficeDeleteButton(() => this.#options.onDelete?.(office.id));
		}

		if (this.#editButton === null && this.#deleteButton === null)
		{
			return null;
		}

		return Tag.render`
			<div class="stafftrack-offices-detail-frame__actions">${this.#editButton}${this.#deleteButton}</div>
		`;
	}

	#renderAssignedCount(office: Office): HTMLElement
	{
		const count = Type.isNumber(office.assignedCount) ? office.assignedCount : 0;
		const label = Loc.getMessage(
			'STAFFTRACK_OFFICES_DETAIL_ASSIGNED_COUNT',
			{ '#COUNT#': String(count) },
		) ?? '';

		return Tag.render`
			<div class="stafftrack-offices-detail__assigned-count" data-testid="${ASSIGNED_COUNT_TEST_ID}">
				${label}
			</div>
		`;
	}

	#renderStaff(office: Office): HTMLElement | null
	{
		if (office.isEmployeeListAvailable !== true)
		{
			return new OfficeNoAccess({
				status: office.accessRequestStatus ?? 'none',
				onRequest: () => this.#requestAccess(office.id, this.#requestId),
			}).getContainer();
		}

		if (this.#pinnedEmployee !== null)
		{
			return createOfficeEmployees([this.#pinnedEmployee]);
		}

		this.#staffPaging = new AbortController();

		return createOfficeEmployees(office.employees, {
			hasMore: office.assignedCount > office.employees.length,
			loadMore: (afterUserId) => officeApi.listEmployees(office.id, afterUserId),
			signal: this.#staffPaging.signal,
		});
	}

	#stopStaffPaging(): void
	{
		this.#staffPaging?.abort();
		this.#staffPaging = null;
	}

	// Resolves true whenever the block has nothing to report: the card is drawn anew, gone or no longer shown
	async #requestAccess(officeId: number, requestId: number): Promise<boolean>
	{
		const outcome = await officeApi.requestAccess(officeId);

		if (!this.#isCurrentRequest(requestId))
		{
			return true;
		}

		if (outcome.kind === 'sent')
		{
			this.#showRequestedOffice(outcome.office);

			return true;
		}

		if (outcome.kind === 'stale')
		{
			return this.#rereadRequestedOffice(officeId, requestId);
		}

		return this.#settleWithoutCard(officeId, outcome.kind);
	}

	async #rereadRequestedOffice(officeId: number, requestId: number): Promise<boolean>
	{
		const outcome = await officeApi.getOffice(officeId);

		if (!this.#isCurrentRequest(requestId))
		{
			return true;
		}

		if (outcome.kind === 'loaded')
		{
			this.#showRequestedOffice(outcome.office);

			return true;
		}

		return this.#settleWithoutCard(officeId, outcome.kind);
	}

	#settleWithoutCard(officeId: number, kind: 'notFound' | 'failed'): boolean
	{
		if (kind === 'failed')
		{
			return false;
		}

		this.#options.onOfficeGone?.(officeId);

		return true;
	}

	#isCurrentRequest(requestId: number): boolean
	{
		return this.#popup !== null && this.#requestId === requestId;
	}

	#showRequestedOffice(office: Office): void
	{
		const container = this.#popup?.getPopupContainer() ?? null;
		const hadFocus = container !== null && container.contains(document.activeElement);

		this.refresh(office, null);

		// The redrawn card no longer has the element the focus was on
		if (hadFocus && !container.contains(document.activeElement))
		{
			container.focus();
		}
	}
}

function toLayerBounds(rect: DOMRect, origin: DOMRect): CardBounds
{
	return {
		left: rect.left - origin.left,
		top: rect.top - origin.top,
		right: rect.right - origin.left,
		bottom: rect.bottom - origin.top,
	};
}

function getAngleHeight(): number
{
	const height = Popup.getOption('angleTopOffset');

	return Type.isNumber(height) ? height : 0;
}

function isEscape(event: KeyboardEvent): boolean
{
	return event.key === 'Escape' || event.keyCode === ESCAPE_KEY_CODE;
}

function isOverlapping(first: CardBounds, second: CardBounds): boolean
{
	return first.left < second.right
		&& first.right > second.left
		&& first.top < second.bottom
		&& first.bottom > second.top
	;
}
