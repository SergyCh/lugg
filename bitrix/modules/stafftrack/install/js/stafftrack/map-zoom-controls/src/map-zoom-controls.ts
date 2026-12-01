import { Dom, Event, Loc, Tag, Type } from 'main.core';
import { EventEmitter, type BaseEvent } from 'main.core.events';
import { Icon, Main, Solid } from 'ui.icon-set.api.core';
import 'ui.icon-set.main';
import 'ui.icon-set.solid';

import { CheckInMapEventType } from 'location.core';

import './map-zoom-controls.css';

const ICON_SIZE = 20;
const ZOOM_EPSILON = 0.001;

export type MapZoomRange = {
	min: number,
	max: number,
};

export type MapZoomSurface = {
	zoomIn: () => void,
	zoomOut: () => void,
	getZoom: () => number | null,
	getZoomRange: () => MapZoomRange | null,
};

export type MapZoomFitOptions = {
	label: string,
	testId: string,
	onClick: () => void,
};

export type MapZoomControlsOptions = {
	engine: MapZoomSurface,
	container: HTMLElement,
	testIdPrefix: string,
	overlayAttribute?: string,
	fit?: MapZoomFitOptions,
};

export class MapZoomControls
{
	#engine: MapZoomSurface;
	#container: HTMLElement;
	#testIdPrefix: string;
	#overlayAttribute: string | null;
	#fit: MapZoomFitOptions | null;
	#root: HTMLElement | null = null;
	#zoomInButton: HTMLButtonElement | null = null;
	#zoomOutButton: HTMLButtonElement | null = null;
	#handlers: Record<string, (event: BaseEvent) => void>;

	constructor(options: MapZoomControlsOptions)
	{
		this.#engine = options.engine;
		this.#container = options.container;
		this.#testIdPrefix = options.testIdPrefix;
		this.#overlayAttribute = options.overlayAttribute ?? null;
		this.#fit = options.fit ?? null;
		this.#handlers = {
			[CheckInMapEventType.MAP_LOADED]: this.#handleMapLoaded,
			[CheckInMapEventType.ZOOM_CHANGED]: this.#handleZoomChanged,
		};

		Object.entries(this.#handlers).forEach(
			([event, handler]) => EventEmitter.subscribe(this.#engine, event, handler),
		);
	}

	destroy(): void
	{
		Object.entries(this.#handlers).forEach(
			([event, handler]) => EventEmitter.unsubscribe(this.#engine, event, handler),
		);

		if (this.#root !== null)
		{
			Dom.remove(this.#root);
		}

		this.#root = null;
		this.#zoomInButton = null;
		this.#zoomOutButton = null;
	}

	#handleMapLoaded = (): void => {
		this.#mount();
		this.#applyZoom(this.#engine.getZoom());
	};

	#handleZoomChanged = (event: BaseEvent): void => {
		const { zoom } = (event.getData() ?? {}) as { zoom?: unknown };

		this.#applyZoom(Type.isNumber(zoom) ? zoom : this.#engine.getZoom());
	};

	#mount(): void
	{
		if (this.#root !== null)
		{
			return;
		}

		this.#zoomInButton = this.#createButton(
			Solid.PLUS,
			`${this.#testIdPrefix}-zoom-in`,
			Loc.getMessage('STAFFTRACK_MAP_ZOOM_CONTROLS_ZOOM_IN') ?? '',
			() => this.#engine.zoomIn(),
		);
		this.#zoomOutButton = this.#createButton(
			Solid.MINUS,
			`${this.#testIdPrefix}-zoom-out`,
			Loc.getMessage('STAFFTRACK_MAP_ZOOM_CONTROLS_ZOOM_OUT') ?? '',
			() => this.#engine.zoomOut(),
		);

		this.#root = Tag.render`
			<div class="stafftrack-map-zoom-controls" data-testid="${this.#testIdPrefix}-zoom">
				${this.#zoomInButton}
				${this.#zoomOutButton}
			</div>
		`;

		if (this.#overlayAttribute !== null)
		{
			Dom.attr(this.#root, this.#overlayAttribute, true);
		}

		if (this.#fit !== null)
		{
			const fitButton = this.#createButton(Main.TARGET, this.#fit.testId, this.#fit.label, this.#fit.onClick);
			fitButton.disabled = false;
			Dom.addClass(fitButton, '--fit');
			Dom.append(fitButton, this.#root);
		}

		Dom.append(this.#root, this.#container);
	}

	#createButton(icon: string, testId: string, label: string, onClick: () => void): HTMLButtonElement
	{
		const button: HTMLButtonElement = Tag.render`
			<button
				type="button"
				class="stafftrack-map-zoom-controls__button"
				data-testid="${testId}"
				aria-label="${label}"
				title="${label}"
				disabled
			>
				${new Icon({ icon, size: ICON_SIZE }).render()}
			</button>
		`;

		Event.bind(button, 'click', onClick);

		return button;
	}

	#applyZoom(zoom: number | null): void
	{
		const range = this.#engine.getZoomRange();

		if (this.#zoomInButton === null || this.#zoomOutButton === null)
		{
			return;
		}

		if (!Type.isNumber(zoom) || range === null)
		{
			this.#setDisabled(this.#zoomInButton, true, this.#zoomOutButton);
			this.#setDisabled(this.#zoomOutButton, true, this.#zoomInButton);

			return;
		}

		this.#setDisabled(this.#zoomInButton, zoom >= range.max - ZOOM_EPSILON, this.#zoomOutButton);
		this.#setDisabled(this.#zoomOutButton, zoom <= range.min + ZOOM_EPSILON, this.#zoomInButton);
	}

	#setDisabled(button: HTMLButtonElement, disabled: boolean, neighbour: HTMLButtonElement): void
	{
		const losesFocus = disabled && !button.disabled && document.activeElement === button;

		if (losesFocus && !neighbour.disabled)
		{
			neighbour.focus();
		}

		Dom.attr(button, 'disabled', disabled ? true : null);
	}
}
