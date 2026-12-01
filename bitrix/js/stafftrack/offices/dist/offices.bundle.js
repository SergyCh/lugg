/* eslint-disable */
this.BX = this.BX || {};
(function (exports, main_core, main_core_events, ui_a11y, ui_notification, location_osm, location_source, stafftrack_mapZoomControls, location_core, location_osm_checkInMaplibre, main_sidepanel, location_checkIn, main_polyfill_intersectionobserver, pull_client, main_popup, ui_buttons, ui_system_skeleton, ui_iconSet_api_core, ui_iconSet_solid, ui_iconSet_outline, ui_avatar, ui_system_menu, ui_system_input, ui_system_illustration) {
	'use strict';

	const LIST_ACTION = 'stafftrack.Office.list';
	const GET_ACTION = 'stafftrack.Office.get';
	const SEARCH_EMPLOYEES_ACTION = 'stafftrack.Office.searchEmployees';
	const LIST_EMPLOYEES_ACTION = 'stafftrack.Office.listEmployees';
	const DELETE_ACTION = 'stafftrack.Office.delete';
	const REQUEST_ACCESS_ACTION = 'stafftrack.Office.requestAccess';
	const OFFICE_NOT_FOUND_CODE = 'OFFICE_NOT_FOUND';
	const NETWORK_ERROR_CODE = 'NETWORK_ERROR';
	const ACCESS_REQUEST_OFFICE_NOT_FOUND_CODE = 'STAFFTRACK_OFFICE_NOT_FOUND';
	const ACCESS_REQUEST_STALE_CODES = ['STAFFTRACK_OFFICE_ACCESS_REQUEST_PENDING', 'STAFFTRACK_OFFICE_ACCESS_ALREADY_AVAILABLE'];
	const OFFICE_PRESENCES = new Set(['present', 'absent', 'unknown']);
	const DELETE_REFUSALS = new Map([['STAFFTRACK_OFFICE_NOT_FOUND', {
		kind: 'notFound'
	}], ['STAFFTRACK_OFFICE_TRANSFER_TARGET_NOT_FOUND', {
		kind: 'targetNotFound'
	}], ['STAFFTRACK_OFFICE_INVALID_TRANSFER_TARGET', {
		kind: 'invalidTarget'
	}], ['STAFFTRACK_OFFICE_ACCESS_DENIED', {
		kind: 'accessDenied'
	}]]);
	class OfficeApi {
		#listRequest = null;
		getList() {
			this.#listRequest ??= this.#requestList().then(offices => {
				if (offices === null) {
					this.#listRequest = null;
				}
				return offices;
			});
			return this.#listRequest;
		}
		rememberOffice(office) {
			this.#patchList(offices => {
				if (offices.some(item => item.id === office.id)) {
					return offices.map(item => item.id === office.id ? office : item);
				}
				return [...offices, office];
			});
		}
		forgetOffice(officeId) {
			this.#patchList(offices => offices.filter(item => item.id !== officeId));
		}
		async getOffice(officeId) {
			try {
				const response = await main_core.ajax.runAction(GET_ACTION, {
					data: {
						officeId
					}
				});
				const office = response?.data?.office;
				return this.#isOffice(office) ? {
					kind: 'loaded',
					office
				} : {
					kind: 'failed'
				};
			} catch (failure) {
				return this.#hasErrorCode(failure, [OFFICE_NOT_FOUND_CODE]) ? {
					kind: 'notFound'
				} : {
					kind: 'failed'
				};
			}
		}
		async requestAccess(officeId) {
			try {
				const response = await main_core.ajax.runAction(REQUEST_ACCESS_ACTION, {
					data: {
						officeId
					}
				});
				const office = response?.data?.office;
				if (!this.#isOffice(office)) {
					return {
						kind: 'failed'
					};
				}
				this.rememberOffice(office);
				return {
					kind: 'sent',
					office
				};
			} catch (failure) {
				if (this.#hasErrorCode(failure, ACCESS_REQUEST_STALE_CODES)) {
					return {
						kind: 'stale'
					};
				}
				return this.#hasErrorCode(failure, [ACCESS_REQUEST_OFFICE_NOT_FOUND_CODE]) ? {
					kind: 'notFound'
				} : {
					kind: 'failed'
				};
			}
		}
		async getById(officeId) {
			const outcome = await this.getOffice(officeId);
			return outcome.kind === 'loaded' ? outcome.office : null;
		}
		async searchEmployees(query) {
			try {
				const response = await main_core.ajax.runAction(SEARCH_EMPLOYEES_ACTION, {
					data: {
						query
					}
				});
				const employees = response?.data?.employees;
				if (!Array.isArray(employees)) {
					return null;
				}
				return {
					employees: employees.filter(match => Number.isFinite(match?.employee?.id)).map(match => this.#normalizeSearchMatch(match)),
					hasDismissed: response.data.hasDismissed === true
				};
			} catch {
				return null;
			}
		}
		async listEmployees(officeId, afterUserId) {
			try {
				const response = await main_core.ajax.runAction(LIST_EMPLOYEES_ACTION, {
					data: {
						officeId,
						afterUserId
					}
				});
				const employees = response?.data?.employees;
				if (!Array.isArray(employees)) {
					return null;
				}
				const nextAfterUserId = Number(response.data.nextAfterUserId);
				return {
					employees: employees.filter(employee => this.#isOfficeId(employee?.id)),
					nextAfterUserId: Number.isInteger(nextAfterUserId) ? nextAfterUserId : afterUserId,
					hasMore: response.data.hasMore === true
				};
			} catch {
				return null;
			}
		}
		async deleteOffice(officeId, targetOfficeId = 0) {
			const data = targetOfficeId > 0 ? {
				id: officeId,
				targetOfficeId
			} : {
				id: officeId
			};
			try {
				const response = await main_core.ajax.runAction(DELETE_ACTION, {
					data
				});
				return this.#readDeletion(response?.data);
			} catch (failure) {
				return this.#readDeleteRefusal(failure);
			}
		}
		async #requestList() {
			try {
				const response = await main_core.ajax.runAction(LIST_ACTION, {
					data: {}
				});
				const offices = response?.data?.offices;
				return Array.isArray(offices) ? offices.filter(office => this.#isOffice(office)) : null;
			} catch {
				return null;
			}
		}
		#patchList(patch) {
			this.#listRequest = this.#listRequest?.then(offices => offices === null ? null : patch(offices)) ?? null;
		}
		#hasErrorCode(failure, codes) {
			const errors = failure?.errors;
			return main_core.Type.isArray(errors) && errors.some(error => codes.includes(error?.code));
		}
		#readDeletion(answer) {
			const movedCount = answer?.movedCount;
			const targetOfficeId = answer?.targetOfficeId;
			if (!Number.isInteger(movedCount) || !(targetOfficeId === null || this.#isOfficeId(targetOfficeId))) {
				return {
					kind: 'unknown'
				};
			}
			return {
				kind: 'deleted',
				movedCount: movedCount,
				targetOfficeId: targetOfficeId
			};
		}
		#isOfficeId(value) {
			return Number.isInteger(value) && value > 0;
		}
		#readDeleteRefusal(failure) {
			const errors = failure?.errors;
			if (!main_core.Type.isArrayFilled(errors) || errors.some(error => error?.code === NETWORK_ERROR_CODE)) {
				return {
					kind: 'unknown'
				};
			}
			const refusal = errors.map(error => DELETE_REFUSALS.get(error?.code ?? '')).find(Boolean);
			return refusal ?? {
				kind: 'refused'
			};
		}
		#normalizeSearchMatch(match) {
			const {
				employee,
				office
			} = match;
			return {
				employee: {
					...employee,
					presence: OFFICE_PRESENCES.has(employee.presence) ? employee.presence : null
				},
				office: office ?? null
			};
		}
		#isOffice(office) {
			return Boolean(office) && Number.isFinite(office.id);
		}
	}
	const officeApi = new OfficeApi();

	const OSM_LICENCE_URL = 'https://www.openstreetmap.org/copyright';
	const OSM_ORIGIN = 'https://www.openstreetmap.org';
	const CREDIT_SELECTOR = '.maplibregl-ctrl-attrib-inner';
	const LINK_CLASS = 'stafftrack-offices-map-licence';
	class MapLicenceLink {
		static attach(mapContainer) {
			const credit = mapContainer.querySelector(CREDIT_SELECTOR);
			if (!(credit instanceof HTMLElement) || main_core.Dom.hasClass(credit, LINK_CLASS)) {
				return;
			}
			main_core.Dom.addClass(credit, LINK_CLASS);
			main_core.Dom.attr(credit, {
				role: 'link',
				tabindex: '0'
			});
			main_core.Event.bind(credit, 'click', MapLicenceLink.#open);
			main_core.Event.bind(credit, 'keydown', event => {
				if (event.key === 'Enter' && !event.repeat) {
					MapLicenceLink.#open();
				}
			});
		}
		static #open() {
			main_core.Page.redirect(OSM_LICENCE_URL, {
				newTab: true,
				allowedOrigins: [OSM_ORIGIN]
			});
		}
	}

	const OFFICES_MAP_ENGINE_CODE = 'stafftrack-offices';
	const CAMERA_MOVE_END_EVENT = 'moveend';
	const CAMERA_MOVE_EVENTS = ['move'];
	const CAMERA_SETTLED_EVENTS = ['zoomend', 'rotateend', 'pitchend'];
	const MAP_IDLE_EVENT = 'idle';
	const USER_MOVE_EVENTS = ['movestart'];
	class OfficesMapEngine extends location_osm_checkInMaplibre.CheckInMapServiceMapLibre {
		#pendingCameraSubscriptions = new Set();
		#pendingSettleAttachments = new Set();
		#isStyleReady = false;
		#headingLayersAddedHandlers = new Set();
		sendEvent(type, data = {}) {
			if (type === location_core.CheckInMapEventType.MAP_LOADED) {
				this.#isStyleReady = true;
				this.#attachPendingCameraSubscriptions();
				this.#attachPendingSettleHandlers();
				this.#attachLicenceLink();
			}
			main_core_events.EventEmitter.emit(this, type, data);
		}
		destroy() {
			this.#isStyleReady = false;
			super.destroy();
		}
		addLayers(layers) {
			super.addLayers(layers);
			if (!Array.isArray(layers) || !this.#hasHeadingLayer(layers)) {
				return;
			}
			queueMicrotask(() => {
				this.#headingLayersAddedHandlers.forEach(handler => handler());
			});
		}
		subscribeToHeadingLayersAdded(handler) {
			this.#headingLayersAddedHandlers.add(handler);
			return () => {
				this.#headingLayersAddedHandlers.delete(handler);
			};
		}
		isStyleReady() {
			return this.#isStyleReady;
		}
		getMapContainer() {
			return this.mapInstance?.getContainer() ?? null;
		}
		getCenter() {
			const center = this.mapInstance?.getCenter();
			if (!center) {
				return null;
			}
			return {
				latitude: center.lat,
				longitude: center.lng
			};
		}
		getZoom() {
			return this.mapInstance?.getZoom() ?? null;
		}
		getZoomRange() {
			if (!this.mapInstance) {
				return null;
			}
			return {
				min: this.mapInstance.getMinZoom(),
				max: this.mapInstance.getMaxZoom()
			};
		}
		resize() {
			this.mapInstance?.resize();
		}
		whenCameraSettled(handler) {
			const map = this.mapInstance;
			if (!map?.isMoving()) {
				handler();
				return () => {};
			}
			map.once(CAMERA_MOVE_END_EVENT, handler);
			return () => map.off(CAMERA_MOVE_END_EVENT, handler);
		}
		onceSettled(handler) {
			let isWithdrawn = false;
			let detach = () => {};
			const attach = () => {
				if (!isWithdrawn) {
					detach = this.#waitForIdle(handler);
				}
			};
			if (this.mapInstance === null) {
				this.#pendingSettleAttachments.add(attach);
			} else {
				attach();
			}
			return () => {
				isWithdrawn = true;
				this.#pendingSettleAttachments.delete(attach);
				detach();
			};
		}
		panBy(offset, options) {
			this.mapInstance?.panBy(offset, {
				duration: options.duration,
				animate: options.duration > 0
			});
		}
		subscribeToUserMove(handler) {
			return this.#subscribeToCamera(USER_MOVE_EVENTS, event => {
				if (event?.originalEvent) {
					handler();
				}
			});
		}
		subscribeToCameraMove(handler) {
			return this.#subscribeToCamera(CAMERA_MOVE_EVENTS, handler);
		}
		subscribeToCameraSettled(handler) {
			return this.#subscribeToCamera(CAMERA_SETTLED_EVENTS, handler);
		}
		getMarkerElements(ids) {
			return ids.map(id => this.markers.get(id)?.getElement()).filter(element => element instanceof HTMLElement);
		}
		#waitForIdle(handler) {
			const map = this.mapInstance;
			map.once(MAP_IDLE_EVENT, handler);
			map.triggerRepaint?.();
			return () => map.off(MAP_IDLE_EVENT, handler);
		}
		#subscribeToCamera(events, handler) {
			const subscription = {
				events,
				handler
			};
			if (this.mapInstance === null) {
				this.#pendingCameraSubscriptions.add(subscription);
			} else {
				events.forEach(event => this.mapInstance.on(event, handler));
			}
			return () => {
				this.#pendingCameraSubscriptions.delete(subscription);
				events.forEach(event => this.mapInstance?.off(event, handler));
			};
		}
		#hasHeadingLayer(layers) {
			const headingLayerIds = new Set(this.getHeadingLayerIds());
			return layers.some(layer => headingLayerIds.has(layer?.id));
		}
		#attachLicenceLink() {
			const container = this.getMapContainer();
			if (container) {
				MapLicenceLink.attach(container);
			}
		}
		#attachPendingCameraSubscriptions() {
			this.#pendingCameraSubscriptions.forEach(({
				events,
				handler
			}) => {
				events.forEach(event => this.mapInstance?.on(event, handler));
			});
			this.#pendingCameraSubscriptions.clear();
		}
		#attachPendingSettleHandlers() {
			if (!this.mapInstance) {
				return;
			}
			const attachments = [...this.#pendingSettleAttachments];
			this.#pendingSettleAttachments.clear();
			attachments.forEach(attach => attach());
		}
	}
	location_osm.CheckInEngineRegistry.register(OFFICES_MAP_ENGINE_CODE, OfficesMapEngine);

	const MAP_OVERLAY_ATTRIBUTE = 'data-map-overlay';
	const MAP_FRAME_GAP = 20;
	const MIN_FREE_SPAN = 160;
	const NO_INSETS = Object.freeze({
		top: 0,
		right: 0,
		bottom: 0,
		left: 0
	});
	function standsAtSide(rect, frame) {
		const middleY = frame.top + frame.height / 2;
		const middleX = frame.left + frame.width / 2;
		const crossesMiddleY = rect.top < middleY && rect.bottom > middleY;
		const crossesMiddleX = rect.left < middleX && rect.right > middleX;
		if (crossesMiddleY !== crossesMiddleX) {
			return crossesMiddleY;
		}
		return rect.height >= rect.width;
	}
	function overlayInsets(container) {
		const frame = container.getBoundingClientRect();
		const insets = {
			...NO_INSETS
		};
		container.querySelectorAll(`[${MAP_OVERLAY_ATTRIBUTE}]`).forEach(overlay => {
			const rect = overlay.getBoundingClientRect();
			if (rect.width === 0 || rect.height === 0) {
				return;
			}
			if (standsAtSide(rect, frame)) {
				if (rect.left + rect.width / 2 > frame.left + frame.width / 2) {
					insets.right = Math.max(insets.right, frame.right - rect.left);
				} else {
					insets.left = Math.max(insets.left, rect.right - frame.left);
				}
				return;
			}
			if (rect.top + rect.height / 2 > frame.top + frame.height / 2) {
				insets.bottom = Math.max(insets.bottom, frame.bottom - rect.top);
			} else {
				insets.top = Math.max(insets.top, rect.bottom - frame.top);
			}
		});
		return fitInto(insets, frame.width, frame.height);
	}
	function fitInto(insets, width, height) {
		const fitsAcross = width - insets.left - insets.right >= MIN_FREE_SPAN;
		const fitsDown = height - insets.top - insets.bottom >= MIN_FREE_SPAN;
		return {
			top: fitsDown ? insets.top : 0,
			right: fitsAcross ? insets.right : 0,
			bottom: fitsDown ? insets.bottom : 0,
			left: fitsAcross ? insets.left : 0
		};
	}
	function measureMapFrame(container, extents = {}) {
		const insets = overlayInsets(container);
		return {
			top: insets.top + MAP_FRAME_GAP + (extents.top ?? 0),
			right: insets.right + MAP_FRAME_GAP + (extents.right ?? 0),
			bottom: insets.bottom + MAP_FRAME_GAP + (extents.bottom ?? 0),
			left: insets.left + MAP_FRAME_GAP + (extents.left ?? 0)
		};
	}
	function frameCenterOffset(padding) {
		return [(padding.left - padding.right) / 2, (padding.top - padding.bottom) / 2];
	}

	const MAP_PALETTE_CONTEXT_CLASS = '--ui-context-content-light';
	const LIGHT_MAP_PALETTE = Object.freeze({
		primary: '#0075ff',
		success: '#1bce7b',
		grey: '#909090',
		warning: '#faa72c',
		white: '#ffffff',
		kant: '#ffffff',
		surface: '#ffffff',
		softBlue1: '#c4e6ff',
		softBlue2: '#e6f4ff',
		heading: '#555555'
	});
	const PALETTE_TOKENS = Object.freeze({
		primary: '--ui-color-accent-main-primary',
		success: '--ui-color-accent-main-success',
		grey: '--ui-color-base-3',
		warning: '--ui-color-accent-main-warning',
		white: '--ui-color-base-white-fixed',
		kant: '--ui-color-base-8',
		surface: '--ui-color-base-white-fixed',
		softBlue1: '--ui-color-accent-soft-blue-1',
		softBlue2: '--ui-color-accent-soft-blue-2',
		heading: '--ui-color-base-2'
	});
	const LONG_HEX = /^#[\da-f]{6}$/;
	const SHORT_HEX = /^#[\da-f]{3}$/;
	function normalizeHex(value) {
		const color = value.trim().toLowerCase();
		if (LONG_HEX.test(color)) {
			return color;
		}
		if (SHORT_HEX.test(color)) {
			return `#${color.slice(1).replaceAll(/./g, '$&$&')}`;
		}
		return null;
	}
	function readMapPalette(probe) {
		const style = getComputedStyle(probe);
		const entries = Object.entries(PALETTE_TOKENS).map(([key, token]) => [key, normalizeHex(style.getPropertyValue(token)) ?? LIGHT_MAP_PALETTE[key]]);
		return Object.fromEntries(entries);
	}
	function toEngineColors(palette) {
		return {
			checkInBlue: palette.primary,
			checkInGreen: palette.success,
			checkInGrey: palette.grey,
			checkInAmber: palette.warning,
			checkInWhite: palette.white,
			checkInKant: palette.kant,
			checkInGlyph: palette.white,
			checkInSurface: palette.surface,
			checkInSoftBlue1: palette.softBlue1,
			checkInSoftBlue2: palette.softBlue2,
			checkInHeading: palette.heading
		};
	}

	const OFFICE_FORM_EXTENSION = 'stafftrack.office-form';
	const OFFICE_FORM_SLIDER_URL = 'stafftrack:office-form';
	const OFFICE_FORM_SLIDER_WIDTH = 800;
	function openFormSlider(options, events) {
		main_sidepanel.SidePanel.Instance.open(OFFICE_FORM_SLIDER_URL, {
			width: OFFICE_FORM_SLIDER_WIDTH,
			cacheable: false,
			allowChangeHistory: false,
			events,
			contentCallback: async slider => {
				const {
					OfficeForm
				} = await window.top.BX.Runtime.loadExtension(OFFICE_FORM_EXTENSION);
				return OfficeForm.renderToSlider(slider, options);
			}
		});
	}
	class OfficeFormOpener {
		static openCreate(options) {
			openFormSlider({
				...options,
				mode: 'create',
				initialValues: null
			});
		}
		static openEdit(options) {
			const {
				onClose,
				...formOptions
			} = options;
			openFormSlider({
				...formOptions,
				mode: 'edit'
			}, {
				onCloseComplete: onClose
			});
		}
	}

	const OFFICE_MARKER_PREFIX = 'office-';
	function getOfficeMarkerId(officeId) {
		return `${OFFICE_MARKER_PREFIX}${officeId}`;
	}
	function getOfficeIdFromMarker(markerId) {
		if (!main_core.Type.isString(markerId) || !markerId.startsWith(OFFICE_MARKER_PREFIX)) {
			return null;
		}
		const officeId = Number.parseInt(markerId.slice(OFFICE_MARKER_PREFIX.length), 10);
		return Number.isNaN(officeId) ? null : officeId;
	}

	function toOfficeMember(config) {
		const source = main_core.Type.isPlainObject(config) ? config : {};
		return {
			...source,
			markerType: location_checkIn.MarkerType.OFFICE
		};
	}
	function createOfficeClusterIcon(markerConfigs, animated = true) {
		const members = (Array.isArray(markerConfigs) ? markerConfigs : []).map(config => toOfficeMember(config));
		const officeIds = members.map(member => member.officeId).filter(officeId => main_core.Type.isInteger(officeId)).join(',');
		const glow = members.some(member => member.live === true) ? '<div class="stafftrack-offices-cluster__glow"></div>' : '';
		const icon = location_checkIn.ClusterIconFactory.createIcon(members, animated);
		return {
			html: '<div class="stafftrack-offices-cluster" data-testid="stafftrack-offices-cluster"' + ` data-count="${members.length}" data-office-ids="${officeIds}">` + `${glow}${icon.html}</div>`,
			className: 'stafftrack-offices-cluster-marker',
			iconSize: icon.iconSize,
			iconAnchor: icon.iconAnchor
		};
	}

	const DEFERRED_PHOTO_SELECTOR = 'img[data-src]';
	const SHOWCASING_CLASS = 'map-cluster-icon--showcasing';
	const REDUCED_MOTION_QUERY$1 = '(prefers-reduced-motion: reduce)';
	const OFFICE_SHOWCASE_HOLD_MS = 2000;
	const OFFICE_SHOWCASE_TURN_MS = 850;
	const OFFICE_SHOWCASE_RETURN_MS = 600;
	const OFFICE_SHOWCASE_REST_MS = 4000;
	const FEATURE_INSET_PX = 4;
	const SLIDE_PX = 90;
	const PARKED_SCALE = 0.6;
	function lengthOf(element, property) {
		const parsed = parseFloat(String(main_core.Dom.style(element, property)));
		return Number.isFinite(parsed) ? parsed : 0;
	}
	function boxOf(member) {
		const size = lengthOf(member, 'width');
		return {
			centerX: lengthOf(member, 'left') + size / 2,
			centerY: lengthOf(member, 'top') + size / 2,
			size
		};
	}
	function isMotionReduced$1() {
		return main_core.Type.isFunction(window.matchMedia) && window.matchMedia(REDUCED_MOTION_QUERY$1).matches;
	}
	function fetchDeferredPhotos(member) {
		member?.querySelectorAll(DEFERRED_PHOTO_SELECTOR).forEach(image => {
			const source = image.dataset.src;
			image.removeAttribute('data-src');
			if (source) {
				main_core.Dom.attr(image, 'src', source);
			}
		});
	}
	class ClusterCycle {
		icon;
		visible = false;
		running = false;
		#members;
		#boxes;
		#disc;
		#startDelay;
		#onHalt;
		#timer = null;
		constructor(icon, members, startDelay, onHalt) {
			this.icon = icon;
			this.#members = members;
			this.#boxes = members.map(member => boxOf(member));
			this.#disc = lengthOf(icon, 'width');
			this.#startDelay = startDelay;
			this.#onHalt = onHalt;
		}
		start() {
			this.running = true;
			this.#schedule(this.#startDelay, () => this.#hold());
		}
		stop() {
			if (this.#timer !== null) {
				clearTimeout(this.#timer);
				this.#timer = null;
			}
			if (this.running) {
				this.#toRest();
				main_core.Dom.removeClass(this.icon, SHOWCASING_CLASS);
			}
			this.running = false;
		}
		#canRun() {
			return this.running && this.visible && this.icon.isConnected && !isMotionReduced$1();
		}
		#schedule(delay, step) {
			this.#timer = setTimeout(() => {
				this.#timer = null;
				if (!this.#canRun()) {
					this.stop();
					this.#onHalt(this);
					return;
				}
				step();
			}, delay);
		}
		#hold() {
			this.#toRest();
			main_core.Dom.removeClass(this.icon, SHOWCASING_CLASS);
			fetchDeferredPhotos(this.#members[0]);
			this.#schedule(OFFICE_SHOWCASE_HOLD_MS, () => this.#turn(0));
		}
		#turn(index) {
			fetchDeferredPhotos(this.#members[index]);
			fetchDeferredPhotos(this.#members[index + 1]);
			if (index === 0) {
				main_core.Dom.addClass(this.icon, SHOWCASING_CLASS);
				this.#members.slice(1).forEach(member => this.#park(member, 1));
			} else {
				this.#park(this.#members[index - 1], -1);
			}
			this.#feature(index);
			const next = index + 1;
			this.#schedule(OFFICE_SHOWCASE_TURN_MS, () => {
				if (next < this.#members.length) {
					this.#turn(next);
				} else {
					this.#return();
				}
			});
		}
		#return() {
			this.#toRest();
			this.#schedule(OFFICE_SHOWCASE_RETURN_MS, () => {
				main_core.Dom.removeClass(this.icon, SHOWCASING_CLASS);
				this.#schedule(OFFICE_SHOWCASE_REST_MS, () => this.#hold());
			});
		}
		#feature(index) {
			const box = this.#boxes[index];
			const half = this.#disc / 2;
			const scale = box.size > 0 ? (this.#disc - FEATURE_INSET_PX * 2) / box.size : 1;
			main_core.Dom.style(this.#members[index], {
				transform: `translate(${half - box.centerX}px, ${half - box.centerY}px) scale(${scale})`,
				opacity: '1'
			});
		}
		#park(member, side) {
			main_core.Dom.style(member, {
				transform: `translate(${side * SLIDE_PX}px, 0px) scale(${PARKED_SCALE})`,
				opacity: '0'
			});
		}
		#toRest() {
			this.#members.forEach(member => {
				main_core.Dom.style(member, 'transform', null);
				main_core.Dom.style(member, 'opacity', null);
			});
		}
	}

	const SHOWCASE_SELECTOR = '.stafftrack-offices-cluster .map-cluster-icon--showcase';
	const SLOT_SELECTOR = '.map-cluster-avatar';
	const STOWED_SELECTOR = '.map-cluster-stowed';
	const OFFICE_SHOWCASE_STAGGER_MS = 700;
	const OFFICE_SHOWCASE_STAGGER_SLOTS = 5;
	const OFFICE_SHOWCASE_MAX_RUNNING = 3;
	class OfficeClusterShowcase {
		#container = null;
		#mutationObserver = null;
		#intersectionObserver = null;
		#cycles = new Map();
		#scanQueued = false;
		#foundCount = 0;
		observe(container) {
			if (this.#container !== null) {
				return;
			}
			this.#container = container;
			this.#mutationObserver = new MutationObserver(this.#queueScan);
			this.#mutationObserver.observe(container, {
				childList: true,
				subtree: true
			});
			this.#intersectionObserver = new IntersectionObserver(this.#handleIntersection, {
				root: container
			});
			this.#scan();
		}
		dispose() {
			this.#mutationObserver?.disconnect();
			this.#mutationObserver = null;
			this.#intersectionObserver?.disconnect();
			this.#intersectionObserver = null;
			this.#cycles.forEach(cycle => cycle.stop());
			this.#cycles.clear();
			this.#container = null;
			this.#scanQueued = false;
		}
		#queueScan = () => {
			if (this.#scanQueued) {
				return;
			}
			this.#scanQueued = true;
			queueMicrotask(() => {
				if (!this.#scanQueued) {
					return;
				}
				this.#scanQueued = false;
				this.#scan();
			});
		};
		#scan() {
			if (this.#container === null) {
				return;
			}
			this.#cycles.forEach(cycle => {
				if (!cycle.icon.isConnected) {
					this.#release(cycle);
				}
			});
			this.#container.querySelectorAll(SHOWCASE_SELECTOR).forEach(icon => {
				if (!this.#cycles.has(icon)) {
					this.#track(icon);
				}
			});
			this.#startWaiting();
		}
		#track(icon) {
			const members = [...icon.querySelectorAll(SLOT_SELECTOR), ...icon.querySelectorAll(STOWED_SELECTOR)];
			if (members.length < 2 || this.#intersectionObserver === null) {
				return;
			}
			const startDelay = this.#foundCount % OFFICE_SHOWCASE_STAGGER_SLOTS * OFFICE_SHOWCASE_STAGGER_MS;
			this.#foundCount++;
			this.#cycles.set(icon, new ClusterCycle(icon, members, startDelay, this.#handleHalt));
			this.#intersectionObserver.observe(icon);
		}
		#release(cycle) {
			cycle.stop();
			this.#intersectionObserver?.unobserve(cycle.icon);
			this.#cycles.delete(cycle.icon);
		}
		#handleHalt = cycle => {
			if (!cycle.icon.isConnected) {
				this.#release(cycle);
			}
			this.#startWaiting();
		};
		#handleIntersection = records => {
			records.forEach(record => {
				const cycle = this.#cycles.get(record.target);
				if (!cycle) {
					return;
				}
				cycle.visible = record.isIntersecting;
				if (!cycle.visible) {
					cycle.stop();
				}
			});
			this.#startWaiting();
		};
		#startWaiting() {
			if (this.#container === null || isMotionReduced$1()) {
				return;
			}
			let running = [...this.#cycles.values()].filter(cycle => cycle.running).length;
			this.#cycles.forEach(cycle => {
				if (running >= OFFICE_SHOWCASE_MAX_RUNNING || cycle.running || !cycle.visible || !cycle.icon.isConnected) {
					return;
				}
				running++;
				cycle.start();
			});
		}
	}

	const REVEAL_TOP_INSET = 72;
	const REVEAL_GAP = 16;
	const REVEAL_TOLERANCE = 8;
	const REVEAL_DURATION_MS = 350;
	function planOfficeReveal(input) {
		const {
			map,
			marker,
			onlyWhenHidden
		} = input;
		if (map.width <= 0 || map.height <= 0) {
			return null;
		}
		if (onlyWhenHidden === true && !isHidden(input)) {
			return null;
		}
		const dx = (map.width - marker.width) / 2 - (marker.left - map.left);
		const dy = targetTop(input) - (marker.top - map.top);
		if (Math.abs(dx) < REVEAL_TOLERANCE && Math.abs(dy) < REVEAL_TOLERANCE) {
			return null;
		}
		return {
			dx,
			dy
		};
	}
	function targetTop(input) {
		const {
			map,
			marker,
			popup,
			popupFollowsMarker
		} = input;
		const bandTop = REVEAL_TOP_INSET;
		const bandBottom = map.height - REVEAL_GAP;
		if (popup === null) {
			return bandTop + Math.max(0, (bandBottom - bandTop - marker.height) / 2);
		}
		if (popupFollowsMarker) {
			const gap = Math.max(0, popup.top - (marker.top + marker.height));
			const block = marker.height + gap + popup.height;
			return bandTop + Math.max(0, (bandBottom - bandTop - block) / 2);
		}
		const lowest = popup.top - map.top - REVEAL_GAP - marker.height;
		return lowest <= bandTop ? bandTop : (bandTop + lowest) / 2;
	}
	function isHidden(input) {
		const {
			map,
			marker,
			popup,
			popupFollowsMarker
		} = input;
		if (marker.top - map.top < REVEAL_TOP_INSET) {
			return true;
		}
		if (marker.left < map.left || marker.left + marker.width > map.left + map.width) {
			return true;
		}
		if (marker.top + marker.height > map.top + map.height - REVEAL_GAP) {
			return true;
		}
		if (popup === null) {
			return false;
		}
		if (popupFollowsMarker && popup.top + popup.height > map.top + map.height) {
			return true;
		}
		return overlaps(marker, popup, REVEAL_GAP - 1);
	}
	function overlaps(first, second, margin) {
		return first.left < second.left + second.width + margin && first.left + first.width + margin > second.left && first.top < second.top + second.height + margin && first.top + first.height + margin > second.top;
	}

	const MARKER_HOLD_CLASS = 'stafftrack-offices-map--markers-held';
	const MARKER_INTRO_CLASS = 'stafftrack-offices-map--markers-intro';
	const MARKER_ARRIVING_CLASS = 'stafftrack-offices-marker--arriving';
	const MARKER_INTRO_LANDING_MS = 700;
	const MARKER_HOLD_FALLBACK_MS = 5000;
	const INTRO_MARKER_SELECTOR = '.ci-office-marker, .stafftrack-offices-cluster-marker';
	const ARRIVE_X_PROPERTY = '--stafftrack-offices-arrive-x';
	const ARRIVE_Y_PROPERTY = '--stafftrack-offices-arrive-y';
	function centreOf(rect) {
		return {
			x: rect.left + rect.width / 2,
			y: rect.top + rect.height / 2
		};
	}
	function clearVectors(elements) {
		elements.forEach(element => {
			main_core.Dom.removeClass(element, MARKER_ARRIVING_CLASS);
			main_core.Dom.style(element, ARRIVE_X_PROPERTY, null);
			main_core.Dom.style(element, ARRIVE_Y_PROPERTY, null);
		});
	}
	function startMarkerHold({
		container
	}) {
		let isRevealed = false;
		let fallbackTimer = null;
		let landingTimer = null;
		let flown = [];
		const stopFallback = () => {
			if (fallbackTimer !== null) {
				clearTimeout(fallbackTimer);
				fallbackTimer = null;
			}
		};
		const land = () => {
			landingTimer = null;
			main_core.Dom.removeClass(container, MARKER_INTRO_CLASS);
			clearVectors(flown);
			flown = [];
		};
		const reveal = () => {
			if (isRevealed) {
				return;
			}
			isRevealed = true;
			stopFallback();
			if (isMotionReduced$1()) {
				main_core.Dom.removeClass(container, MARKER_HOLD_CLASS);
				return;
			}
			const map = centreOf(container.getBoundingClientRect());
			const vectors = [...container.querySelectorAll(INTRO_MARKER_SELECTOR)].map(element => {
				const marker = centreOf(element.getBoundingClientRect());
				return {
					element,
					x: map.x - marker.x,
					y: map.y - marker.y
				};
			});
			vectors.forEach(({
				element,
				x,
				y
			}) => {
				main_core.Dom.style(element, ARRIVE_X_PROPERTY, `${Math.round(x)}px`);
				main_core.Dom.style(element, ARRIVE_Y_PROPERTY, `${Math.round(y)}px`);
				main_core.Dom.addClass(element, MARKER_ARRIVING_CLASS);
			});
			flown = vectors.map(({
				element
			}) => element);
			main_core.Dom.removeClass(container, MARKER_HOLD_CLASS);
			main_core.Dom.addClass(container, MARKER_INTRO_CLASS);
			landingTimer = setTimeout(land, MARKER_INTRO_LANDING_MS);
		};
		fallbackTimer = setTimeout(reveal, MARKER_HOLD_FALLBACK_MS);
		main_core.Dom.addClass(container, MARKER_HOLD_CLASS);
		return {
			reveal,
			dispose: () => {
				isRevealed = true;
				stopFallback();
				if (landingTimer !== null) {
					clearTimeout(landingTimer);
				}
				main_core.Dom.removeClass(container, MARKER_HOLD_CLASS);
				land();
			}
		};
	}

	const NO_PLATE_CLASS = 'ci-zoom-no-plate';
	const FIT_BOUNDS_MAX_ZOOM = 16;
	const FOCUS_ZOOM = 16;
	const OFFICE_PLATE_HALF_WIDTH = 120;
	const OFFICE_MARKER_EXTENTS = Object.freeze({
		top: location_checkIn.CI_OFFICE_PIN.DISC + location_checkIn.CI_OFFICE_PIN.KANT,
		right: OFFICE_PLATE_HALF_WIDTH,
		bottom: 64,
		left: OFFICE_PLATE_HALF_WIDTH
	});
	const LIST_ERROR_BALLOON_ID = 'stafftrack-offices-list-error';
	const MARKER_KEYBOARD_ATTRIBUTE = 'data-keyboard-ready';
	const MARKER_ACTIVATION_KEYS = new Set(['Enter', ' ', 'Spacebar']);
	const CLUSTER_MARKER_SELECTOR = '.stafftrack-offices-cluster-marker';
	const CLUSTER_COUNT_SELECTOR = '[data-count]';
	const CLUSTER_OFFICES_SELECTOR = '[data-office-ids]';
	const TREMBLE_SLOT_PROPERTY = '--ci-tremble-slot';
	const PLATE_SELECTOR$1 = '.ci-office-plate';
	function rectOf(element) {
		const {
			left,
			top,
			width,
			height
		} = element.getBoundingClientRect();
		return {
			left,
			top,
			width,
			height
		};
	}
	function markerRectOf(element) {
		const pin = rectOf(element);
		const plate = element.querySelector(PLATE_SELECTOR$1);
		const plateRect = plate instanceof HTMLElement ? rectOf(plate) : null;
		if (plateRect === null || plateRect.width === 0 || plateRect.height === 0) {
			return pin;
		}
		const left = Math.min(pin.left, plateRect.left);
		const top = Math.min(pin.top, plateRect.top);
		const right = Math.max(pin.left + pin.width, plateRect.left + plateRect.width);
		const bottom = Math.max(pin.top + pin.height, plateRect.top + plateRect.height);
		return {
			left,
			top,
			width: right - left,
			height: bottom - top
		};
	}
	function hasCoords(office) {
		return main_core.Type.isNumber(office?.address?.latitude) && main_core.Type.isNumber(office?.address?.longitude);
	}
	function coordsOf(office) {
		return [office.address.latitude, office.address.longitude];
	}
	function isAtSamePoint(office, other) {
		return office.address.latitude === other.address.latitude && office.address.longitude === other.address.longitude;
	}
	class OfficeMarkerLayer {
		#engine;
		#container;
		#onSelectionChange;
		#onOfficesRendered;
		#onPlateVisibilityChange;
		#offices = new Map();
		#officesBeforeList = new Map();
		#visibleOfficeIds = new Set();
		#requestedOfficeIds = null;
		#isListSettled = false;
		#selectedOfficeId = null;
		#focusedOfficeId = null;
		#listErrorShown = false;
		#routeMode = false;
		#handlers;
		#markerDomObserver = null;
		#accessibilityFrameId = null;
		#clusterShowcase = new OfficeClusterShowcase();
		#paintedTremble = new Map();
		#waitBeforeIntro;
		#markerHold = null;
		#cancelIntroWait = null;
		#unsubscribeFromUserMove = null;
		#isCameraTakenByUser = false;
		constructor(options) {
			this.#engine = options.engine;
			this.#container = options.container;
			this.#onSelectionChange = options.onSelectionChange ?? null;
			this.#onOfficesRendered = options.onOfficesRendered ?? null;
			this.#onPlateVisibilityChange = options.onPlateVisibilityChange ?? null;
			this.#waitBeforeIntro = options.waitBeforeIntro ?? null;
			this.#handlers = {
				[location_core.CheckInMapEventType.MAP_LOADED]: this.#handleMapLoaded,
				[location_core.CheckInMapEventType.ZOOM_CHANGED]: this.#handleZoomChanged,
				[location_core.CheckInMapEventType.MARKER_CLICKED]: this.#handleMarkerClicked,
				[location_core.CheckInMapEventType.CLUSTER_CLICKED]: this.#handleClusterClicked
			};
			Object.entries(this.#handlers).forEach(([event, handler]) => main_core_events.EventEmitter.subscribe(this.#engine, event, handler));
			this.#unsubscribeFromUserMove = this.#engine.subscribeToUserMove?.(() => {
				this.#isCameraTakenByUser = true;
			}) ?? null;
		}
		getOffices() {
			return officeApi.getList();
		}
		getMarkerElement(officeId) {
			return this.#visibleOfficeIds.has(officeId) ? this.#markerElementOf(officeId) : null;
		}
		showOffices(officeIds) {
			this.#requestedOfficeIds = officeIds;
			if (!this.#isListSettled) {
				return;
			}
			const nextIds = this.#resolveVisibleOfficeIds();
			const hiddenIds = [...this.#visibleOfficeIds].filter(id => !nextIds.has(id));
			const shownIds = [...nextIds].filter(id => !this.#visibleOfficeIds.has(id));
			this.#visibleOfficeIds = nextIds;
			if (hiddenIds.length > 0) {
				this.#engine.removeMarkers(hiddenIds.map(id => getOfficeMarkerId(id)));
			}
			if (this.#focusedOfficeId !== null && !nextIds.has(this.#focusedOfficeId)) {
				this.#focusedOfficeId = null;
			}
			if (this.#selectedOfficeId !== null && !nextIds.has(this.#selectedOfficeId)) {
				this.selectOffice(null);
			}
			this.#repaintMarkers(shownIds);
			this.#syncTrembleQueue();
			this.fitAllOffices();
		}
		isRouteMode() {
			return this.#routeMode;
		}
		setRouteMode(isOn) {
			if (this.#routeMode === isOn) {
				return;
			}
			this.#routeMode = isOn;
			if (isOn) {
				this.#engine.disableClustering();
				main_core.Dom.addClass(this.#container, NO_PLATE_CLASS);
				return;
			}
			this.#engine.enableClustering({
				animated: true,
				clusterIconFactory: createOfficeClusterIcon
			});
			this.#applyPlateVisibility(this.#engine.mapZoom);
		}
		fitAllOffices({
			evenUnderRoute = false
		} = {}) {
			const coords = this.#visibleOffices().map(office => coordsOf(office));
			if (this.#routeMode && !evenUnderRoute || coords.length === 0) {
				return;
			}
			this.#engine.fitBounds(coords, {
				maxZoom: FIT_BOUNDS_MAX_ZOOM,
				...this.#frameOf(coords, this.#framePadding()),
				skipClusterTransition: true
			});
		}
		addOffice(office) {
			if (!hasCoords(office)) {
				return false;
			}
			if (!this.#isListSettled) {
				this.#officesBeforeList.set(office.id, office);
				return false;
			}
			const isFirstOffice = this.#offices.size === 0;
			this.#offices.set(office.id, office);
			this.#visibleOfficeIds = this.#resolveVisibleOfficeIds();
			if (isFirstOffice) {
				this.#putOfficesOnMap(this.#framePadding());
			}
			const isFocused = this.focusOffice(office.id);
			this.#syncTrembleQueue();
			return isFocused;
		}
		placeOffice(office, {
			isStaffChanged = false
		} = {}) {
			if (this.#offices.has(office.id)) {
				return this.updateOffice(office, {
					isStaffChanged
				}).isOnMap;
			}
			if (!hasCoords(office)) {
				return false;
			}
			if (!this.#isListSettled) {
				this.#officesBeforeList.set(office.id, office);
				return false;
			}
			const isFirstOffice = this.#offices.size === 0;
			this.#offices.set(office.id, office);
			this.#visibleOfficeIds = this.#resolveVisibleOfficeIds();
			if (isFirstOffice) {
				this.#putOfficesOnMap(this.#framePadding(), {
					appear: true
				});
			} else {
				this.#repaintMarkers([office.id], {
					appear: true
				});
			}
			this.#syncTrembleQueue();
			return this.#visibleOfficeIds.has(office.id);
		}
		updateOffice(office, {
			isStaffChanged = false
		} = {}) {
			const known = this.#offices.get(office.id);
			if (!known) {
				return {
					isOnMap: this.addOffice(office),
					isMoved: false
				};
			}
			const takesFaces = isStaffChanged && known.isEmployeeListAvailable && office.isEmployeeListAvailable;
			this.#offices.set(office.id, {
				...office,
				assignedCount: isStaffChanged ? office.assignedCount : known.assignedCount,
				isEmployeeListAvailable: known.isEmployeeListAvailable,
				employees: takesFaces ? office.employees : known.employees
			});
			this.#repaintMarkers([office.id]);
			return {
				isOnMap: this.#visibleOfficeIds.has(office.id),
				isMoved: !isAtSamePoint(known, office)
			};
		}
		removeOffice(officeId) {
			this.#officesBeforeList.delete(officeId);
			if (!this.#offices.delete(officeId)) {
				return;
			}
			if (this.#visibleOfficeIds.delete(officeId)) {
				this.#engine.removeMarkers([getOfficeMarkerId(officeId)]);
			}
			if (this.#focusedOfficeId === officeId) {
				this.#focusedOfficeId = null;
			}
			if (this.#selectedOfficeId === officeId) {
				this.selectOffice(null);
			}
			this.#paintedTremble.delete(officeId);
			this.#syncTrembleQueue();
		}
		destroy() {
			Object.entries(this.#handlers).forEach(([event, handler]) => main_core_events.EventEmitter.unsubscribe(this.#engine, event, handler));
			this.#markerDomObserver?.disconnect();
			this.#markerDomObserver = null;
			this.#clusterShowcase.dispose();
			this.#cancelIntroWait?.();
			this.#cancelIntroWait = null;
			this.#markerHold?.dispose();
			this.#unsubscribeFromUserMove?.();
			this.#unsubscribeFromUserMove = null;
			main_core.Dom.style(this.#container, TREMBLE_SLOT_PROPERTY, null);
			if (this.#accessibilityFrameId !== null) {
				cancelAnimationFrame(this.#accessibilityFrameId);
				this.#accessibilityFrameId = null;
			}
		}
		getSelectedOfficeId() {
			return this.#selectedOfficeId;
		}
		selectOffice(officeId) {
			if (this.#selectedOfficeId === officeId) {
				return;
			}
			const previousIds = [this.#selectedOfficeId, this.#focusedOfficeId];
			this.#selectedOfficeId = officeId;
			this.#focusedOfficeId = null;
			this.#isCameraTakenByUser = false;
			this.#repaintMarkers([...previousIds, officeId]);
			this.#onSelectionChange?.(officeId, officeId === null ? null : this.#markerElementOf(officeId));
		}
		revealOffice(officeId, placement, stage) {
			const element = this.#markerElementOf(officeId);
			if (officeId !== this.#selectedOfficeId || this.#isCameraTakenByUser || element === null || !element.isConnected || !this.#engine.panBy) {
				return false;
			}
			const shift = planOfficeReveal({
				map: rectOf(this.#container),
				marker: markerRectOf(element),
				popup: placement.popup,
				popupFollowsMarker: placement.followsMarker,
				onlyWhenHidden: stage === 'content'
			});
			if (shift === null) {
				return false;
			}
			this.#engine.panBy([-shift.dx, -shift.dy], {
				duration: isMotionReduced$1() ? 0 : REVEAL_DURATION_MS
			});
			return true;
		}
		focusOffice(officeId) {
			const office = this.#offices.get(officeId);
			if (!office || !this.#visibleOfficeIds.has(officeId)) {
				return false;
			}
			const previousFocusedId = this.#focusedOfficeId;
			this.#focusedOfficeId = officeId;
			this.#repaintMarkers([previousFocusedId, officeId]);
			this.#engine.fitBounds([coordsOf(office)], {
				maxZoom: FOCUS_ZOOM,
				offset: frameCenterOffset(this.#framePadding())
			});
			return true;
		}
		#repaintMarkers(officeIds, options = {}) {
			const repainted = [...new Set(officeIds)].filter(id => id !== null && this.#visibleOfficeIds.has(id));
			if (repainted.length === 0) {
				return;
			}
			this.#engine.addMarkers(this.#createOfficeMarkers(repainted, options));
			this.#applyMarkerAccessibility(repainted);
			this.#repaintClustersOf(repainted);
		}
		#repaintClustersOf(officeIds) {
			const engine = this.#engine;
			if (!engine.getMarkerConfig || !engine.setClusterIcon) {
				return;
			}
			this.#container.querySelectorAll(CLUSTER_OFFICES_SELECTOR).forEach(cluster => {
				const memberIds = (cluster.dataset.officeIds ?? '').split(',').map(Number);
				if (!memberIds.some(officeId => officeIds.includes(officeId))) {
					return;
				}
				const markerIds = memberIds.map(officeId => getOfficeMarkerId(officeId));
				const configs = markerIds.map(markerId => engine.getMarkerConfig?.(markerId));
				engine.setClusterIcon?.(markerIds, createOfficeClusterIcon(configs, false));
			});
		}
		#markerElementOf(officeId) {
			return this.#engine.markers?.get(getOfficeMarkerId(officeId))?.getElement() ?? null;
		}
		#applyMarkerAccessibility(officeIds) {
			officeIds.forEach(officeId => {
				const element = this.#markerElementOf(officeId);
				const office = this.#offices.get(officeId);
				if (element === null || !office) {
					return;
				}
				main_core.Dom.attr(element, 'role', 'button');
				main_core.Dom.attr(element, 'tabindex', '0');
				main_core.Dom.attr(element, 'aria-haspopup', 'dialog');
				main_core.Dom.attr(element, 'aria-label', office.title);
				if (main_core.Dom.attr(element, MARKER_KEYBOARD_ATTRIBUTE) === 'Y') {
					return;
				}
				main_core.Dom.attr(element, MARKER_KEYBOARD_ATTRIBUTE, 'Y');
				main_core.Event.bind(element, 'keydown', event => this.#activateMarkerByKey(event, officeId));
			});
		}
		#activateMarkerByKey(event, officeId) {
			if (!MARKER_ACTIVATION_KEYS.has(event.key)) {
				return;
			}
			event.preventDefault();
			this.selectOffice(officeId);
		}
		#observeMarkerDom() {
			if (this.#markerDomObserver !== null) {
				return;
			}
			this.#markerDomObserver = new MutationObserver(() => this.#scheduleAccessibility());
			this.#markerDomObserver.observe(this.#container, {
				childList: true,
				subtree: true
			});
		}
		#scheduleAccessibility() {
			if (this.#accessibilityFrameId !== null) {
				return;
			}
			this.#accessibilityFrameId = requestAnimationFrame(() => {
				this.#accessibilityFrameId = null;
				this.#applyMarkerAccessibility([...this.#visibleOfficeIds]);
				this.#applyClusterAccessibility();
			});
		}
		#applyClusterAccessibility() {
			this.#container.querySelectorAll(CLUSTER_MARKER_SELECTOR).forEach(cluster => {
				const count = cluster.querySelector(CLUSTER_COUNT_SELECTOR)?.dataset.count ?? '';
				main_core.Dom.attr(cluster, 'tabindex', '0');
				main_core.Dom.attr(cluster, 'aria-label', main_core.Loc.getMessage('STAFFTRACK_OFFICES_CLUSTER_ARIA_LABEL', {
					'#COUNT#': count
				}) ?? '');
				if (main_core.Dom.attr(cluster, MARKER_KEYBOARD_ATTRIBUTE) === 'Y') {
					return;
				}
				main_core.Dom.attr(cluster, MARKER_KEYBOARD_ATTRIBUTE, 'Y');
				main_core.Event.bind(cluster, 'keydown', this.#activateClusterByKey);
			});
		}
		#activateClusterByKey = event => {
			if (!MARKER_ACTIVATION_KEYS.has(event.key)) {
				return;
			}
			event.preventDefault();
			event.currentTarget.click();
		};
		#handleMapLoaded = () => {
			this.#applyPlateVisibility(this.#engine.mapZoom);
			void this.#renderOffices();
		};
		#handleZoomChanged = event => {
			this.#applyPlateVisibility(event.getData()?.zoom);
			this.#scheduleAccessibility();
		};
		#handleMarkerClicked = event => {
			this.selectOffice(getOfficeIdFromMarker(event.getData()?.markerId));
		};
		#handleClusterClicked = event => {
			this.#frameCluster(event.getData()?.markerIds);
		};
		async #renderOffices() {
			const offices = await officeApi.getList();
			if (offices === null) {
				this.#showListLoadError();
			} else {
				this.#listErrorShown = false;
			}
			this.#isListSettled = true;
			this.#offices = new Map([...(offices ?? this.#offices.values()), ...this.#officesBeforeList.values()].filter(office => hasCoords(office)).map(office => [office.id, office]));
			this.#officesBeforeList.clear();
			this.#visibleOfficeIds = this.#resolveVisibleOfficeIds();
			this.#applyTrembleSlot();
			if (this.#offices.size === 0) {
				return;
			}
			const introHold = this.#markerHold === null ? startMarkerHold({
				container: this.#container
			}) : null;
			this.#markerHold ??= introHold;
			const padding = this.#framePadding();
			const markers = this.#putOfficesOnMap(padding);
			if (!this.#routeMode && markers.length > 0) {
				const coords = markers.map(marker => marker.config.coords);
				this.#engine.fitBounds(coords, {
					maxZoom: FIT_BOUNDS_MAX_ZOOM,
					...this.#frameOf(coords, padding)
				});
			}
			if (introHold !== null) {
				this.#revealMarkersOnceSettled(introHold);
			}
			this.#onOfficesRendered?.();
		}
		#revealMarkersOnceSettled(hold) {
			const reveal = () => {
				this.#cancelIntroWait = null;
				if (this.#waitBeforeIntro === null) {
					hold.reveal();
					return;
				}
				this.#waitBeforeIntro().then(hold.reveal).catch(hold.reveal);
			};
			if (this.#engine.onceSettled) {
				this.#cancelIntroWait = this.#engine.onceSettled(reveal);
			} else {
				reveal();
			}
		}
		#putOfficesOnMap(padding, options = {}) {
			const markers = this.#createOfficeMarkers([...this.#visibleOfficeIds], options);
			if (!this.#routeMode) {
				this.#engine.enableClustering({
					animated: false,
					clusterIconFactory: createOfficeClusterIcon
				});
			}
			this.#engine.addMarkers(markers);
			this.#applyMarkerAccessibility([...this.#visibleOfficeIds]);
			if (!this.#routeMode) {
				this.#engine.enableClustering({
					animated: true,
					clusterIconFactory: createOfficeClusterIcon
				});
			}
			this.#applyClusterAccessibility();
			this.#observeMarkerDom();
			this.#clusterShowcase.observe(this.#container);
			this.#engine.updateSettings({
				fitBoundsPadding: padding
			});
			return markers;
		}
		#resolveVisibleOfficeIds() {
			if (this.#requestedOfficeIds === null) {
				return new Set(this.#offices.keys());
			}
			return new Set(this.#requestedOfficeIds.filter(id => this.#offices.has(id)));
		}
		#visibleOffices() {
			return [...this.#visibleOfficeIds].map(id => this.#offices.get(id));
		}
		#frameCluster(markerIds) {
			const coords = (Array.isArray(markerIds) ? markerIds : []).map(markerId => getOfficeIdFromMarker(markerId)).filter(officeId => officeId !== null && this.#visibleOfficeIds.has(officeId)).map(officeId => coordsOf(this.#offices.get(officeId)));
			if (coords.length === 0) {
				return;
			}
			this.#engine.fitBounds(coords, {
				maxZoom: FIT_BOUNDS_MAX_ZOOM,
				...this.#frameOf(coords, this.#framePadding())
			});
		}
		#frameOf(coords, padding) {
			return coords.length === 1 ? {
				padding,
				offset: frameCenterOffset(padding)
			} : {
				padding
			};
		}
		#framePadding() {
			return measureMapFrame(this.#container, OFFICE_MARKER_EXTENTS);
		}
		#createOfficeMarkers(officeIds, {
			appear = false
		} = {}) {
			const markers = [];
			officeIds.forEach(officeId => {
				const office = this.#offices.get(officeId);
				if (!office) {
					return;
				}
				const iconData = this.#createOfficeIconData(office);
				const markerIcon = location_checkIn.MarkerIconFactory.createIconByType(location_checkIn.MarkerType.OFFICE, iconData);
				if (!markerIcon) {
					return;
				}
				this.#paintedTremble.set(office.id, iconData.tremble);
				markers.push({
					id: getOfficeMarkerId(office.id),
					config: {
						coords: coordsOf(office),
						markerIcon: {
							...markerIcon,
							iconKey: location_checkIn.buildIconKey(location_checkIn.MarkerType.OFFICE, iconData)
						},
						markerType: location_checkIn.MarkerType.OFFICE,
						officeId: office.id,
						...('avatarUrl' in iconData ? {
							avatarUrl: iconData.avatarUrl
						} : {}),
						name: iconData.name,
						live: iconData.live,
						...(appear ? {
							appear
						} : {})
					}
				});
			});
			return markers;
		}
		#createOfficeIconData(office) {
			const isListAvailable = office.isEmployeeListAvailable === true;
			const avatarUrl = this.#firstPhotoUrl(office);
			return {
				officeId: office.id,
				title: office.title,
				name: office.title,
				...(avatarUrl === null ? {} : {
					avatarUrl
				}),
				live: isListAvailable && this.#hasPresentEmployee(office.employees),
				assignedCount: office.assignedCount,
				isEmployeeListAvailable: isListAvailable,
				active: office.id === this.#selectedOfficeId || office.id === this.#focusedOfficeId,
				tremble: this.#trembleOrderOf(office.id),
				...(isListAvailable ? {
					employees: this.#createPlateFaces(office.employees)
				} : {
					assignedLabel: this.#createAssignedLabel(office.assignedCount)
				})
			};
		}
		#isTrembling() {
			return this.#visibleOfficeIds.size > 0 && this.#visibleOfficeIds.size <= location_checkIn.CLUSTER_MAX_SHOWCASE_MEMBERS;
		}
		#trembleOrderOf(officeId) {
			if (!this.#isTrembling()) {
				return null;
			}
			return [...this.#offices.keys()].filter(id => this.#visibleOfficeIds.has(id)).indexOf(officeId);
		}
		#applyTrembleSlot() {
			if (this.#isTrembling()) {
				main_core.Dom.style(this.#container, TREMBLE_SLOT_PROPERTY, `${location_checkIn.CI_TREMBLE_CYCLE_S / this.#visibleOfficeIds.size}s`);
			} else {
				main_core.Dom.style(this.#container, TREMBLE_SLOT_PROPERTY, null);
			}
		}
		#syncTrembleQueue() {
			this.#applyTrembleSlot();
			const shifted = [...this.#visibleOfficeIds].filter(officeId => this.#paintedTremble.has(officeId) && this.#paintedTremble.get(officeId) !== this.#trembleOrderOf(officeId));
			this.#repaintMarkers(shifted);
		}
		#firstPhotoUrl(office) {
			const [photo] = Array.isArray(office.photos) ? office.photos : [];
			return photo?.previewUrl || photo?.url || null;
		}
		#hasPresentEmployee(employees) {
			return Array.isArray(employees) && employees.some(employee => employee.presence === 'present');
		}
		#createPlateFaces(employees) {
			return (Array.isArray(employees) ? employees : []).slice(0, location_checkIn.OFFICE_PLATE_MAX_FACES).map(employee => ({
				id: employee.id,
				name: employee.name,
				avatarUrl: employee.avatar
			}));
		}
		#createAssignedLabel(assignedCount) {
			if (!main_core.Type.isNumber(assignedCount)) {
				return '';
			}
			return main_core.Loc.getMessagePlural('STAFFTRACK_OFFICES_MARKER_ASSIGNED', assignedCount, {
				'#COUNT#': String(assignedCount)
			}) ?? '';
		}
		#applyPlateVisibility(zoom) {
			if (!main_core.Type.isNumber(zoom)) {
				return;
			}
			const hadPlate = !main_core.Dom.hasClass(this.#container, NO_PLATE_CLASS);
			const hasPlate = !this.#routeMode && zoom >= location_checkIn.PLATE_MIN_ZOOM;
			if (hasPlate) {
				main_core.Dom.removeClass(this.#container, NO_PLATE_CLASS);
			} else {
				main_core.Dom.addClass(this.#container, NO_PLATE_CLASS);
			}
			if (hadPlate !== hasPlate) {
				this.#onPlateVisibilityChange?.();
			}
		}
		#showListLoadError() {
			if (this.#listErrorShown) {
				return;
			}
			this.#listErrorShown = true;
			ui_notification.Center.notify({
				id: LIST_ERROR_BALLOON_ID,
				content: main_core.Loc.getMessage('STAFFTRACK_OFFICES_LIST_LOAD_ERROR') ?? '',
				testId: LIST_ERROR_BALLOON_ID,
				useAirDesign: true
			});
		}
	}

	const MODULE_ID = 'stafftrack';
	const OFFICE_COMMANDS = ['office_add', 'office_update', 'office_access_update'];
	const OFFICE_DELETE_COMMAND = 'office_delete';
	const pageClient = () => globalThis.BX?.PULL ?? null;
	function officeIdOf$1(params) {
		const officeId = Number(params?.officeId);
		return Number.isInteger(officeId) && officeId > 0 ? officeId : null;
	}
	class OfficePush {
		#onOfficeChanged;
		#onOfficeDeleted;
		#unsubscribes = [];
		constructor(options) {
			this.#onOfficeChanged = options.onOfficeChanged;
			this.#onOfficeDeleted = options.onOfficeDeleted ?? null;
			const client = options.client === undefined ? pageClient() : options.client;
			if (client === null) {
				return;
			}
			this.#unsubscribes = OFFICE_COMMANDS.map(command => client.subscribe({
				moduleId: MODULE_ID,
				command,
				callback: this.#handlePush
			}));
			if (this.#onOfficeDeleted !== null) {
				this.#unsubscribes.push(client.subscribe({
					moduleId: MODULE_ID,
					command: OFFICE_DELETE_COMMAND,
					callback: this.#handleDeletePush
				}));
			}
		}
		destroy() {
			this.#unsubscribes.forEach(unsubscribe => unsubscribe());
			this.#unsubscribes = [];
		}
		#handlePush = params => {
			const officeId = officeIdOf$1(params);
			if (officeId !== null) {
				this.#onOfficeChanged(officeId);
			}
		};
		#handleDeletePush = params => {
			const officeId = officeIdOf$1(params);
			if (officeId !== null) {
				this.#onOfficeDeleted?.(officeId);
			}
		};
	}

	const MIN_QUERY_LENGTH = 3;
	function normalizeQuery(query) {
		return query.trim().replaceAll(/\s+/g, ' ');
	}
	function toComparable(text) {
		return text.toLocaleLowerCase().replaceAll('ё', 'е');
	}
	function matchesOffice(office, query) {
		const words = toComparable(normalizeQuery(query)).split(' ').filter(Boolean);
		if (words.length === 0) {
			return false;
		}
		const haystack = toComparable(`${office.title} ${office.address.value}`);
		return words.every(word => haystack.includes(word));
	}

	function officeIdOf(item) {
		return item.type === 'office' ? item.office.id : item.office?.id ?? null;
	}
	function resolveItem(item, notifyError) {
		const officeId = officeIdOf(item);
		if (officeId === null) {
			return {
				kind: 'empty',
				reason: 'no_office'
			};
		}
		return {
			kind: 'single',
			officeId,
			pinned: item.type === 'employee' ? item.employee : null,
			notifyError
		};
	}
	function resolveListItem(item, officeIds) {
		const view = resolveItem(item, false);
		return view.kind === 'single' ? {
			...view,
			visibleOfficeIds: officeIds
		} : view;
	}
	function resolveSearch(offices, query, employees) {
		const normalizedQuery = normalizeQuery(query);
		if (normalizedQuery.length < MIN_QUERY_LENGTH) {
			return {
				kind: 'all'
			};
		}
		const items = [...offices.filter(office => matchesOffice(office, normalizedQuery)).map(office => ({
			type: 'office',
			office
		})), ...(employees?.employees ?? []).map(({
			employee,
			office
		}) => ({
			type: 'employee',
			employee,
			office
		}))];
		const notifyError = employees === null;
		if (items.length === 0) {
			if (notifyError) {
				return {
					kind: 'unchanged',
					notifyError
				};
			}
			return {
				kind: 'empty',
				reason: employees.hasDismissed ? 'dismissed' : 'none'
			};
		}
		if (items.every(item => officeIdOf(item) === null)) {
			return {
				kind: 'empty',
				reason: 'no_office'
			};
		}
		if (items.length === 1) {
			return resolveItem(items[0], notifyError);
		}
		return {
			kind: 'list',
			officeIds: [...new Set(items.map(item => officeIdOf(item)).filter(id => id !== null))],
			items,
			notifyError
		};
	}

	const DIALOG_EXTENSION = 'ui.system.dialog';
	const OFFICE_SELECTOR_EXTENSION = 'stafftrack.office-selector';
	const DIALOG_WIDTH = 500;
	const STAFF_TEST_ID = 'stafftrack-offices-delete-staff';
	const IRREVERSIBLE_TEST_ID = 'stafftrack-offices-delete-irreversible';
	const CONFIRM_TEST_ID = 'stafftrack-offices-delete-confirm';
	const CANCEL_TEST_ID = 'stafftrack-offices-delete-cancel';
	const TRANSFER_TEST_ID = 'stafftrack-offices-delete-transfer';
	const ERROR_BALLOON_ID = 'stafftrack-offices-delete-error';
	const TARGET_GONE_BALLOON_ID = 'stafftrack-offices-delete-target-gone';
	const INVALID_TARGET_BALLOON_ID = 'stafftrack-offices-delete-invalid-target';
	const SELECTOR_ERROR_BALLOON_ID = 'stafftrack-offices-delete-selector-error';
	async function loadDeleteWindow() {
		const {
			Dialog
		} = await main_core.Runtime.loadExtension(DIALOG_EXTENSION);
		return Dialog;
	}
	function preloadDeleteWindow() {
		void loadDeleteWindow().catch(() => null);
	}
	async function openOfficeSelector({
		signal,
		...request
	}) {
		const extension = await main_core.Runtime.loadExtension(OFFICE_SELECTOR_EXTENSION);
		const {
			OfficeSelector
		} = extension;
		if (!main_core.Type.isFunction(OfficeSelector)) {
			throw new TypeError(`${OFFICE_SELECTOR_EXTENSION} has no OfficeSelector`);
		}
		if (signal.aborted) {
			return null;
		}
		const selector = new OfficeSelector();
		main_core.Event.bindOnce(signal, 'abort', () => selector.close());
		return selector.choose(request).catch(() => null);
	}
	function findWindowFrame(content, button) {
		let frame = content.parentElement;
		while (frame !== null && !frame.contains(button)) {
			frame = frame.parentElement;
		}
		return frame;
	}
	function createButton(textKey, style, testId, onClick) {
		const buttonOptions = {
			useAirDesign: true,
			text: main_core.Loc.getMessage(textKey) ?? '',
			style,
			size: ui_buttons.ButtonSize.LARGE,
			dataset: {
				testid: testId
			}
		};
		const button = new ui_buttons.Button(buttonOptions);
		main_core.Event.bind(button.getContainer(), 'click', onClick);
		return button;
	}
	class OfficeDeleteDialog {
		#office;
		#onOutcome;
		#onClose;
		#api;
		#openSelector;
		#loadDialog;
		#window = null;
		#isCloseRequested = false;
		#isCloseDeferred = false;
		#target = null;
		#isDeleting = false;
		#selection = null;
		#content = null;
		#staffLine = null;
		#confirmButton = null;
		#cancelButton = null;
		#focusTrap = null;
		constructor(options) {
			this.#office = options.office;
			this.#onOutcome = options.onOutcome;
			this.#onClose = options.onClose ?? null;
			this.#api = options.api ?? officeApi;
			this.#openSelector = options.openSelector ?? openOfficeSelector;
			this.#loadDialog = options.loadDialog ?? loadDeleteWindow;
		}
		getOfficeId() {
			return this.#office.id;
		}
		isDeleting() {
			return this.#isDeleting;
		}
		async show() {
			if (this.#window !== null) {
				return true;
			}
			this.#isCloseRequested = false;
			const DeleteWindowConstructor = await this.#loadDialog().catch(() => null);
			if (!main_core.Type.isFunction(DeleteWindowConstructor)) {
				return false;
			}
			if (this.#isCloseRequested || this.#window !== null) {
				return true;
			}
			const needsFocusTrap = !main_popup.Popup.shouldUseFocusTrapByDefault();
			this.#window = this.#createWindow(DeleteWindowConstructor, needsFocusTrap);
			this.#window.show();
			return true;
		}
		close() {
			this.#isCloseRequested = true;
			this.#window?.hide();
		}
		#createWindow(DeleteWindowConstructor, needsFocusTrap) {
			this.#confirmButton = createButton('STAFFTRACK_OFFICES_DELETE_CONFIRM', ui_buttons.AirButtonStyle.FILLED_ALERT, CONFIRM_TEST_ID, this.#handleConfirmClick);
			this.#cancelButton = createButton('STAFFTRACK_OFFICES_DELETE_CANCEL', ui_buttons.AirButtonStyle.PLAIN, CANCEL_TEST_ID, () => this.close());
			const hasStaff = this.#office.assignedCount > 0;
			const transferButtons = hasStaff ? [this.#createTransferButton()] : [];
			this.#content = this.#renderContent(hasStaff);
			const deleteWindow = new DeleteWindowConstructor({
				title: main_core.Loc.getMessage('STAFFTRACK_OFFICES_DELETE_TITLE', {
					'#TITLE#': this.#office.title
				}) ?? '',
				content: this.#content,
				leftButtons: [this.#confirmButton, this.#cancelButton],
				rightButtons: transferButtons,
				hasOverlay: true,
				width: DIALOG_WIDTH
			});
			if (needsFocusTrap) {
				deleteWindow.subscribeOnce('onAfterShow', () => {
					if (this.#window === deleteWindow) {
						this.#trapFocus();
					}
				});
			}
			deleteWindow.subscribeOnce('onHide', () => {
				this.#window = null;
				this.#releaseFocus();
				this.#selection?.abort();
				this.#selection = null;
			});
			deleteWindow.subscribeOnce('onAfterHide', () => {
				if (this.#isDeleting) {
					this.#isCloseDeferred = true;
					return;
				}
				this.#onClose?.();
			});
			return deleteWindow;
		}
		#trapFocus() {
			const cancelNode = this.#cancelButton?.getContainer() ?? null;
			const frame = this.#content === null || cancelNode === null ? null : findWindowFrame(this.#content, cancelNode);
			if (frame === null) {
				return;
			}
			this.#focusTrap = new ui_a11y.FocusTrap(frame, {
				initialFocus: () => cancelNode,
				restoreFocus: false,
				isolateOutside: true
			});
			this.#focusTrap.activate();
		}
		#releaseFocus() {
			this.#focusTrap?.destroy();
			this.#focusTrap = null;
		}
		#createTransferButton() {
			const transferButton = createButton('STAFFTRACK_OFFICES_DELETE_TRANSFER', ui_buttons.AirButtonStyle.OUTLINE, TRANSFER_TEST_ID, () => {
				void this.#chooseTarget(transferButton.getContainer());
			});
			return transferButton;
		}
		#renderContent(hasStaff) {
			this.#staffLine = hasStaff ? main_core.Tag.render`<div data-testid="${STAFF_TEST_ID}">${main_core.Text.encode(this.#describeStaff())}</div>` : null;
			return main_core.Tag.render`
			<div>
				${this.#staffLine}
				<div data-testid="${IRREVERSIBLE_TEST_ID}">
					${main_core.Text.encode(main_core.Loc.getMessage('STAFFTRACK_OFFICES_DELETE_IRREVERSIBLE') ?? '')}
				</div>
			</div>
		`;
		}
		#describeStaff() {
			const count = this.#office.assignedCount;
			if (this.#target === null) {
				return main_core.Loc.getMessagePlural('STAFFTRACK_OFFICES_DELETE_STAFF_LEFT', count, {
					'#COUNT#': String(count)
				}) ?? '';
			}
			return main_core.Loc.getMessagePlural('STAFFTRACK_OFFICES_DELETE_STAFF_MOVED', count, {
				'#COUNT#': String(count),
				'#TARGET#': this.#target.title
			}) ?? '';
		}
		#setTarget(target) {
			this.#target = target;
			if (this.#staffLine !== null) {
				this.#staffLine.textContent = this.#describeStaff();
			}
		}
		async #chooseTarget(targetNode) {
			if (this.#selection !== null || this.#isDeleting) {
				return;
			}
			const selection = new AbortController();
			this.#selection = selection;
			const officeId = this.#office.id;
			const offices = await this.#openSelector({
				excludedIds: [officeId],
				selectedIds: this.#target === null ? [] : [this.#target.id],
				targetNode,
				signal: selection.signal
			}).catch(() => {
				if (!selection.signal.aborted) {
					this.#notify(SELECTOR_ERROR_BALLOON_ID, 'STAFFTRACK_OFFICES_DELETE_SELECTOR_LOAD_ERROR');
				}
				return null;
			});
			if (this.#selection === selection) {
				this.#selection = null;
			}
			if (offices === null || selection.signal.aborted) {
				return;
			}
			this.#setTarget(offices.find(office => office.id !== officeId) ?? null);
		}
		#handleConfirmClick = () => {
			if (this.#isDeleting || this.#selection !== null) {
				return;
			}
			void this.#delete();
		};
		async #delete() {
			const officeId = this.#office.id;
			const target = this.#target;
			this.#isDeleting = true;
			this.#confirmButton?.setWaiting(true);
			const result = await this.#api.deleteOffice(officeId, target?.id ?? 0);
			const isDeletedUnanswered = result.kind === 'unknown' && (await this.#api.getOffice(officeId)).kind === 'notFound';
			this.#isDeleting = false;
			this.#confirmButton?.setWaiting(false);
			if (isDeletedUnanswered) {
				this.#finish({
					kind: 'deleted',
					officeId,
					target,
					movedCount: null
				});
			} else {
				this.#applyResult(result, target);
			}
			if (this.#isCloseDeferred) {
				this.#isCloseDeferred = false;
				this.#onClose?.();
			}
		}
		#applyResult(result, target) {
			const officeId = this.#office.id;
			switch (result.kind) {
				case 'deleted':
					this.#finish({
						kind: 'deleted',
						officeId,
						target: result.targetOfficeId === null ? null : target,
						movedCount: result.movedCount
					});
					break;
				case 'notFound':
					this.#finish({
						kind: 'gone',
						officeId
					});
					break;
				case 'accessDenied':
					this.#finish({
						kind: 'denied',
						officeId
					});
					break;
				case 'targetNotFound':
					this.#setTarget(null);
					this.#notifyRefusal(TARGET_GONE_BALLOON_ID, 'STAFFTRACK_OFFICES_DELETE_TARGET_GONE');
					if (target !== null) {
						this.#onOutcome({
							kind: 'targetGone',
							officeId,
							targetOfficeId: target.id
						});
					}
					break;
				case 'invalidTarget':
					this.#setTarget(null);
					this.#notifyRefusal(INVALID_TARGET_BALLOON_ID, 'STAFFTRACK_OFFICES_DELETE_INVALID_TARGET');
					break;
				default:
					this.#notify(ERROR_BALLOON_ID, 'STAFFTRACK_OFFICES_DELETE_ERROR');
			}
		}
		#notifyRefusal(id, messageId) {
			if (this.#window === null) {
				this.#notify(ERROR_BALLOON_ID, 'STAFFTRACK_OFFICES_DELETE_ERROR');
				return;
			}
			this.#notify(id, messageId);
		}
		#finish(outcome) {
			this.#onOutcome(outcome);
			this.close();
		}
		#notify(id, messageId) {
			ui_notification.Center.notify({
				id,
				content: main_core.Loc.getMessage(messageId) ?? '',
				testId: id,
				useAirDesign: true
			});
		}
	}

	function clampCardPosition(position, size, bounds) {
		return {
			left: clamp(position.left, bounds.left, bounds.right - size.width),
			top: clamp(position.top, bounds.top, bounds.bottom - size.height)
		};
	}
	function getCardClipInsets(position, size, bounds) {
		return {
			top: bounds.top - position.top,
			right: position.left + size.width - bounds.right,
			bottom: position.top + size.height - bounds.bottom,
			left: bounds.left - position.left
		};
	}
	function clamp(value, min, max) {
		return Math.max(min, Math.min(value, max));
	}

	const ADDRESS_TEST_ID = 'stafftrack-offices-detail-address';
	const ICON_SIZE$1 = 16;
	const ICON_COLOR = 'var(--ui-color-base-white-fixed)';
	function createOfficeAddress(address, routeButton) {
		const value = main_core.Type.isStringFilled(address.value) ? main_core.Tag.render`<div class="stafftrack-offices-detail__address-value">${main_core.Text.encode(address.value)}</div>` : null;
		return main_core.Tag.render`
		<div class="stafftrack-offices-detail__address" data-testid="${ADDRESS_TEST_ID}">
			<div class="stafftrack-offices-detail__address-row">
				<div class="stafftrack-offices-detail__address-icon">
					${new ui_iconSet_api_core.Icon({
		icon: ui_iconSet_api_core.Solid.LOCATION,
		size: ICON_SIZE$1,
		color: ICON_COLOR
	}).render()}
				</div>
				${value}
			</div>
			${routeButton}
		</div>
	`;
	}

	const DELETE_BUTTON_TEST_ID = 'stafftrack-offices-detail-delete';
	function createOfficeDeleteButton(onClick) {
		const buttonOptions = {
			useAirDesign: true,
			text: main_core.Loc.getMessage('STAFFTRACK_OFFICES_DETAIL_DELETE') ?? '',
			icon: ui_iconSet_api_core.Outline.TRASHCAN,
			style: ui_buttons.AirButtonStyle.FILLED_WHITE,
			size: ui_buttons.ButtonSize.EXTRA_SMALL,
			dataset: {
				testid: DELETE_BUTTON_TEST_ID
			}
		};
		const button = new ui_buttons.Button(buttonOptions).setCollapsed(true);
		main_core.Event.bind(button.getContainer(), 'click', onClick);
		return button.render();
	}

	const EDIT_BUTTON_TEST_ID = 'stafftrack-offices-detail-edit';
	function createOfficeEditButton(onClick) {
		const buttonOptions = {
			useAirDesign: true,
			text: main_core.Loc.getMessage('STAFFTRACK_OFFICES_DETAIL_EDIT') ?? '',
			icon: ui_iconSet_api_core.Outline.EDIT_M,
			style: ui_buttons.AirButtonStyle.FILLED_WHITE,
			size: ui_buttons.ButtonSize.EXTRA_SMALL,
			dataset: {
				testid: EDIT_BUTTON_TEST_ID
			}
		};
		const button = new ui_buttons.Button(buttonOptions).setCollapsed(true);
		main_core.Event.bind(button.getContainer(), 'click', onClick);
		return button.render();
	}

	const EMPLOYEES_TEST_ID = 'stafftrack-offices-detail-employees';
	const LOAD_MORE_TEST_ID = 'stafftrack-offices-detail-employees-more';
	const SKELETON_NAME_WIDTH = 160;
	const SKELETON_NAME_HEIGHT = 14;
	const SKELETON_RADIUS = 4;
	const EMPLOYEE_TEST_ID = 'stafftrack-offices-detail-employee';
	const EMPLOYEE_NAME_TEST_ID = 'stafftrack-offices-detail-employee-name';
	const PRESENCE_TEST_ID = 'stafftrack-offices-detail-presence';
	const AVATAR_SIZE = 28;
	const EXTENSION_NAME = 'stafftrack.offices';
	const PATH_TO_USER_SETTING = 'pathToUser';
	const USER_ID_PLACEHOLDER = '#USER_ID#';
	const OPEN_KEYS = new Set(['Enter', ' ', 'Spacebar']);
	const PRESENCE_MESSAGE_ID = Object.freeze({
		present: 'STAFFTRACK_OFFICES_DETAIL_PRESENCE_PRESENT',
		absent: 'STAFFTRACK_OFFICES_DETAIL_PRESENCE_ABSENT',
		unknown: 'STAFFTRACK_OFFICES_DETAIL_PRESENCE_UNKNOWN'
	});
	function getPresenceText(presence) {
		const messageId = presence === null ? undefined : PRESENCE_MESSAGE_ID[presence];
		return messageId === undefined ? '' : main_core.Loc.getMessage(messageId) ?? '';
	}
	function renderPresence(presence) {
		const text = getPresenceText(presence);
		if (text === '') {
			return null;
		}
		const modifier = presence === 'present' ? ' --present' : '';
		return main_core.Tag.render`
		<div class="stafftrack-offices-detail__presence${modifier}" data-testid="${PRESENCE_TEST_ID}">
			${text}
		</div>
	`;
	}
	function getPathToUser() {
		const pathToUser = main_core.Extension.getSettings(EXTENSION_NAME).get(PATH_TO_USER_SETTING);
		return main_core.Type.isStringFilled(pathToUser) ? pathToUser : '';
	}
	function getProfileUrl(pathToUser, employeeId) {
		if (pathToUser === '' || !Number.isInteger(employeeId) || employeeId <= 0) {
			return '';
		}
		return pathToUser.replaceAll(USER_ID_PLACEHOLDER, String(employeeId));
	}
	function bindProfileOpening(row, employee, pathToUser) {
		const profileUrl = getProfileUrl(pathToUser, employee.id);
		if (profileUrl === '') {
			return;
		}
		const label = [employee.name, getPresenceText(employee.presence)].filter(part => part !== '').join(', ');
		const openProfile = () => {
			main_sidepanel.SidePanel.Instance.open(profileUrl);
		};
		main_core.Dom.addClass(row, '--interactive');
		main_core.Dom.attr(row, {
			role: 'button',
			tabindex: '0',
			'aria-label': label
		});
		main_core.Event.bind(row, 'click', openProfile);
		main_core.Event.bind(row, 'keydown', event => {
			if (!OPEN_KEYS.has(event.key)) {
				return;
			}
			event.preventDefault();
			openProfile();
		});
	}
	function renderEmployee(employee, pathToUser) {
		const avatar = new ui_avatar.AvatarRound({
			userName: employee.name,
			userpicPath: main_core.Type.isStringFilled(employee.avatar) ? employee.avatar : undefined,
			size: AVATAR_SIZE
		});
		const row = main_core.Tag.render`
		<div class="stafftrack-offices-detail__employee" data-testid="${EMPLOYEE_TEST_ID}">
			${avatar.getContainer()}
			<div
				class="stafftrack-offices-detail__employee-name"
				data-testid="${EMPLOYEE_NAME_TEST_ID}"
			>${main_core.Text.encode(employee.name)}</div>
			${renderPresence(employee.presence)}
		</div>
	`;
		bindProfileOpening(row, employee, pathToUser);
		return row;
	}
	function namedOnly(employees) {
		return (Array.isArray(employees) ? employees : []).filter(employee => main_core.Type.isStringFilled(employee?.name));
	}
	function lastUserId(employees) {
		return employees.reduce((last, employee) => Math.max(last, employee.id), 0);
	}
	function renderLoadMore() {
		return main_core.Tag.render`
		<div class="stafftrack-offices-detail__employee --loading" data-testid="${LOAD_MORE_TEST_ID}" aria-busy="true">
			${ui_system_skeleton.Circle(AVATAR_SIZE)}
			${ui_system_skeleton.Line(SKELETON_NAME_WIDTH, SKELETON_NAME_HEIGHT, SKELETON_RADIUS)}
		</div>
	`;
	}
	class OfficeEmployeesPaging {
		#loadMore;
		#pathToUser;
		#afterUserId;
		#hasMore = true;
		#isLoading = false;
		#isStopped = false;
		#sentinel;
		#observer;
		constructor(list, employees, loadMore, pathToUser, signal) {
			this.#loadMore = loadMore;
			this.#pathToUser = pathToUser;
			this.#afterUserId = lastUserId(employees);
			this.#sentinel = renderLoadMore();
			main_core.Dom.append(this.#sentinel, list);
			this.#observer = new IntersectionObserver(this.#handleIntersection, {
				root: list
			});
			this.#observer.observe(this.#sentinel);
			if (signal?.aborted) {
				this.#stop();
			} else if (signal) {
				main_core.Event.bindOnce(signal, 'abort', this.#stop);
			}
		}
		#stop = () => {
			this.#isStopped = true;
			this.#observer.disconnect();
		};
		#handleIntersection = records => {
			if (records.some(record => record.isIntersecting)) {
				void this.#loadPage();
			}
		};
		async #loadPage() {
			if (this.#isLoading || !this.#hasMore || this.#isStopped) {
				return;
			}
			this.#isLoading = true;
			const page = await this.#loadMore(this.#afterUserId);
			this.#isLoading = false;
			if (page === null || this.#isStopped) {
				return;
			}
			const rows = namedOnly(page.employees);
			rows.forEach(employee => main_core.Dom.insertBefore(renderEmployee(employee, this.#pathToUser), this.#sentinel));
			this.#afterUserId = Math.max(page.nextAfterUserId, lastUserId(rows), this.#afterUserId);
			this.#hasMore = page.hasMore;
			if (this.#hasMore) {
				this.#observer.unobserve(this.#sentinel);
				this.#observer.observe(this.#sentinel);
			} else {
				this.#finish();
			}
		}
		#finish() {
			this.#stop();
			main_core.Dom.remove(this.#sentinel);
		}
	}
	function createOfficeEmployees(employees, options = {}) {
		const rows = namedOnly(employees);
		if (rows.length === 0) {
			return null;
		}
		const pathToUser = getPathToUser();
		const list = main_core.Tag.render`
		<div class="stafftrack-offices-detail__employees" data-testid="${EMPLOYEES_TEST_ID}">
			${rows.map(employee => renderEmployee(employee, pathToUser))}
		</div>
	`;
		if (options.hasMore === true && main_core.Type.isFunction(options.loadMore)) {
			new OfficeEmployeesPaging(list, rows, options.loadMore, pathToUser, options.signal ?? null);
		}
		return list;
	}

	const HEADER_TEST_ID = 'stafftrack-offices-detail-header';
	const TITLE_TEST_ID = 'stafftrack-offices-detail-title';
	const WORKING_HOURS_TEST_ID = 'stafftrack-offices-detail-working-hours';
	function renderWorkingHours(workingHours) {
		if (!workingHours || !main_core.Type.isStringFilled(workingHours.from) || !main_core.Type.isStringFilled(workingHours.to)) {
			return null;
		}
		const label = main_core.Loc.getMessage('STAFFTRACK_OFFICES_DETAIL_WORKING_HOURS', {
			'#FROM#': main_core.Text.encode(workingHours.from),
			'#TO#': main_core.Text.encode(workingHours.to)
		}) ?? '';
		return main_core.Tag.render`
		<div class="stafftrack-offices-detail__working-hours" data-testid="${WORKING_HOURS_TEST_ID}">
			${label}
		</div>
	`;
	}
	function createOfficeHeader(office) {
		return main_core.Tag.render`
		<div class="stafftrack-offices-detail__header" data-testid="${HEADER_TEST_ID}">
			<div class="stafftrack-offices-detail__title" data-testid="${TITLE_TEST_ID}">
				${main_core.Text.encode(office.title)}
			</div>
			${renderWorkingHours(office.workingHours)}
		</div>
	`;
	}

	const NO_ACCESS_TEST_ID = 'stafftrack-offices-detail-no-access';
	const REQUEST_BUTTON_TEST_ID = 'stafftrack-offices-detail-access-request';
	const ACCESS_STATUS_TEST_ID = 'stafftrack-offices-detail-access-status';
	const REQUEST_ERROR_BALLOON_ID = 'stafftrack-offices-detail-access-request-error';
	const STATUS_MESSAGES = {
		pending: 'STAFFTRACK_OFFICES_DETAIL_ACCESS_PENDING',
		rejected: 'STAFFTRACK_OFFICES_DETAIL_ACCESS_REJECTED'
	};
	class OfficeNoAccess {
		#container;
		#requestButton = null;
		#onRequest;
		constructor(options) {
			this.#onRequest = options.onRequest;
			const statusText = this.#getStatusText(options.status);
			this.#container = main_core.Tag.render`
			<div class="stafftrack-offices-detail__no-access" data-testid="${NO_ACCESS_TEST_ID}">
				<div class="stafftrack-offices-detail__no-access-text">
					${main_core.Loc.getMessage('STAFFTRACK_OFFICES_DETAIL_NO_ACCESS_EXPLANATION') ?? ''}
				</div>
				${this.#renderStatus(options.status, statusText)}
				${options.status === 'pending' ? null : this.#renderRequestButton()}
			</div>
		`;
			if (statusText !== null) {
				ui_a11y.LiveAnnouncer.announce(statusText);
			}
		}
		getContainer() {
			return this.#container;
		}
		#getStatusText(status) {
			const messageId = STATUS_MESSAGES[status];
			return messageId === undefined ? null : main_core.Loc.getMessage(messageId) ?? '';
		}
		#renderStatus(status, text) {
			if (text === null) {
				return null;
			}
			return main_core.Tag.render`
			<div class="stafftrack-offices-detail__access-status --${status}" data-testid="${ACCESS_STATUS_TEST_ID}">
				${text}
			</div>
		`;
		}
		#renderRequestButton() {
			const buttonOptions = {
				useAirDesign: true,
				text: main_core.Loc.getMessage('STAFFTRACK_OFFICES_DETAIL_ACCESS_REQUEST') ?? '',
				style: ui_buttons.AirButtonStyle.OUTLINE,
				size: ui_buttons.ButtonSize.MEDIUM,
				wide: true,
				dataset: {
					testid: REQUEST_BUTTON_TEST_ID
				}
			};
			this.#requestButton = new ui_buttons.Button(buttonOptions);
			main_core.Event.bind(this.#requestButton.getContainer(), 'click', this.#handleRequestClick);
			return this.#requestButton.render();
		}
		#handleRequestClick = async () => {
			const button = this.#requestButton;
			if (button === null || button.isWaiting()) {
				return;
			}
			const hadFocus = this.#keepFocusInsideCard(button);
			button.setWaiting(true);
			const isSent = await this.#onRequest().catch(() => false);
			if (isSent) {
				return;
			}
			button.setWaiting(false);
			if (hadFocus && document.activeElement === this.#container) {
				button.getContainer().focus();
			}
			ui_notification.Center.notify({
				id: REQUEST_ERROR_BALLOON_ID,
				content: main_core.Loc.getMessage('STAFFTRACK_OFFICES_DETAIL_ACCESS_REQUEST_ERROR') ?? '',
				testId: REQUEST_ERROR_BALLOON_ID,
				useAirDesign: true
			});
		};
		#keepFocusInsideCard(button) {
			if (document.activeElement !== button.getContainer()) {
				return false;
			}
			main_core.Dom.attr(this.#container, 'tabindex', '-1');
			this.#container.focus();
			return true;
		}
	}

	const PHOTOS_TEST_ID = 'stafftrack-offices-detail-photos';
	const EMPTY_TEST_ID = 'stafftrack-offices-detail-photos-empty';
	const COUNTER_TEST_ID = 'stafftrack-offices-detail-photos-counter';
	const BAR_TEST_ID = 'stafftrack-offices-detail-photos-bar';
	const SLIDE_TEST_ID = 'stafftrack-offices-detail-photos-slide';
	const TRACK_TEST_ID = 'stafftrack-offices-detail-photos-track';
	const PREV_ZONE_TEST_ID = 'stafftrack-offices-detail-photos-prev';
	const NEXT_ZONE_TEST_ID = 'stafftrack-offices-detail-photos-next';
	const SLIDE_DURATION_MS = 7000;
	const DURATION_PROPERTY = '--stafftrack-offices-photos-duration';
	const ACTIVE_CLASS = '--active';
	const RUNNING_CLASS = '--running';
	const PAUSED_CLASS = '--paused';
	const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
	const ICON_SIZE = 16;
	const EMPTY_ICON_SIZE = 28;
	const COUNTER_ICON_COLOR = 'var(--ui-color-design-filled-black-content-icon)';
	const EMPTY_ICON_COLOR = 'var(--ui-color-base-4)';
	function forceReflow(element) {
		void element.offsetWidth;
	}
	function isMotionReduced() {
		return typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_MOTION_QUERY).matches;
	}
	class OfficePhotos {
		#photos;
		#container;
		#track = null;
		#bars = [];
		#activeIndex = 0;
		#timerId = null;
		#timerStartedAt = 0;
		#timeLeftMs = SLIDE_DURATION_MS;
		#pausedByPointer = false;
		#pausedByFocus = false;
		constructor(photos) {
			this.#photos = (Array.isArray(photos) ? photos : []).filter(photo => main_core.Type.isStringFilled(photo?.url));
			this.#container = this.#photos.length === 0 ? this.#renderEmpty() : this.#renderCarousel();
		}
		getContainer() {
			return this.#container;
		}
		activate() {
			if (this.#track === null) {
				return;
			}
			this.#showSlide(0);
		}
		destroy() {
			this.#stopTimer();
		}
		#showSlide(index) {
			this.#activeIndex = index;
			main_core.Dom.style(this.#track, 'transform', `translateX(-${index * 100}%)`);
			this.#restartIndicator();
			this.#restartTimer();
		}
		#showNeighbour(step) {
			const count = this.#photos.length;
			this.#showSlide((this.#activeIndex + step + count) % count);
		}
		#restartTimer() {
			this.#stopTimer();
			if (this.#photos.length < 2 || isMotionReduced()) {
				return;
			}
			this.#timeLeftMs = SLIDE_DURATION_MS;
			if (!this.#isPaused()) {
				this.#startTimer();
			}
		}
		#isPaused() {
			return this.#pausedByPointer || this.#pausedByFocus;
		}
		#startTimer() {
			this.#timerStartedAt = Date.now();
			this.#timerId = setTimeout(() => this.#showNeighbour(1), this.#timeLeftMs);
		}
		#stopTimer() {
			if (this.#timerId !== null) {
				clearTimeout(this.#timerId);
				this.#timerId = null;
			}
		}
		#pauseByPointer = () => {
			this.#pausedByPointer = true;
			this.#pause();
		};
		#resumeByPointer = () => {
			this.#pausedByPointer = false;
			this.#resume();
		};
		#pauseByFocus = () => {
			this.#pausedByFocus = true;
			this.#pause();
		};
		#resumeByFocus = () => {
			this.#pausedByFocus = false;
			this.#resume();
		};
		#pause() {
			main_core.Dom.addClass(this.#container, PAUSED_CLASS);
			if (this.#timerId !== null) {
				this.#timeLeftMs = Math.max(0, this.#timeLeftMs - (Date.now() - this.#timerStartedAt));
				this.#stopTimer();
			}
		}
		#resume() {
			if (this.#isPaused()) {
				return;
			}
			main_core.Dom.removeClass(this.#container, PAUSED_CLASS);
			if (this.#timerId === null && this.#photos.length > 1 && !isMotionReduced()) {
				this.#startTimer();
			}
		}
		#restartIndicator() {
			this.#bars.forEach(bar => {
				main_core.Dom.removeClass(bar, ACTIVE_CLASS);
				main_core.Dom.removeClass(bar.firstElementChild, RUNNING_CLASS);
				main_core.Dom.attr(bar, 'aria-current', null);
			});
			const active = this.#bars[this.#activeIndex];
			if (active === undefined) {
				return;
			}
			const fill = active.firstElementChild;
			forceReflow(fill);
			main_core.Dom.addClass(active, ACTIVE_CLASS);
			main_core.Dom.addClass(fill, RUNNING_CLASS);
			main_core.Dom.attr(active, 'aria-current', 'true');
		}
		#handlePrevClick = () => {
			this.#showNeighbour(-1);
		};
		#handleNextClick = () => {
			this.#showNeighbour(1);
		};
		#renderCarousel() {
			this.#track = main_core.Tag.render`
			<div class="stafftrack-offices-detail__photos-track" data-testid="${TRACK_TEST_ID}">
				${this.#photos.map(photo => this.#renderSlide(photo))}
			</div>
		`;
			const container = main_core.Tag.render`
			<div class="stafftrack-offices-detail__photos" data-testid="${PHOTOS_TEST_ID}">
				${this.#track}
				${this.#renderZones()}
				${this.#renderBars()}
				${this.#renderCounter()}
			</div>
		`;
			main_core.Dom.style(container, DURATION_PROPERTY, `${SLIDE_DURATION_MS}ms`);
			if (this.#photos.length > 1) {
				main_core.Event.bind(container, 'mouseenter', this.#pauseByPointer);
				main_core.Event.bind(container, 'mouseleave', this.#resumeByPointer);
				main_core.Event.bind(container, 'focusin', this.#pauseByFocus);
				main_core.Event.bind(container, 'focusout', this.#resumeByFocus);
			}
			return container;
		}
		#renderSlide(photo) {
			return main_core.Tag.render`
			<img
				class="stafftrack-offices-detail__photo"
				data-testid="${SLIDE_TEST_ID}"
				src="${photo.previewUrl ?? photo.url}"
				alt=""
				loading="lazy"
			>
		`;
		}
		#renderZones() {
			if (this.#photos.length < 2) {
				return null;
			}
			const prev = this.#renderZone('--prev', PREV_ZONE_TEST_ID, 'STAFFTRACK_OFFICES_DETAIL_PHOTOS_PREV', this.#handlePrevClick);
			const next = this.#renderZone('--next', NEXT_ZONE_TEST_ID, 'STAFFTRACK_OFFICES_DETAIL_PHOTOS_NEXT', this.#handleNextClick);
			return main_core.Tag.render`
			<div class="stafftrack-offices-detail__photos-zones">${prev}${next}</div>
		`;
		}
		#renderZone(modifier, testId, phrase, onClick) {
			const zone = main_core.Tag.render`
			<button
				type="button"
				class="stafftrack-offices-detail__photos-zone ${modifier}"
				data-testid="${testId}"
				aria-label="${main_core.Loc.getMessage(phrase) ?? ''}"
			></button>
		`;
			main_core.Event.bind(zone, 'click', onClick);
			return zone;
		}
		#renderBars() {
			if (this.#photos.length < 2) {
				return null;
			}
			this.#bars = this.#photos.map((photo, index) => {
				const label = main_core.Loc.getMessage('STAFFTRACK_OFFICES_DETAIL_PHOTOS_GO_TO', {
					'#NUMBER#': String(index + 1)
				}) ?? '';
				const bar = main_core.Tag.render`
				<button
					type="button"
					class="stafftrack-offices-detail__photos-bar"
					data-testid="${BAR_TEST_ID}"
					aria-label="${label}"
				>
					<span class="stafftrack-offices-detail__photos-bar-fill"></span>
				</button>
			`;
				main_core.Event.bind(bar, 'click', () => this.#showSlide(index));
				return bar;
			});
			return main_core.Tag.render`
			<div class="stafftrack-offices-detail__photos-bars">${this.#bars}</div>
		`;
		}
		#renderCounter() {
			const label = main_core.Loc.getMessage('STAFFTRACK_OFFICES_DETAIL_PHOTOS_COUNT', {
				'#COUNT#': String(this.#photos.length)
			}) ?? '';
			return main_core.Tag.render`
			<div
				class="stafftrack-offices-detail__photos-counter"
				data-testid="${COUNTER_TEST_ID}"
				role="img"
				aria-label="${label}"
			>
				${new ui_iconSet_api_core.Icon({
			icon: ui_iconSet_api_core.Solid.CAMERA,
			size: ICON_SIZE,
			color: COUNTER_ICON_COLOR
		}).render()}
				<span>${String(this.#photos.length)}</span>
			</div>
		`;
		}
		#renderEmpty() {
			return main_core.Tag.render`
			<div class="stafftrack-offices-detail__photos --empty" data-testid="${EMPTY_TEST_ID}">
				${new ui_iconSet_api_core.Icon({
			icon: ui_iconSet_api_core.Solid.CAMERA,
			size: EMPTY_ICON_SIZE,
			color: EMPTY_ICON_COLOR
		}).render()}
				<span>${main_core.Loc.getMessage('STAFFTRACK_OFFICES_DETAIL_PHOTOS_EMPTY') ?? ''}</span>
			</div>
		`;
		}
	}

	function readRouteEnvironment() {
		return {
			languageId: main_core.Loc.getMessage('LANGUAGE_ID') ?? '',
			isAppleDevice: main_core.Browser.isMac() || main_core.Browser.isIPad() || main_core.Browser.isIPhone()
		};
	}

	const CIS_LANGUAGES = new Set(['ru', 'kz', 'by']);
	const ROUTE_URL_BUILDERS = {
		yandex: (latitude, longitude) => `https://yandex.ru/maps/?rtext=~${latitude},${longitude}&rtt=auto`,
		google: (latitude, longitude) => `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`,
		apple: (latitude, longitude) => `https://maps.apple.com/?daddr=${latitude},${longitude}`
	};
	function getRouteServiceIds(environment) {
		if (CIS_LANGUAGES.has(environment.languageId.trim().toLowerCase())) {
			return ['yandex', 'google'];
		}
		return environment.isAppleDevice ? ['google', 'apple'] : ['google'];
	}
	function getRouteServices(environment, destination) {
		const latitude = String(destination.latitude);
		const longitude = String(destination.longitude);
		return getRouteServiceIds(environment).map(id => ({
			id,
			url: ROUTE_URL_BUILDERS[id](latitude, longitude)
		}));
	}

	const ROUTE_BUTTON_TEST_ID = 'stafftrack-offices-detail-route';
	const ROUTE_MENU_CLASS = 'stafftrack-offices-route-menu';
	const ROUTE_SERVICE_PHRASES = {
		yandex: 'STAFFTRACK_OFFICES_DETAIL_ROUTE_YANDEX',
		google: 'STAFFTRACK_OFFICES_DETAIL_ROUTE_GOOGLE',
		apple: 'STAFFTRACK_OFFICES_DETAIL_ROUTE_APPLE'
	};
	function openInNewTab(url) {
		window.open(url, '_blank', 'noopener');
	}
	class OfficeRouteButton {
		#options;
		#readEnvironment;
		#openUrl;
		#button = null;
		#menu = null;
		#menuSide = null;
		constructor(options) {
			this.#options = options;
			this.#readEnvironment = options.readEnvironment ?? readRouteEnvironment;
			this.#openUrl = options.openUrl ?? openInNewTab;
		}
		render() {
			if (this.#button === null) {
				const buttonOptions = {
					useAirDesign: true,
					text: main_core.Loc.getMessage('STAFFTRACK_OFFICES_DETAIL_ROUTE') ?? '',
					style: ui_buttons.AirButtonStyle.FILLED,
					size: ui_buttons.ButtonSize.SMALL,
					wide: true,
					dataset: {
						testid: ROUTE_BUTTON_TEST_ID
					}
				};
				this.#button = new ui_buttons.Button(buttonOptions);
				main_core.Event.bind(this.#button.getContainer(), 'click', this.#handleClick);
			}
			return this.#button.render();
		}
		adjustMenuPosition() {
			if (this.#menu?.getPopup()?.isShown()) {
				this.#menu.adjustPositionTree();
			}
		}
		destroy() {
			this.#dropMenu();
			if (this.#button !== null) {
				main_core.Event.unbind(this.#button.getContainer(), 'click', this.#handleClick);
				this.#button = null;
			}
		}
		#handleClick = event => {
			if (this.#menu?.getPopup()?.isShown()) {
				this.#menu.close();
				return;
			}
			const services = getRouteServices(this.#readEnvironment(), this.#options.destination);
			if (services.length === 1) {
				this.#openUrl(services[0].url);
				return;
			}
			this.#showMenu(event.currentTarget, services);
		};
		#showMenu(bindElement, services) {
			this.#dropMenu();
			const container = this.#options.getMenuContainer?.() ?? null;
			const menuOptions = {
				bindElement,
				targetContainer: container ?? undefined,
				className: ROUTE_MENU_CLASS,
				items: services.map(service => this.#createItem(service)),
				closeOnItemClick: true,
				autoHideHandler: event => {
					const target = event.target;
					return !bindElement.contains(target) && !menu.getPopup()?.getPopupContainer()?.contains(target);
				},
				events: {
					onShow: () => this.#options.onMenuToggle(true),
					onClose: () => this.#options.onMenuToggle(false),
					onBeforeAdjustPosition: event => {
						this.#placeMenu(event, bindElement, container);
					}
				}
			};
			const menu = new ui_system_menu.Menu(menuOptions);
			this.#menu = menu;
			menu.show(bindElement);
		}
		#placeMenu(event, bindElement, container) {
			const popupContainer = this.#menu?.getPopup()?.getPopupContainer();
			if (container === null || !popupContainer) {
				return;
			}
			const origin = container.getBoundingClientRect();
			const button = bindElement.getBoundingClientRect();
			const height = popupContainer.offsetHeight;
			if (this.#menuSide === null) {
				const fitsBelow = button.bottom + height <= origin.bottom;
				const fitsAbove = button.top - height >= origin.top;
				this.#menuSide = !fitsBelow && fitsAbove ? 'above' : 'below';
			}
			event.left = button.left - origin.left;
			event.top = this.#menuSide === 'below' ? button.bottom - origin.top : button.top - origin.top - height;
		}
		#createItem(service) {
			return {
				id: service.id,
				title: main_core.Loc.getMessage(ROUTE_SERVICE_PHRASES[service.id]) ?? '',
				dataset: {
					testid: `${ROUTE_BUTTON_TEST_ID}-${service.id}`
				},
				onClick: () => this.#openUrl(service.url)
			};
		}
		#dropMenu() {
			this.#menu?.destroy();
			this.#menu = null;
			this.#menuSide = null;
		}
	}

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
	const SKELETON_LINES = [[POPUP_WIDTH, 132, 12], [180, 20, 4], [240, 14, 4]];
	function getSliderEventEmitter() {
		return main_core.Page.getRootWindow().BX?.Event?.EventEmitter ?? main_core_events.EventEmitter;
	}
	function getSlider(event) {
		const [sliderEvent] = event.getData() ?? [];
		return sliderEvent?.getSlider?.() ?? sliderEvent;
	}
	class OfficeDetailPopup {
		#options;
		#popup = null;
		#officeId = null;
		#pinnedEmployee = null;
		#bindElement = null;
		#unsubscribeFromCameraMove = null;
		#photos = null;
		#staffPaging = null;
		#editButton = null;
		#deleteButton = null;
		#requestId = 0;
		#frameGeometry = null;
		#markerOffset = null;
		#markerOffsetOverhang = null;
		#rehangTimerId = null;
		#isContentPlaced = false;
		#placement = null;
		#layer = null;
		#openSliders = new Set();
		#unsubscribeFromSliders = null;
		#heldInputs = new Set();
		#routeButton = null;
		#isRouteMenuShown = false;
		#isAutoHideHeld = false;
		constructor(options) {
			this.#options = options;
		}
		getOfficeId() {
			return this.#officeId;
		}
		open(officeId, bindElement, options = {}) {
			const pinnedEmployee = options.pinnedEmployee ?? null;
			if (this.#officeId === officeId && this.#pinnedEmployee?.id === pinnedEmployee?.id) {
				return;
			}
			this.#dropPopup();
			this.#officeId = officeId;
			this.#pinnedEmployee = pinnedEmployee;
			this.#bindElement = bindElement;
			this.#popup = new main_popup.Popup({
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
				ariaLabel: main_core.Loc.getMessage('STAFFTRACK_OFFICES_DETAIL_ARIA_LABEL') ?? '',
				focusTrap: {
					restoreFocus: bindElement
				},
				content: this.#renderLoading(),
				bindOptions: {
					forceTop: true,
					forceLeft: true,
					forceBindPosition: true
				},
				events: {
					onPopupClose: this.#handlePopupClose,
					onBeforeAdjustPosition: this.#handleBeforeAdjustPosition
				}
			});
			this.#popup.show();
			this.#markCloseIcon();
			this.#subscribeToSliders();
			this.#unsubscribeFromCameraMove = this.#options.subscribeToCameraMove(this.#handleCameraMove);
			this.#requestId += 1;
			this.#reportPlacement('open');
			void this.#loadOffice(officeId, this.#requestId);
		}
		refresh(office, bindElement, {
			dropPinnedEmployee = false
		} = {}) {
			const popup = this.#popup;
			if (popup === null || this.#officeId !== office.id) {
				return;
			}
			const hadEditFocus = this.#editButton !== null && this.#editButton === document.activeElement;
			const hadDeleteFocus = this.#deleteButton !== null && this.#deleteButton === document.activeElement;
			this.#requestId += 1;
			if (dropPinnedEmployee) {
				this.#pinnedEmployee = null;
			}
			if (bindElement !== null) {
				this.#bindElement = bindElement;
				popup.setBindElement(bindElement);
				popup.getFocusTrap()?.setRestoreFocus(bindElement);
			}
			this.#showOffice(popup, office);
			if (hadEditFocus) {
				this.focusEditButton();
			}
			if (hadDeleteFocus) {
				this.focusDeleteButton();
			}
		}
		focusEditButton() {
			if (this.#editButton === null) {
				return false;
			}
			this.#editButton.focus();
			return true;
		}
		focusDeleteButton() {
			if (this.#deleteButton === null) {
				return false;
			}
			this.#deleteButton.focus();
			return true;
		}
		setAutoHide(isEnabled) {
			this.#isAutoHideHeld = !isEnabled;
			this.#syncClosingWithSliders();
		}
		close() {
			this.#popup?.close();
		}
		refitToMarker() {
			this.#handleCameraMove();
		}
		destroy() {
			this.#dropPopup();
			main_core.Dom.remove(this.#layer);
			this.#layer = null;
		}
		#getLayer() {
			const container = this.#options.getMapContainer();
			if (container === null) {
				return null;
			}
			if (this.#layer?.parentElement !== container) {
				main_core.Dom.remove(this.#layer);
				this.#layer = main_core.Tag.render`<div class="${LAYER_CLASS}"></div>`;
				main_core.Dom.prepend(this.#layer, container);
			}
			return this.#layer;
		}
		#markCloseIcon() {
			const closeIcon = this.#popup?.getPopupContainer().querySelector(CLOSE_ICON_SELECTOR);
			if (closeIcon instanceof HTMLElement) {
				main_core.Dom.attr(closeIcon, 'data-testid', CLOSE_TEST_ID);
			}
		}
		#dropPopup() {
			const popup = this.#popup;
			this.#resetState();
			popup?.destroy();
		}
		#resetState() {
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
		#subscribeToSliders() {
			const emitter = getSliderEventEmitter();
			emitter.subscribe(SLIDER_OPEN_EVENT, this.#handleSliderOpen);
			SLIDER_CLOSE_EVENTS.forEach(eventName => emitter.subscribe(eventName, this.#handleSliderClose));
			this.#toggleInputListeners(true);
			this.#unsubscribeFromSliders = () => {
				emitter.unsubscribe(SLIDER_OPEN_EVENT, this.#handleSliderOpen);
				SLIDER_CLOSE_EVENTS.forEach(eventName => emitter.unsubscribe(eventName, this.#handleSliderClose));
				this.#toggleInputListeners(false);
			};
		}
		#toggleInputListeners(isBound) {
			const toggle = isBound ? main_core.Event.bind : main_core.Event.unbind;
			toggle(document, 'pointerdown', this.#handlePointerDown, true);
			toggle(document, 'pointerup', this.#handlePointerUp, true);
			toggle(document, 'pointermove', this.#handlePointerMove, true);
			toggle(document, 'pointercancel', this.#handlePointerRelease, true);
			toggle(document, 'click', this.#handlePointerRelease, true);
			toggle(document, 'keydown', this.#handleKeyDown, true);
			toggle(document, 'keyup', this.#handleKeyUp, true);
			toggle(window, 'blur', this.#handleWindowBlur);
		}
		#handlePointerDown = event => {
			if (event.isPrimary) {
				this.#dropInputs([POINTER_INPUT, TAP_INPUT]);
			}
			if (event.button === 0 && event.isPrimary) {
				this.#heldInputs.add(POINTER_INPUT);
			}
		};
		#handlePointerUp = event => {
			if (event.pointerType === 'mouse') {
				this.#releaseInput(POINTER_INPUT);
			} else if (this.#heldInputs.delete(POINTER_INPUT)) {
				this.#heldInputs.add(TAP_INPUT);
			}
		};
		#handlePointerMove = event => {
			if (event.pointerType === 'mouse' && event.buttons === 0) {
				this.#releaseInput(POINTER_INPUT);
			}
		};
		#handlePointerRelease = () => {
			this.#releaseInput(POINTER_INPUT);
			this.#releaseInput(TAP_INPUT);
		};
		#handleKeyDown = event => {
			this.#dropInputs([TAP_INPUT]);
			if (isEscape(event)) {
				this.#heldInputs.add(ESCAPE_INPUT);
			}
		};
		#handleKeyUp = event => {
			if (isEscape(event)) {
				this.#releaseInput(ESCAPE_INPUT);
			}
		};
		#handleWindowBlur = () => {
			this.#releaseInput(POINTER_INPUT);
			this.#releaseInput(TAP_INPUT);
			this.#releaseInput(ESCAPE_INPUT);
		};
		#releaseInput(input) {
			if (!this.#heldInputs.has(input)) {
				return;
			}
			setTimeout(() => {
				if (this.#heldInputs.delete(input)) {
					this.#syncClosingWithSliders();
				}
			}, 0);
		}
		#dropInputs(inputs) {
			const dropped = inputs.filter(input => this.#heldInputs.delete(input));
			if (dropped.length > 0) {
				this.#syncClosingWithSliders();
			}
		}
		#handleSliderOpen = event => {
			this.#heldInputs.clear();
			this.#openSliders.add(getSlider(event));
			this.#syncClosingWithSliders();
		};
		#handleSliderClose = event => {
			if (this.#openSliders.delete(getSlider(event))) {
				this.#syncClosingWithSliders();
			}
		};
		#syncClosingWithSliders() {
			const isClosable = this.#openSliders.size === 0 && this.#heldInputs.size === 0 && !this.#isRouteMenuShown;
			this.#popup?.setAutoHide(isClosable && !this.#isAutoHideHeld);
			this.#popup?.setClosingByEsc(isClosable);
		}
		#handleRouteMenuToggle = isShown => {
			this.#isRouteMenuShown = isShown;
			this.#syncClosingWithSliders();
		};
		#handlePopupClose = () => {
			this.#resetState();
			this.#options.onClose();
		};
		#handleCameraMove = () => {
			if (this.#bindElement !== null && !this.#bindElement.isConnected) {
				this.close();
				return;
			}
			this.#frameGeometry = this.#readGeometry();
			try {
				this.#popup?.adjustPosition();
			} finally {
				this.#frameGeometry = null;
			}
			this.#routeButton?.adjustMenuPosition();
		};
		#handleBeforeAdjustPosition = event => {
			const popup = this.#popup;
			const isCameraFrame = this.#frameGeometry !== null;
			const geometry = this.#frameGeometry ?? this.#readGeometry();
			if (popup === null || geometry === null) {
				return;
			}
			const desired = event;
			const position = this.#placeCard(geometry, isCameraFrame);
			this.#placement = {
				geometry,
				position,
				hanging: this.#hangAtMarker(geometry)
			};
			desired.left = position.left;
			desired.top = position.top;
			popup.setAngle({
				offset: (geometry.bind.left + geometry.bind.right) / 2 - position.left
			});
			this.#clipToMap(position, geometry);
		};
		#clipToMap(position, geometry) {
			const {
				top,
				right,
				bottom,
				left
			} = getCardClipInsets(position, geometry.size, geometry.bounds);
			main_core.Dom.style(this.#popup?.getPopupContainer(), 'clipPath', `inset(${top}px ${right}px ${bottom}px ${left}px)`);
		}
		#placeCard(geometry, isCameraFrame) {
			const {
				bind,
				bounds,
				size
			} = geometry;
			if (this.#markerOffset === null || !isCameraFrame && isOverlapping(bind, bounds)) {
				const fitted = clampCardPosition(this.#hangAtMarker(geometry), size, bounds);
				this.#markerOffset = {
					left: fitted.left - bind.left,
					top: fitted.top - bind.top
				};
				this.#markerOffsetOverhang = geometry.markerOverhang;
				return fitted;
			}
			this.#followMarkerOverhang(geometry.markerOverhang);
			return {
				left: bind.left + this.#markerOffset.left,
				top: bind.top + this.#markerOffset.top
			};
		}
		#followMarkerOverhang(overhang) {
			const previous = this.#markerOffsetOverhang;
			this.#markerOffsetOverhang = overhang;
			if (this.#markerOffset === null || previous === null || previous === overhang) {
				return;
			}
			this.#markerOffset = {
				left: this.#markerOffset.left,
				top: this.#markerOffset.top + overhang - previous
			};
			this.#startRehang();
		}
		#startRehang() {
			const container = this.#popup?.getPopupContainer();
			if (!container) {
				return;
			}
			this.#stopRehang();
			main_core.Dom.addClass(container, REHANG_CLASS);
			this.#rehangTimerId = setTimeout(() => this.#stopRehang(), REHANG_DURATION_MS);
		}
		#stopRehang() {
			if (this.#rehangTimerId !== null) {
				clearTimeout(this.#rehangTimerId);
				this.#rehangTimerId = null;
			}
			main_core.Dom.removeClass(this.#popup?.getPopupContainer(), REHANG_CLASS);
		}
		#hangAtMarker({
			bind,
			markerOverhang
		}) {
			return {
				left: bind.left + Number(main_popup.Popup.getOption('offsetLeft')) - Number(main_popup.Popup.getOption('angleLeftOffset')),
				top: bind.bottom + markerOverhang + Number(main_popup.Popup.getOption('offsetTop')) + getAngleHeight()
			};
		}
		#reportPlacement(stage) {
			const officeId = this.#officeId;
			const placement = this.#placement;
			const onPlaced = this.#options.onPlaced;
			if (officeId === null || placement === null || !onPlaced) {
				return;
			}
			const followsMarker = this.#followsMarker();
			const {
				geometry,
				hanging
			} = placement;
			const position = followsMarker ? hanging : placement.position;
			const fittedOffset = this.#markerOffset;
			if (followsMarker) {
				this.#markerOffset = {
					left: hanging.left - geometry.bind.left,
					top: hanging.top - geometry.bind.top
				};
				this.#markerOffsetOverhang = geometry.markerOverhang;
			}
			const popup = {
				left: geometry.origin.left + position.left,
				top: geometry.origin.top + position.top,
				width: geometry.size.width,
				height: geometry.size.height
			};
			if (onPlaced(officeId, {
				popup,
				followsMarker
			}, stage) !== true && this.#officeId === officeId) {
				this.#markerOffset = fittedOffset;
			}
		}
		#followsMarker() {
			const container = this.#popup?.getPopupContainer();
			return !container || getComputedStyle(container).position !== 'fixed';
		}
		#getMarkerExtent() {
			const element = this.#bindElement;
			if (element === null) {
				return {
					height: 0,
					overhang: 0
				};
			}
			const box = element.getBoundingClientRect();
			const plate = element.querySelector(PLATE_SELECTOR)?.getBoundingClientRect() ?? null;
			const bottom = plate !== null && plate.height > 0 ? Math.max(box.bottom, plate.bottom) : box.bottom;
			return {
				height: bottom - box.top,
				overhang: bottom - box.bottom
			};
		}
		#readGeometry() {
			const popup = this.#popup;
			const layer = this.#layer;
			const map = this.#options.getMapContainer();
			if (popup === null || layer === null || map === null || this.#bindElement === null) {
				return null;
			}
			const origin = layer.getBoundingClientRect();
			const bounds = toLayerBounds(map.getBoundingClientRect(), origin);
			const marker = this.#getMarkerExtent();
			this.#applyAvailableHeight(bounds, marker.height);
			const size = popup.getPopupContainer().getBoundingClientRect();
			return {
				origin: {
					left: origin.left,
					top: origin.top
				},
				bounds,
				size: {
					width: size.width,
					height: size.height
				},
				bind: toLayerBounds(this.#bindElement.getBoundingClientRect(), origin),
				markerOverhang: marker.overhang + Math.max(0, REVEAL_GAP - getAngleHeight())
			};
		}
		#applyAvailableHeight(bounds, markerHeight) {
			const card = this.#popup?.getPopupContainer().querySelector(`.${CARD_CLASS}`);
			if (!(card instanceof HTMLElement)) {
				return;
			}
			const available = Math.max(CARD_MIN_HEIGHT, bounds.bottom - bounds.top - REVEAL_TOP_INSET - markerHeight - REVEAL_GAP * 2);
			main_core.Dom.style(card, 'maxHeight', `${available}px`);
		}
		async #loadOffice(officeId, requestId) {
			const office = await officeApi.getById(officeId);
			if (this.#requestId !== requestId || this.#popup === null) {
				return;
			}
			this.#showOffice(this.#popup, office);
		}
		#showOffice(popup, office) {
			this.#editButton = null;
			this.#deleteButton = null;
			this.#stopStaffPaging();
			popup.setContent(office === null ? this.#renderError() : this.#renderCard(office));
			this.#setAccessibleName(office);
			popup.adjustPosition();
			if (!this.#isContentPlaced) {
				this.#isContentPlaced = true;
				this.#reportPlacement('content');
			}
			this.#photos?.activate();
		}
		#setAccessibleName(office) {
			const container = this.#popup?.getPopupContainer();
			if (!container) {
				return;
			}
			const name = office === null ? main_core.Loc.getMessage('STAFFTRACK_OFFICES_DETAIL_ARIA_LABEL') : office.title;
			main_core.Dom.attr(container, 'aria-label', main_core.Type.isStringFilled(name) ? name : null);
		}
		#renderLoading() {
			return main_core.Tag.render`
			<div class="stafftrack-offices-detail__loading" data-testid="${LOADING_TEST_ID}" aria-busy="true">
				${SKELETON_LINES.map(([width, height, radius]) => ui_system_skeleton.Line(width, height, radius))}
			</div>
		`;
		}
		#renderError() {
			return main_core.Tag.render`
			<div class="stafftrack-offices-detail__error" data-testid="${ERROR_TEST_ID}">
				${main_core.Loc.getMessage('STAFFTRACK_OFFICES_DETAIL_LOAD_ERROR') ?? ''}
			</div>
		`;
		}
		#renderCard(office) {
			this.#photos?.destroy();
			this.#photos = new OfficePhotos(office.photos);
			this.#routeButton?.destroy();
			this.#isRouteMenuShown = false;
			this.#routeButton = new OfficeRouteButton({
				destination: office.address,
				onMenuToggle: this.#handleRouteMenuToggle,
				getMenuContainer: () => this.#layer
			});
			this.#syncClosingWithSliders();
			return main_core.Tag.render`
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
		#renderActions(office) {
			if (this.#options.isEditAvailable === true && office.canEdit === true) {
				this.#editButton = createOfficeEditButton(() => this.#options.onEdit?.(office.id));
			}
			if (office.canDelete === true) {
				this.#deleteButton = createOfficeDeleteButton(() => this.#options.onDelete?.(office.id));
			}
			if (this.#editButton === null && this.#deleteButton === null) {
				return null;
			}
			return main_core.Tag.render`
			<div class="stafftrack-offices-detail-frame__actions">${this.#editButton}${this.#deleteButton}</div>
		`;
		}
		#renderAssignedCount(office) {
			const count = main_core.Type.isNumber(office.assignedCount) ? office.assignedCount : 0;
			const label = main_core.Loc.getMessage('STAFFTRACK_OFFICES_DETAIL_ASSIGNED_COUNT', {
				'#COUNT#': String(count)
			}) ?? '';
			return main_core.Tag.render`
			<div class="stafftrack-offices-detail__assigned-count" data-testid="${ASSIGNED_COUNT_TEST_ID}">
				${label}
			</div>
		`;
		}
		#renderStaff(office) {
			if (office.isEmployeeListAvailable !== true) {
				return new OfficeNoAccess({
					status: office.accessRequestStatus ?? 'none',
					onRequest: () => this.#requestAccess(office.id, this.#requestId)
				}).getContainer();
			}
			if (this.#pinnedEmployee !== null) {
				return createOfficeEmployees([this.#pinnedEmployee]);
			}
			this.#staffPaging = new AbortController();
			return createOfficeEmployees(office.employees, {
				hasMore: office.assignedCount > office.employees.length,
				loadMore: afterUserId => officeApi.listEmployees(office.id, afterUserId),
				signal: this.#staffPaging.signal
			});
		}
		#stopStaffPaging() {
			this.#staffPaging?.abort();
			this.#staffPaging = null;
		}
		async #requestAccess(officeId, requestId) {
			const outcome = await officeApi.requestAccess(officeId);
			if (!this.#isCurrentRequest(requestId)) {
				return true;
			}
			if (outcome.kind === 'sent') {
				this.#showRequestedOffice(outcome.office);
				return true;
			}
			if (outcome.kind === 'stale') {
				return this.#rereadRequestedOffice(officeId, requestId);
			}
			return this.#settleWithoutCard(officeId, outcome.kind);
		}
		async #rereadRequestedOffice(officeId, requestId) {
			const outcome = await officeApi.getOffice(officeId);
			if (!this.#isCurrentRequest(requestId)) {
				return true;
			}
			if (outcome.kind === 'loaded') {
				this.#showRequestedOffice(outcome.office);
				return true;
			}
			return this.#settleWithoutCard(officeId, outcome.kind);
		}
		#settleWithoutCard(officeId, kind) {
			if (kind === 'failed') {
				return false;
			}
			this.#options.onOfficeGone?.(officeId);
			return true;
		}
		#isCurrentRequest(requestId) {
			return this.#popup !== null && this.#requestId === requestId;
		}
		#showRequestedOffice(office) {
			const container = this.#popup?.getPopupContainer() ?? null;
			const hadFocus = container !== null && container.contains(document.activeElement);
			this.refresh(office, null);
			if (hadFocus && !container.contains(document.activeElement)) {
				container.focus();
			}
		}
	}
	function toLayerBounds(rect, origin) {
		return {
			left: rect.left - origin.left,
			top: rect.top - origin.top,
			right: rect.right - origin.left,
			bottom: rect.bottom - origin.top
		};
	}
	function getAngleHeight() {
		const height = main_popup.Popup.getOption('angleTopOffset');
		return main_core.Type.isNumber(height) ? height : 0;
	}
	function isEscape(event) {
		return event.key === 'Escape' || event.keyCode === ESCAPE_KEY_CODE;
	}
	function isOverlapping(first, second) {
		return first.left < second.right && first.right > second.left && first.top < second.bottom && first.bottom > second.top;
	}

	const INPUT_TEST_ID = 'stafftrack-offices-search-input';
	const INPUT_DEBOUNCE_MS = 300;
	class OfficeSearch {
		#options;
		#input;
		#element;
		#timerId = null;
		#requestId = 0;
		constructor(options) {
			this.#options = options;
			this.#input = new ui_system_input.Input({
				withSearch: true,
				withClear: false,
				placeholder: main_core.Loc.getMessage('STAFFTRACK_OFFICES_SEARCH_PLACEHOLDER') ?? '',
				dataTestId: INPUT_TEST_ID,
				onInput: this.#handleInput,
				onClear: this.#handleClear
			});
			this.#element = this.#input.render();
			main_core.Dom.append(this.#element, options.container);
		}
		getInputElement() {
			return this.#element;
		}
		reset() {
			this.#cancelPending();
			this.#input.setValue('');
			this.#input.setWithClear(false);
		}
		destroy() {
			this.#cancelPending();
			this.#input.destroy();
			main_core.Dom.remove(this.#element);
		}
		#handleInput = () => {
			const value = this.#input.getValue();
			const query = normalizeQuery(value);
			this.#input.setWithClear(value !== '');
			this.#cancelPending();
			if (query.length < MIN_QUERY_LENGTH) {
				this.#options.onView({
					kind: 'all'
				});
				return;
			}
			const requestId = this.#requestId;
			this.#timerId = setTimeout(() => {
				this.#timerId = null;
				void this.#search(query, requestId);
			}, INPUT_DEBOUNCE_MS);
		};
		#handleClear = () => {
			this.#input.setWithClear(false);
			this.#cancelPending();
			this.#options.onView({
				kind: 'all'
			});
		};
		#cancelPending() {
			this.#requestId += 1;
			if (this.#timerId !== null) {
				clearTimeout(this.#timerId);
				this.#timerId = null;
			}
		}
		async #search(query, requestId) {
			const [offices, employees] = await Promise.all([this.#options.getOffices(), this.#options.searchEmployees(query)]);
			if (requestId !== this.#requestId) {
				return;
			}
			this.#options.onView(resolveSearch(offices ?? [], query, employees));
		}
	}

	const OVERLAY_TEST_ID = 'stafftrack-offices-search-empty';
	const ILLUSTRATION_SIZE = 120;
	const ISOLATED_EVENTS = ['click', 'dblclick', 'contextmenu', 'mousedown', 'pointerdown', 'touchstart', 'wheel'];
	const TEXTS = Object.freeze({
		none: {
			titleId: 'STAFFTRACK_OFFICES_SEARCH_EMPTY_NONE_TITLE',
			descriptionId: 'STAFFTRACK_OFFICES_SEARCH_EMPTY_NONE_DESC'
		},
		no_office: {
			titleId: 'STAFFTRACK_OFFICES_SEARCH_EMPTY_NO_OFFICE_TITLE',
			descriptionId: 'STAFFTRACK_OFFICES_SEARCH_EMPTY_NO_OFFICE_DESC'
		},
		dismissed: {
			titleId: 'STAFFTRACK_OFFICES_SEARCH_EMPTY_DISMISSED_TITLE',
			descriptionId: null
		}
	});
	class SearchEmptyState {
		#container;
		#overlay = null;
		constructor(options) {
			this.#container = options.container;
		}
		show(reason) {
			main_core.Dom.remove(this.#overlay);
			this.#overlay = this.#renderOverlay(TEXTS[reason]);
			main_core.Dom.append(this.#overlay, this.#container);
		}
		hide() {
			main_core.Dom.remove(this.#overlay);
			this.#overlay = null;
		}
		#renderOverlay(texts) {
			const illustration = new ui_system_illustration.Illustration({
				name: ui_system_illustration.IllustrationName.MASCOT_STANDING_PUZZLED,
				size: ILLUSTRATION_SIZE
			});
			const overlay = main_core.Tag.render`
			<div class="stafftrack-offices-search-empty" data-testid="${OVERLAY_TEST_ID}">
				<div class="stafftrack-offices-search-empty__content" role="status">
					${illustration.render()}
					<div class="stafftrack-offices-search-empty__title">${main_core.Loc.getMessage(texts.titleId) ?? ''}</div>
					${this.#renderDescription(texts.descriptionId)}
				</div>
			</div>
		`;
			ISOLATED_EVENTS.forEach(eventName => {
				main_core.Event.bind(overlay, eventName, event => event.stopPropagation());
			});
			return overlay;
		}
		#renderDescription(descriptionId) {
			const description = descriptionId === null ? '' : main_core.Loc.getMessage(descriptionId) ?? '';
			if (description === '') {
				return '';
			}
			return main_core.Tag.render`<div class="stafftrack-offices-search-empty__description">${description}</div>`;
		}
	}

	const ITEM_VISUAL_SIZE = 24;
	const ITEM_ACTION_SELECTOR = '.ui-popup-menu-item-action';
	const RESULTS_SECTION_CODE = 'stafftrack-offices-results';
	function toMenuVisual(element) {
		return element;
	}
	class SearchResultsMenu {
		#options;
		#menu = null;
		constructor(options) {
			this.#options = options;
			main_core.Event.bind(options.bindElement, 'keydown', this.#handleFieldKeyDown);
		}
		show(items) {
			this.close();
			const options = {
				bindElement: this.#options.bindElement,
				sections: [{
					code: RESULTS_SECTION_CODE,
					title: main_core.Loc.getMessage('STAFFTRACK_OFFICES_SEARCH_RESULTS_TITLE') ?? ''
				}],
				items: items.map(item => this.#createItem(item)),
				closeOnItemClick: true,
				focusTrap: {
					initialFocus: false
				}
			};
			this.#menu = new ui_system_menu.Menu(options);
			this.#menu.show(this.#options.bindElement);
		}
		close() {
			this.#menu?.destroy();
			this.#menu = null;
		}
		destroy() {
			this.close();
			main_core.Event.unbind(this.#options.bindElement, 'keydown', this.#handleFieldKeyDown);
		}
		#handleFieldKeyDown = event => {
			if (event.key !== 'ArrowDown' || this.#menu?.getPopup()?.isShown() !== true) {
				return;
			}
			const firstItem = this.#menu.getPopupContainer().querySelector(ITEM_ACTION_SELECTOR);
			if (firstItem === null) {
				return;
			}
			event.preventDefault();
			firstItem.focus();
		};
		#createItem(item) {
			const onClick = () => this.#options.onSelect(item);
			if (item.type === 'office') {
				return {
					id: `stafftrack-offices-result-office-${item.office.id}`,
					sectionCode: RESULTS_SECTION_CODE,
					title: item.office.title,
					subtitle: item.office.address.value,
					svg: toMenuVisual(new ui_iconSet_api_core.Icon({
						icon: ui_iconSet_api_core.Outline.COMPANY,
						size: ITEM_VISUAL_SIZE
					}).render()),
					onClick
				};
			}
			return {
				id: `stafftrack-offices-result-employee-${item.employee.id}`,
				sectionCode: RESULTS_SECTION_CODE,
				title: item.employee.name,
				subtitle: item.office?.title ?? main_core.Loc.getMessage('STAFFTRACK_OFFICES_SEARCH_RESULTS_NO_OFFICE') ?? '',
				svg: toMenuVisual(new ui_avatar.AvatarRound({
					userName: item.employee.name,
					userpicPath: main_core.Type.isStringFilled(item.employee.avatar) ? item.employee.avatar : undefined,
					size: ITEM_VISUAL_SIZE
				}).getContainer()),
				onClick
			};
		}
	}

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
	const isPositiveId = id => Number.isInteger(id) && id > 0;
	class Offices {
		#container;
		#params;
		#markerLayer = null;
		#officePush = null;
		#detailPopup = null;
		#zoomControls = null;
		#engine = null;
		#search = null;
		#resultsMenu = null;
		#emptyState = null;
		#isEmptyStateShown = false;
		#isSearchApplied = false;
		#pinned = null;
		#listOfficeIds = [];
		#cancelPendingSelection = null;
		#pendingFocusOfficeId = null;
		#pendingSearchOfficeId = null;
		#linkedOfficeId = null;
		#routeMode = null;
		#routeModeLoading = null;
		#routeOfficeId = null;
		#isRouteEmpty = false;
		#areOfficesRendered = false;
		#palette = null;
		#isEditedOfficeLoading = false;
		#isDeletedOfficeLoading = false;
		#deleteDialog = null;
		#officeChangeRequests = new Map();
		#officeIdsDeletedByPush = new Set();
		#officeIdsToldGone = new Set();
		constructor(container, params) {
			this.#container = container;
			this.#params = params;
			this.#mountMap();
			this.#officePush = new OfficePush({
				onOfficeChanged: officeId => this.#handleOfficeChanged(officeId, {
					isStaffChanged: true
				}),
				onOfficeDeleted: this.#handleOfficeDeleted
			});
			if (this.#isOfficeFormAvailable()) {
				main_core_events.EventEmitter.subscribe(CREATE_OFFICE_CLICK_EVENT, this.#openCreateOfficeForm);
				main_core_events.EventEmitter.subscribe(SLIDER_MESSAGE_EVENT, this.#handleSliderMessage);
			}
		}
		#mountMap() {
			const params = this.#params;
			if (!main_core.Type.isStringFilled(params?.sourceCode) || !main_core.Type.isStringFilled(params.languageId) || !main_core.Type.isStringFilled(params.sourceLanguageId)) {
				return;
			}
			const source = location_source.Factory.create(params.sourceCode, params.languageId, params.sourceLanguageId, {
				...params.sourceParams,
				mapEngine: OFFICES_MAP_ENGINE_CODE
			});
			if (!(source instanceof location_osm.OSM)) {
				return;
			}
			main_core.Dom.addClass(this.#container, MAP_CONTAINER_CLASS);
			const engine = source.checkinMap;
			this.#engine = engine;
			this.#detailPopup = new OfficeDetailPopup({
				subscribeToCameraMove: handler => engine.subscribeToCameraMove(handler),
				getMapContainer: () => engine.getMapContainer(),
				onClose: () => this.#markerLayer?.selectOffice(null),
				onPlaced: (officeId, placement, stage) => this.#markerLayer?.revealOffice(officeId, placement, stage),
				isEditAvailable: this.#isOfficeFormAvailable(),
				onEdit: this.#editOffice,
				onDelete: this.#deleteOffice,
				onOfficeGone: officeId => {
					this.#dropOffice(officeId);
					this.#tellOfficeGone(officeId);
				}
			});
			this.#markerLayer = new OfficeMarkerLayer({
				engine,
				container: this.#container,
				onSelectionChange: this.#showOfficeDetail,
				onOfficesRendered: this.#handleOfficesRendered,
				onPlateVisibilityChange: () => this.#detailPopup?.refitToMarker()
			});
			const focusOfficeId = Number(params.focusOfficeId);
			const focusRouteUserId = Number(params.focusRouteUserId);
			if (isPositiveId(focusRouteUserId)) {
				this.#routeOfficeId = isPositiveId(focusOfficeId) ? focusOfficeId : null;
				this.focusEmployeeRoute(focusRouteUserId);
			} else {
				this.#linkedOfficeId = isPositiveId(focusOfficeId) ? focusOfficeId : null;
				this.focusOffice(focusOfficeId);
			}
			this.#zoomControls = new stafftrack_mapZoomControls.MapZoomControls({
				engine,
				container: this.#container,
				testIdPrefix: 'stafftrack-offices',
				overlayAttribute: MAP_OVERLAY_ATTRIBUTE,
				fit: {
					label: main_core.Loc.getMessage('STAFFTRACK_OFFICES_MAP_FIT') ?? '',
					testId: 'stafftrack-offices-map-fit',
					onClick: this.#fitMap
				}
			});
			this.#palette = this.#readPalette();
			source.checkinMap.init({
				containerId: `#${this.#ensureContainerId()}`,
				mapCenter: [params.mapCenter.latitude, params.mapCenter.longitude],
				colorScheme: 'light',
				colors: toEngineColors(this.#palette)
			});
			this.#setMapAccessibleName();
			this.#mountSearch();
		}
		#mountSearch() {
			const {
				searchContainerId
			} = this.#params;
			const searchContainer = main_core.Type.isStringFilled(searchContainerId) ? document.getElementById(searchContainerId) : null;
			if (searchContainer === null) {
				return;
			}
			this.#emptyState = new SearchEmptyState({
				container: this.#container
			});
			this.#search = new OfficeSearch({
				container: searchContainer,
				getOffices: () => this.#markerLayer?.getOffices() ?? Promise.resolve(null),
				searchEmployees: query => officeApi.searchEmployees(query),
				onView: this.#applySearchView
			});
			this.#resultsMenu = new SearchResultsMenu({
				bindElement: this.#search.getInputElement(),
				onSelect: item => this.#applySearchView(resolveListItem(item, this.#listOfficeIds))
			});
		}
		focusOffice(officeId) {
			if (!isPositiveId(officeId)) {
				return;
			}
			this.#pendingFocusOfficeId = officeId;
			this.#focusPendingOffice();
		}
		focusEmployeeRoute(userId) {
			if (!isPositiveId(userId) || this.#engine === null || this.#markerLayer === null) {
				return;
			}
			this.#routeModeLoading = (this.#routeModeLoading ?? Promise.resolve()).then(() => this.#openRoute(userId));
		}
		async #openRoute(userId) {
			const engine = this.#engine;
			const markerLayer = this.#markerLayer;
			if (engine === null || markerLayer === null) {
				return;
			}
			const extension = await main_core.Runtime.loadExtension(ROUTE_MODE_EXTENSION).catch(() => null);
			const {
				RouteMode,
				RouteLayer
			} = extension ?? {};
			if (!main_core.Type.isFunction(RouteMode) || !main_core.Type.isFunction(RouteLayer)) {
				this.#showRouteLoadError();
				return;
			}
			if (this.#engine === null) {
				return;
			}
			this.#routeMode ??= new RouteMode({
				layer: new RouteLayer({
					engine,
					measureFrame: this.#measureFrame
				}),
				offices: markerLayer,
				container: this.#container,
				palette: this.#palette,
				onStateChange: this.#handleRouteStateChange
			});
			await this.#routeMode.open(userId);
		}
		#showRouteLoadError() {
			this.#notify(ROUTE_ERROR_BALLOON_ID, 'STAFFTRACK_OFFICES_ROUTE_LOAD_ERROR');
		}
		destroy() {
			main_core_events.EventEmitter.unsubscribe(CREATE_OFFICE_CLICK_EVENT, this.#openCreateOfficeForm);
			main_core_events.EventEmitter.unsubscribe(SLIDER_MESSAGE_EVENT, this.#handleSliderMessage);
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
		#focusPendingOffice() {
			const officeId = this.#pendingFocusOfficeId;
			if (officeId === null || this.#markerLayer?.focusOffice(officeId) !== true) {
				return null;
			}
			this.#pendingFocusOfficeId = null;
			return officeId;
		}
		#measureFrame = (extents = {}) => measureMapFrame(this.#container, extents);
		#fitMap = () => {
			if (this.#routeMode?.fit() === true) {
				return;
			}
			this.#markerLayer?.fitAllOffices({
				evenUnderRoute: true
			});
		};
		#handleOfficesRendered = () => {
			this.#areOfficesRendered = true;
			const isLinkedOfficeAwaited = this.#linkedOfficeId !== null && this.#pendingFocusOfficeId === this.#linkedOfficeId;
			const focusedOfficeId = this.#focusPendingOffice();
			this.#pendingFocusOfficeId = null;
			const pendingSearchOfficeId = this.#pendingSearchOfficeId;
			this.#pendingSearchOfficeId = null;
			if (pendingSearchOfficeId !== null) {
				this.#selectOfficeWhenSettled(pendingSearchOfficeId);
			}
			if (isLinkedOfficeAwaited) {
				this.#openLinkedOffice(focusedOfficeId);
			}
			this.#frameEmptyRoute();
		};
		#openLinkedOffice(focusedOfficeId) {
			const linkedOfficeId = this.#linkedOfficeId;
			if (linkedOfficeId === null || focusedOfficeId !== linkedOfficeId) {
				this.#linkedOfficeId = null;
				return;
			}
			this.#selectOfficeWhenSettled(linkedOfficeId);
		}
		#handleRouteStateChange = state => {
			this.#isRouteEmpty = state === ROUTE_EMPTY_STATE;
			this.#frameEmptyRoute();
		};
		#frameEmptyRoute() {
			if (!this.#isRouteEmpty || !this.#areOfficesRendered) {
				return;
			}
			if (this.#routeOfficeId !== null && this.#markerLayer?.focusOffice(this.#routeOfficeId) === true) {
				return;
			}
			this.#markerLayer?.fitAllOffices({
				evenUnderRoute: true
			});
		}
		#showOfficeDetail = (officeId, markerElement) => {
			if (officeId !== null && this.#linkedOfficeId !== null) {
				if (officeId !== this.#linkedOfficeId) {
					this.#dropPendingSelection();
				}
				this.#linkedOfficeId = null;
			}
			if (officeId === null || markerElement === null) {
				this.#detailPopup?.close();
				return;
			}
			const pinnedEmployee = this.#pinned?.officeId === officeId ? this.#pinned.employee : null;
			this.#detailPopup?.open(officeId, markerElement, {
				pinnedEmployee
			});
		};
		#isOfficeFormAvailable() {
			return main_core.Type.isPlainObject(this.#params?.officeForm);
		}
		#getOfficeFormOptions() {
			const {
				sourceCode,
				sourceParams,
				languageId,
				sourceLanguageId,
				officeForm
			} = this.#params;
			return {
				source: {
					sourceCode,
					sourceParams,
					languageId,
					sourceLanguageId
				},
				mapView: this.#getMapView(),
				isPhotoUploadAvailable: officeForm?.isPhotoUploadAvailable === true
			};
		}
		#openCreateOfficeForm = () => {
			OfficeFormOpener.openCreate(this.#getOfficeFormOptions());
		};
		#editOffice = async officeId => {
			if (this.#isEditedOfficeLoading) {
				return;
			}
			this.#isEditedOfficeLoading = true;
			const outcome = await this.#readOffice(officeId);
			this.#isEditedOfficeLoading = false;
			if (this.#markerLayer === null) {
				return;
			}
			if (outcome.kind === 'notFound') {
				this.#dropOffice(officeId);
				this.#tellOfficeGone(officeId);
				return;
			}
			if (outcome.kind === 'failed') {
				this.#notify(EDIT_LOAD_ERROR_BALLOON_ID, 'STAFFTRACK_OFFICES_EDIT_LOAD_ERROR');
				return;
			}
			this.#applyOffice(outcome.office);
			if (outcome.office.canEdit !== true) {
				this.#notify(EDIT_ACCESS_DENIED_BALLOON_ID, 'STAFFTRACK_OFFICES_EDIT_ACCESS_DENIED');
				return;
			}
			OfficeFormOpener.openEdit({
				...this.#getOfficeFormOptions(),
				office: outcome.office,
				onClose: this.#restoreFocusAfterEdit
			});
		};
		#restoreFocusAfterEdit = () => {
			if (this.#engine === null || this.#detailPopup?.focusEditButton() === true) {
				return;
			}
			this.#focusOutsideCard();
		};
		#focusOutsideCard() {
			const searchField = this.#search?.getInputElement() ?? null;
			if (searchField !== null && ui_a11y.FocusNavigator.focusFirst(searchField) !== null) {
				return;
			}
			ui_a11y.FocusNavigator.focusContainer(this.#container);
		}
		#deleteOffice = async officeId => {
			if (this.#isDeletedOfficeLoading || this.#deleteDialog !== null) {
				return;
			}
			this.#isDeletedOfficeLoading = true;
			preloadDeleteWindow();
			const outcome = await this.#readOffice(officeId);
			this.#isDeletedOfficeLoading = false;
			if (this.#markerLayer === null) {
				return;
			}
			if (outcome.kind === 'notFound') {
				this.#dropOffice(officeId);
				this.#tellOfficeGone(officeId);
				return;
			}
			if (outcome.kind === 'failed') {
				this.#notify(DELETE_LOAD_ERROR_BALLOON_ID, 'STAFFTRACK_OFFICES_DELETE_LOAD_ERROR');
				return;
			}
			const {
				office
			} = outcome;
			this.#applyOffice(office);
			if (office.canDelete !== true) {
				this.#notify(DELETE_ACCESS_DENIED_BALLOON_ID, 'STAFFTRACK_OFFICES_DELETE_ACCESS_DENIED');
				return;
			}
			const deleteDialog = new OfficeDeleteDialog({
				office,
				onOutcome: deletion => this.#handleDeleteOutcome(deletion, office),
				onClose: () => {
					this.#releaseDeleteDialog(deleteDialog);
					this.#restoreFocusAfterDelete();
				}
			});
			this.#deleteDialog = deleteDialog;
			this.#detailPopup?.setAutoHide(false);
			if (!(await deleteDialog.show()) && this.#deleteDialog === deleteDialog) {
				this.#releaseDeleteDialog(deleteDialog);
				this.#notify(DELETE_LOAD_ERROR_BALLOON_ID, 'STAFFTRACK_OFFICES_DELETE_LOAD_ERROR');
			}
		};
		#releaseDeleteDialog(deleteDialog) {
			if (this.#deleteDialog !== deleteDialog) {
				return;
			}
			this.#deleteDialog = null;
			this.#detailPopup?.setAutoHide(true);
		}
		#handleDeleteOutcome(outcome, office) {
			switch (outcome.kind) {
				case 'deleted':
					this.#dropOffice(outcome.officeId);
					this.#notifyDeleted(office, outcome);
					if (outcome.target !== null) {
						void this.#handleOfficeChanged(outcome.target.id, {
							isStaffChanged: true
						});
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
			}
		}
		#notifyDeleted(office, outcome) {
			const {
				target,
				movedCount
			} = outcome;
			const title = main_core.Text.encode(office.title);
			const content = target !== null && movedCount !== null && movedCount > 0 ? main_core.Loc.getMessagePlural('STAFFTRACK_OFFICES_DELETE_DONE_MOVED', movedCount, {
				'#TITLE#': title,
				'#TARGET#': main_core.Text.encode(target.title),
				'#COUNT#': String(movedCount)
			}) : main_core.Loc.getMessage('STAFFTRACK_OFFICES_DELETE_DONE', {
				'#TITLE#': title
			});
			ui_notification.Center.notify({
				id: OFFICE_DELETED_BALLOON_ID,
				content: content ?? '',
				testId: OFFICE_DELETED_BALLOON_ID,
				useAirDesign: true
			});
		}
		#restoreFocusAfterDelete() {
			if (this.#engine === null || this.#detailPopup?.focusDeleteButton() === true) {
				return;
			}
			this.#focusOutsideCard();
		}
		#applyOffice(office, {
			isStaffChanged = false
		} = {}) {
			const markerLayer = this.#markerLayer;
			if (markerLayer === null) {
				return;
			}
			officeApi.rememberOffice(office);
			const {
				isMoved
			} = markerLayer.updateOffice(office, {
				isStaffChanged
			});
			if (isMoved && !markerLayer.isRouteMode()) {
				this.focusOffice(office.id);
			}
			this.#refreshOfficeDetail(office, markerLayer, {
				dropPinnedEmployee: isStaffChanged
			});
		}
		#refreshOfficeDetail(office, markerLayer, options = {}) {
			const focusedElement = document.activeElement;
			this.#detailPopup?.refresh(office, markerLayer.getMarkerElement(office.id), options);
			if (focusedElement?.isConnected === false && ui_a11y.FocusNavigator.isFocusLost()) {
				this.#restoreFocusAfterEdit();
			}
		}
		#dropOffice(officeId) {
			this.#dropMarker(officeId);
			if (this.#detailPopup?.getOfficeId() === officeId) {
				this.#detailPopup.close();
			}
		}
		#dropMarker(officeId) {
			officeApi.forgetOffice(officeId);
			this.#markerLayer?.removeOffice(officeId);
		}
		async #rereadDeniedOffice(officeId) {
			if (this.#detailPopup?.getOfficeId() !== officeId) {
				return;
			}
			const outcome = await this.#readOffice(officeId);
			if (outcome.kind === 'notFound') {
				this.#dropOffice(officeId);
			} else if (outcome.kind === 'loaded') {
				this.#applyOffice(outcome.office);
			}
		}
		async #readOffice(officeId) {
			const outcome = await officeApi.getOffice(officeId);
			return outcome.kind === 'loaded' && this.#officeIdsDeletedByPush.has(officeId) ? {
				kind: 'notFound'
			} : outcome;
		}
		#handleSliderMessage = event => {
			const [message] = event.getData();
			const data = message?.getData();
			const officeId = Number(data?.officeId);
			switch (message?.getEventId()) {
				case OFFICE_SAVED_MESSAGE:
					this.#handleOfficeSaved(data?.office, data?.mode, data?.isStaffChanged === true);
					break;
				case OFFICE_GONE_MESSAGE:
					if (isPositiveId(officeId)) {
						this.#dropOffice(officeId);
					}
					break;
				case OFFICE_DENIED_MESSAGE:
					if (isPositiveId(officeId)) {
						void this.#rereadDeniedOffice(officeId);
					}
					break;
			}
		};
		#handleOfficeChanged = async (officeId, {
			isStaffChanged = false
		} = {}) => {
			const request = {
				isStaffChanged: isStaffChanged || this.#officeChangeRequests.get(officeId)?.isStaffChanged === true
			};
			this.#officeChangeRequests.set(officeId, request);
			const outcome = await officeApi.getOffice(officeId);
			if (this.#officeChangeRequests.get(officeId) !== request) {
				return;
			}
			this.#officeChangeRequests.delete(officeId);
			const markerLayer = this.#markerLayer;
			if (markerLayer === null) {
				return;
			}
			if (outcome.kind === 'loaded') {
				officeApi.rememberOffice(outcome.office);
				markerLayer.placeOffice(outcome.office, {
					isStaffChanged: request.isStaffChanged
				});
				if (this.#detailPopup?.getOfficeId() === officeId) {
					this.#refreshOfficeDetail(outcome.office, markerLayer);
				}
			} else if (outcome.kind === 'notFound') {
				this.#dropOffice(officeId);
			}
		};
		#handleOfficeDeleted = officeId => {
			this.#officeChangeRequests.delete(officeId);
			this.#officeIdsDeletedByPush.add(officeId);
			const deleteDialog = this.#deleteDialog?.getOfficeId() === officeId ? this.#deleteDialog : null;
			if (deleteDialog?.isDeleting() === true) {
				this.#dropMarker(officeId);
				return;
			}
			const isOnScreen = deleteDialog !== null || this.#detailPopup?.getOfficeId() === officeId;
			if (deleteDialog !== null) {
				deleteDialog.close();
				this.#releaseDeleteDialog(deleteDialog);
			}
			this.#dropOffice(officeId);
			if (isOnScreen) {
				this.#tellOfficeGone(officeId);
			}
		};
		#tellOfficeGone(officeId) {
			if (this.#officeIdsToldGone.has(officeId)) {
				return;
			}
			this.#officeIdsToldGone.add(officeId);
			this.#notify(OFFICE_GONE_BALLOON_ID, 'STAFFTRACK_OFFICES_OFFICE_GONE');
		}
		#handleOfficeSaved(office, mode, isStaffChanged) {
			if (!office || !Number.isInteger(office.id)) {
				return;
			}
			if (mode === 'edit') {
				if (isStaffChanged && this.#pinned?.officeId === office.id) {
					this.#pinned = null;
				}
				this.#applyOffice(office, {
					isStaffChanged
				});
				return;
			}
			officeApi.rememberOffice(office);
			this.#resetSearch();
			if (this.#markerLayer?.addOffice(office) !== true) {
				this.focusOffice(office.id);
			}
		}
		#getMapView() {
			const engine = this.#engine;
			const center = engine?.getCenter() ?? null;
			if (engine === null || center === null) {
				return {
					center: this.#params.mapCenter,
					zoom: null
				};
			}
			return {
				center,
				zoom: engine.getZoom()
			};
		}
		#resetSearch() {
			if (!this.#isSearchApplied) {
				return;
			}
			this.#search?.reset();
			this.#applySearchView({
				kind: 'all'
			});
		}
		#applySearchView = view => {
			if (view.kind === 'unchanged') {
				this.#resultsMenu?.close();
				this.#notifySearchError();
				return;
			}
			if (view.kind === 'all' && !this.#isSearchApplied) {
				return;
			}
			this.#isSearchApplied = view.kind !== 'all';
			this.#dropPendingSelection();
			this.#pendingFocusOfficeId = null;
			if (view.kind !== 'all' && view.kind !== 'empty' && view.notifyError) {
				this.#notifySearchError();
			}
			this.#resultsMenu?.close();
			this.#hideEmptyState();
			this.#pinned = null;
			this.#markerLayer?.selectOffice(null);
			switch (view.kind) {
				case 'all':
					this.#markerLayer?.showOffices(null);
					break;
				case 'single':
					this.#pinned = view.pinned === null ? null : {
						officeId: view.officeId,
						employee: view.pinned
					};
					this.#markerLayer?.showOffices(view.visibleOfficeIds ?? [view.officeId]);
					if (view.visibleOfficeIds) {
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
			}
		};
		#selectOfficeWhenSettled(officeId) {
			const select = () => {
				this.#cancelPendingSelection = null;
				this.#selectRenderedOffice(officeId);
			};
			if (this.#engine === null) {
				select();
				return;
			}
			this.#cancelPendingSelection = this.#engine.whenCameraSettled(select);
		}
		#selectRenderedOffice(officeId) {
			if (this.#markerLayer?.getMarkerElement(officeId) === null) {
				this.#pendingSearchOfficeId = officeId;
				return;
			}
			this.#markerLayer?.selectOffice(officeId);
		}
		#dropPendingSelection() {
			this.#cancelPendingSelection?.();
			this.#cancelPendingSelection = null;
			this.#pendingSearchOfficeId = null;
			this.#linkedOfficeId = null;
		}
		#hideEmptyState() {
			if (!this.#isEmptyStateShown) {
				return;
			}
			this.#isEmptyStateShown = false;
			this.#emptyState?.hide();
		}
		#notifySearchError() {
			this.#notify(SEARCH_ERROR_BALLOON_ID, 'STAFFTRACK_OFFICES_SEARCH_EMPLOYEES_ERROR');
		}
		#notify(id, messageId) {
			ui_notification.Center.notify({
				id,
				content: main_core.Loc.getMessage(messageId) ?? '',
				testId: id,
				useAirDesign: true
			});
		}
		#readPalette() {
			const probe = main_core.Tag.render`<div class="${MAP_PALETTE_CONTEXT_CLASS}" hidden></div>`;
			main_core.Dom.append(probe, this.#container);
			try {
				return readMapPalette(probe);
			} finally {
				main_core.Dom.remove(probe);
			}
		}
		#setMapAccessibleName() {
			const label = main_core.Loc.getMessage('STAFFTRACK_OFFICES_MAP_ARIA_LABEL');
			const canvas = this.#container.querySelector('canvas');
			if (canvas === null || !main_core.Type.isStringFilled(label)) {
				return;
			}
			canvas.setAttribute('aria-label', label);
		}
		#ensureContainerId() {
			if (this.#container.id === '') {
				this.#container.id = `${MAP_CONTAINER_FALLBACK_ID_PREFIX}${main_core.Text.getRandom(8).toLowerCase()}`;
			}
			return this.#container.id;
		}
	}

	exports.Offices = Offices;

})(this.BX.Stafftrack = this.BX.Stafftrack || {}, BX, BX.Event, BX.UI.Accessibility, BX.UI.Notification, BX.Location.OSM, BX.Location.Source, BX.Stafftrack, BX.Location.Core, BX.Location.OSM, BX.SidePanel, BX.Location.CheckIn, BX, BX, BX.Main, BX.UI, BX.UI.System, BX.UI.IconSet, window, window, BX.UI, BX.UI.System, BX.UI.System.Input, BX.UI.System.Illustration);
//# sourceMappingURL=offices.bundle.js.map
