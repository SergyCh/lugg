/* eslint-disable */
this.BX = this.BX || {};
(function (exports, main_core, main_core_events, ui_iconSet_api_core, ui_iconSet_main, ui_iconSet_solid, location_core) {
	'use strict';

	const ICON_SIZE = 20;
	const ZOOM_EPSILON = 0.001;
	class MapZoomControls {
		#engine;
		#container;
		#testIdPrefix;
		#overlayAttribute;
		#fit;
		#root = null;
		#zoomInButton = null;
		#zoomOutButton = null;
		#handlers;
		constructor(options) {
			this.#engine = options.engine;
			this.#container = options.container;
			this.#testIdPrefix = options.testIdPrefix;
			this.#overlayAttribute = options.overlayAttribute ?? null;
			this.#fit = options.fit ?? null;
			this.#handlers = {
				[location_core.CheckInMapEventType.MAP_LOADED]: this.#handleMapLoaded,
				[location_core.CheckInMapEventType.ZOOM_CHANGED]: this.#handleZoomChanged
			};
			Object.entries(this.#handlers).forEach(([event, handler]) => main_core_events.EventEmitter.subscribe(this.#engine, event, handler));
		}
		destroy() {
			Object.entries(this.#handlers).forEach(([event, handler]) => main_core_events.EventEmitter.unsubscribe(this.#engine, event, handler));
			if (this.#root !== null) {
				main_core.Dom.remove(this.#root);
			}
			this.#root = null;
			this.#zoomInButton = null;
			this.#zoomOutButton = null;
		}
		#handleMapLoaded = () => {
			this.#mount();
			this.#applyZoom(this.#engine.getZoom());
		};
		#handleZoomChanged = event => {
			const {
				zoom
			} = event.getData() ?? {};
			this.#applyZoom(main_core.Type.isNumber(zoom) ? zoom : this.#engine.getZoom());
		};
		#mount() {
			if (this.#root !== null) {
				return;
			}
			this.#zoomInButton = this.#createButton(ui_iconSet_api_core.Solid.PLUS, `${this.#testIdPrefix}-zoom-in`, main_core.Loc.getMessage('STAFFTRACK_MAP_ZOOM_CONTROLS_ZOOM_IN') ?? '', () => this.#engine.zoomIn());
			this.#zoomOutButton = this.#createButton(ui_iconSet_api_core.Solid.MINUS, `${this.#testIdPrefix}-zoom-out`, main_core.Loc.getMessage('STAFFTRACK_MAP_ZOOM_CONTROLS_ZOOM_OUT') ?? '', () => this.#engine.zoomOut());
			this.#root = main_core.Tag.render`
			<div class="stafftrack-map-zoom-controls" data-testid="${this.#testIdPrefix}-zoom">
				${this.#zoomInButton}
				${this.#zoomOutButton}
			</div>
		`;
			if (this.#overlayAttribute !== null) {
				main_core.Dom.attr(this.#root, this.#overlayAttribute, true);
			}
			if (this.#fit !== null) {
				const fitButton = this.#createButton(ui_iconSet_api_core.Main.TARGET, this.#fit.testId, this.#fit.label, this.#fit.onClick);
				fitButton.disabled = false;
				main_core.Dom.addClass(fitButton, '--fit');
				main_core.Dom.append(fitButton, this.#root);
			}
			main_core.Dom.append(this.#root, this.#container);
		}
		#createButton(icon, testId, label, onClick) {
			const button = main_core.Tag.render`
			<button
				type="button"
				class="stafftrack-map-zoom-controls__button"
				data-testid="${testId}"
				aria-label="${label}"
				title="${label}"
				disabled
			>
				${new ui_iconSet_api_core.Icon({
			icon,
			size: ICON_SIZE
		}).render()}
			</button>
		`;
			main_core.Event.bind(button, 'click', onClick);
			return button;
		}
		#applyZoom(zoom) {
			const range = this.#engine.getZoomRange();
			if (this.#zoomInButton === null || this.#zoomOutButton === null) {
				return;
			}
			if (!main_core.Type.isNumber(zoom) || range === null) {
				this.#setDisabled(this.#zoomInButton, true, this.#zoomOutButton);
				this.#setDisabled(this.#zoomOutButton, true, this.#zoomInButton);
				return;
			}
			this.#setDisabled(this.#zoomInButton, zoom >= range.max - ZOOM_EPSILON, this.#zoomOutButton);
			this.#setDisabled(this.#zoomOutButton, zoom <= range.min + ZOOM_EPSILON, this.#zoomInButton);
		}
		#setDisabled(button, disabled, neighbour) {
			const losesFocus = disabled && !button.disabled && document.activeElement === button;
			if (losesFocus && !neighbour.disabled) {
				neighbour.focus();
			}
			main_core.Dom.attr(button, 'disabled', disabled ? true : null);
		}
	}

	exports.MapZoomControls = MapZoomControls;

})(this.BX.Stafftrack = this.BX.Stafftrack || {}, BX, BX.Event, BX.UI.IconSet, window, window, BX.Location.Core);
//# sourceMappingURL=map-zoom-controls.bundle.js.map
