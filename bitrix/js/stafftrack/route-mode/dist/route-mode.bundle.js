/* eslint-disable */
this.BX = this.BX || {};
(function (exports, main_core, ui_buttons, stafftrack_routeView, main_core_events, location_core, location_checkIn) {
	'use strict';

	const ROUTE_ACTION = 'stafftrack.CheckInRoute.get';
	const ROUTE_ACCESS_DENIED = 'STAFFTRACK_ROUTE_ACCESS_DENIED';
	const ROUTE_REQUEST_FAILED = 'STAFFTRACK_ROUTE_REQUEST_FAILED';
	const TRACK_KEYS = ['id', 'time', 'gapBefore', 'address', 'gapBeforeSec', 'pausedBeforeSec'];
	const MARKER_KEYS = ['id', 'kind', 'address', 'time', 'duration', 'observedDuration', 'description', 'files', 'dateCreate'];
	const TIMING_KEYS = ['serverNow', 'isDayLive', 'dayStartTimestamp', 'dayCloseTimestamp', 'headGapSec', 'headPausedSec', 'tailPausedSec', 'tailPauseOpen', 'durationsSuppressed'];
	const routeLoadError = code => Object.assign(new Error(code), {
		code
	});
	const asRecord$1 = value => main_core.Type.isPlainObject(value) ? value : {};
	const asList = value => Array.isArray(value) ? value.map(item => asRecord$1(item)) : [];
	function toFiniteNumber(value) {
		const numeric = main_core.Type.isStringFilled(value) ? Number(value) : value;
		return main_core.Type.isNumber(numeric) && Number.isFinite(numeric) ? numeric : null;
	}
	function pick(source, keys) {
		const picked = {};
		keys.forEach(key => {
			if (key in source) {
				picked[key] = source[key];
			}
		});
		return picked;
	}
	function withCoords(point, keys) {
		const lat = toFiniteNumber(point.lat);
		const lon = toFiniteNumber(point.lon);
		return lat === null || lon === null ? null : {
			...pick(point, keys),
			lat,
			lon
		};
	}
	function parsePoints(value, keys) {
		const points = [];
		asList(value).forEach(point => {
			const parsed = withCoords(point, keys);
			if (parsed !== null) {
				points.push(parsed);
			}
		});
		return points;
	}
	function parseMarkers(value) {
		return parsePoints(value, MARKER_KEYS).filter(marker => Number.isInteger(marker.id) && marker.id > 0);
	}
	function parseEmployee(value) {
		const employee = asRecord$1(value);
		const id = toFiniteNumber(employee.id);
		if (id === null || id <= 0) {
			return null;
		}
		return {
			id,
			name: main_core.Type.isString(employee.name) ? employee.name : '',
			workPosition: main_core.Type.isString(employee.workPosition) ? employee.workPosition : '',
			avatar: main_core.Type.isString(employee.avatar) ? employee.avatar : ''
		};
	}
	function errorCodeOf(reason) {
		const errors = asRecord$1(reason).errors;
		const code = Array.isArray(errors) ? asRecord$1(errors[0]).code : null;
		return main_core.Type.isStringFilled(code) ? code : ROUTE_REQUEST_FAILED;
	}
	class RouteApi {
		async get(employeeId) {
			const day = asRecord$1(asRecord$1(await this.#request(employeeId)).data);
			return {
				employee: parseEmployee(day.employee),
				pullTag: main_core.Type.isString(day.pullTag) ? day.pullTag : '',
				track: parsePoints(day.track, TRACK_KEYS),
				markers: parseMarkers(day.markers),
				isDayClosed: day.isDayClosed === true,
				timing: pick(day, TIMING_KEYS)
			};
		}
		async #request(employeeId) {
			try {
				return await main_core.ajax.runAction(ROUTE_ACTION, {
					data: {
						employeeId
					}
				});
			} catch (reason) {
				throw routeLoadError(errorCodeOf(reason));
			}
		}
	}
	const routeApi = new RouteApi();

	const MOBILE_MAP_RULES = {
		doesRouteFitView: location_checkIn.doesRouteFitView,
		findClearHeadings: location_checkIn.findClearHeadings,
		findHeadingsWithinStretch: location_checkIn.findHeadingsWithinStretch,
		selectHeadingArrows: location_checkIn.selectHeadingArrows
	};
	const isDrawn = rect => rect.width > 0 || rect.height > 0;
	class HeadingSelection {
		#surface;
		#routeMarkerIds;
		#rules;
		#isSettling = false;
		#settleTimer = null;
		#unsubscribeCamera;
		#unsubscribeHeadingLayers;
		constructor(options) {
			this.#surface = options.surface;
			this.#routeMarkerIds = options.routeMarkerIds;
			this.#rules = options.rules ?? MOBILE_MAP_RULES;
			this.#unsubscribeCamera = this.#surface.subscribeToCameraSettled?.(() => this.refresh()) ?? null;
			this.#unsubscribeHeadingLayers = this.#surface.subscribeToHeadingLayersAdded?.(() => this.refresh()) ?? null;
		}
		hold() {
			this.#isSettling = true;
			this.refresh();
			this.#clearSettleTimer();
			this.#settleTimer = setTimeout(() => {
				this.#settleTimer = null;
				this.#isSettling = false;
				this.refresh();
			}, stafftrack_routeView.HEADING_SETTLE_MS);
		}
		refresh() {
			const container = this.#surface.getMapContainer?.() ?? null;
			if (container === null) {
				return;
			}
			if (this.#isSettling || this.#routeFitsView(container)) {
				this.#surface.setHeadingLayerVisible?.(false);
				return;
			}
			this.#surface.setHeadingLayerVisible?.(true);
			const candidates = (this.#surface.getHeadingLayerIds?.() ?? []).flatMap(layerId => this.#placeableCandidates(layerId));
			this.#surface.setHeadingArrowsShown?.(this.#rules.selectHeadingArrows(candidates));
		}
		destroy() {
			this.#clearSettleTimer();
			this.#isSettling = false;
			this.#unsubscribeCamera?.();
			this.#unsubscribeCamera = null;
			this.#unsubscribeHeadingLayers?.();
			this.#unsubscribeHeadingLayers = null;
		}
		#routeFitsView(container) {
			const routeRects = (this.#surface.getMarkerElements?.(this.#routeMarkerIds()) ?? []).map(element => element.getBoundingClientRect()).filter(rect => isDrawn(rect));
			return this.#rules.doesRouteFitView(container.getBoundingClientRect(), routeRects, stafftrack_routeView.ROUTE_FULLY_VISIBLE_MARGIN_PX);
		}
		#placeableCandidates(layerId) {
			const placeable = this.#placeableOutlines(layerId);
			return (this.#surface.projectLayerPoints?.(layerId) ?? []).filter(point => placeable === null || placeable.has(point.order)).map(point => ({
				order: point.order,
				rect: {
					left: point.x,
					right: point.x,
					top: point.y,
					bottom: point.y
				},
				outline: placeable?.get(point.order)
			}));
		}
		#placeableOutlines(layerId) {
			const scene = this.#surface.projectHeadingScene?.(layerId) ?? null;
			if (scene === null) {
				return null;
			}
			const clear = this.#rules.findClearHeadings(scene.arrows, scene.lines);
			const within = this.#rules.findHeadingsWithinStretch(scene.arrows, scene.lines);
			return new Map(scene.arrows.filter(arrow => clear.has(arrow.order) && within.has(arrow.order)).map(arrow => [arrow.order, arrow.outline]));
		}
		#clearSettleTimer() {
			if (this.#settleTimer !== null) {
				clearTimeout(this.#settleTimer);
				this.#settleTimer = null;
			}
		}
	}

	const SEGMENT_INDEX = /-(\d+)$/;
	const isLineLayer = layer => layer.config.type === 'polyline';
	function lengthMeters(points) {
		let total = 0;
		for (let i = 1; i < points.length; i++) {
			total += stafftrack_routeView.distanceMeters(points[i - 1], points[i]);
		}
		return total;
	}
	function segmentIndexOf(layerId) {
		const match = SEGMENT_INDEX.exec(layerId);
		return match ? Number(match[1]) : 0;
	}
	function lineSegmentsOf(layers) {
		const byIndex = new Map();
		layers.filter(layer => isLineLayer(layer)).forEach(layer => {
			const index = segmentIndexOf(layer.id);
			const segment = byIndex.get(index) ?? {
				index,
				layerIds: [],
				lengthMeters: 0
			};
			segment.layerIds.push(layer.id);
			segment.lengthMeters = Math.max(segment.lengthMeters, lengthMeters(layer.config.points));
			byIndex.set(index, segment);
		});
		return [...byIndex.values()].sort((a, b) => a.index - b.index);
	}
	function planGrow(layers) {
		const segments = lineSegmentsOf(layers);
		const totalMeters = segments.reduce((sum, segment) => sum + segment.lengthMeters, 0);
		return segments.map(segment => {
			const share = totalMeters > 0 ? segment.lengthMeters / totalMeters : 1 / segments.length;
			return {
				layerIds: segment.layerIds,
				durationMs: Math.max(stafftrack_routeView.ROUTE_APPEAR_MIN_SEGMENT_MS, Math.round(stafftrack_routeView.ROUTE_APPEAR_GROW_TOTAL_MS * share))
			};
		});
	}
	function seedLines(layers) {
		return layers.map(layer => {
			if (!isLineLayer(layer) || layer.config.points.length === 0) {
				return layer;
			}
			const [first] = layer.config.points;
			return {
				...layer,
				config: {
					...layer.config,
					points: [first, first]
				}
			};
		});
	}

	const redraw = () => ({
		kind: 'redraw',
		grow: [],
		addLayers: [],
		removeLayerIds: [],
		upsertMarkers: [],
		removeMarkerIds: []
	});
	const isSame = (a, b) => JSON.stringify(a) === JSON.stringify(b);
	const isClosedDay = assets => assets.markers.some(marker => marker.type === location_checkIn.MarkerType.FINISH_POINT);
	const hasOnlyLengthened = (drawn, next) => next.config.points.length >= drawn.config.points.length && isSame(next.config.points[0], drawn.config.points[0]);
	function diffLines(drawn, next) {
		const nextById = new Map(next.map(layer => [layer.id, layer]));
		const drawnIds = new Set(drawn.map(layer => layer.id));
		const lastIndex = Math.max(-1, ...drawn.map(layer => segmentIndexOf(layer.id)));
		const grow = [];
		let isRepainted = false;
		for (const layer of drawn) {
			const successor = nextById.get(layer.id);
			if (successor === undefined) {
				return null;
			}
			isRepainted ||= !isSame(successor.config.options, layer.config.options);
			if (isSame(successor.config.points, layer.config.points)) {
				continue;
			}
			if (segmentIndexOf(layer.id) < lastIndex || !hasOnlyLengthened(layer, successor)) {
				return null;
			}
			grow.push({
				layerId: layer.id,
				path: successor.config.points
			});
		}
		const added = next.filter(layer => !drawnIds.has(layer.id));
		if (added.some(layer => segmentIndexOf(layer.id) <= lastIndex)) {
			return null;
		}
		if (isRepainted) {
			return {
				grow,
				addLayers: next,
				removeLayerIds: drawn.map(layer => layer.id)
			};
		}
		return {
			grow,
			addLayers: added,
			removeLayerIds: []
		};
	}
	function diffMarkers(drawn, next) {
		const drawnById = new Map(drawn.map(marker => [marker.id, marker]));
		const nextIds = new Set(next.map(marker => marker.id));
		return {
			upsertMarkers: next.filter(marker => !isSame(drawnById.get(marker.id), marker)),
			removeMarkerIds: drawn.filter(marker => !nextIds.has(marker.id)).map(marker => marker.id)
		};
	}
	function diffRoute(drawn, next) {
		if (isClosedDay(drawn) !== isClosedDay(next)) {
			return redraw();
		}
		const lines = diffLines(drawn.layers.filter(layer => isLineLayer(layer)), next.layers.filter(layer => isLineLayer(layer)));
		if (lines === null) {
			return redraw();
		}
		const isRestacked = lines.addLayers.length > 0;
		const drawnOthers = drawn.layers.filter(layer => !isLineLayer(layer));
		const nextOthers = next.layers.filter(layer => !isLineLayer(layer));
		const nextOtherIds = new Set(nextOthers.map(layer => layer.id));
		const drawnOtherById = new Map(drawnOthers.map(layer => [layer.id, layer]));
		return {
			kind: 'grow',
			grow: lines.grow,
			addLayers: [...lines.addLayers, ...nextOthers.filter(layer => isRestacked || !isSame(drawnOtherById.get(layer.id), layer))],
			removeLayerIds: [...lines.removeLayerIds, ...drawnOthers.filter(layer => isRestacked || !nextOtherIds.has(layer.id)).map(layer => layer.id)],
			...diffMarkers(drawn.markers, next.markers)
		};
	}

	const FIT_BOUNDS_MAX_ZOOM = 16;
	const MAP_EDGE_GAP = 20;
	const ROUTE_MARKER_EXTENTS = Object.freeze({
		top: 56,
		right: 12,
		bottom: 12,
		left: 12
	});
	const ROUTE_MARKER_CLICK_EVENT = 'marker-click';
	const ROUTE_HOLD_CLASS = 'stafftrack-offices-map--route-hold';
	const ROUTE_DROP_CLASS = 'stafftrack-offices-map--route-drop';
	const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
	const isActive = marker => marker.data.active === true;
	const isUnchanged = diff => diff.grow.length === 0 && diff.addLayers.length === 0 && diff.removeLayerIds.length === 0 && diff.upsertMarkers.length === 0 && diff.removeMarkerIds.length === 0;
	const measureEdgeGap = (extents = {}) => ({
		top: MAP_EDGE_GAP + (extents.top ?? 0),
		right: MAP_EDGE_GAP + (extents.right ?? 0),
		bottom: MAP_EDGE_GAP + (extents.bottom ?? 0),
		left: MAP_EDGE_GAP + (extents.left ?? 0)
	});
	const centerOffset = padding => [(padding.left - padding.right) / 2, (padding.top - padding.bottom) / 2];
	const prefersReducedMotion = () => window.matchMedia?.(REDUCED_MOTION_QUERY).matches === true;
	function checkInIdByMarkerId(markerIdByCheckInId) {
		const byMarkerId = new Map();
		markerIdByCheckInId.forEach((markerId, checkInId) => byMarkerId.set(markerId, checkInId));
		return byMarkerId;
	}
	function toMapMarkers(assets) {
		const markers = [];
		assets.forEach(asset => {
			const markerIcon = location_checkIn.MarkerIconFactory.createIconByType(asset.type, asset.data);
			if (!markerIcon) {
				return;
			}
			markers.push({
				id: asset.id,
				config: {
					coords: asset.coords,
					markerIcon
				}
			});
		});
		return markers;
	}
	class RouteLayer extends main_core_events.EventEmitter {
		#engine;
		#measureFrame;
		#drawn = null;
		#markers = [];
		#activeMarkerId = null;
		#layerIds = [];
		#markerIds = [];
		#eventCoordsById = new Map();
		#checkInIdByMarkerId = new Map();
		#headings;
		#appearTimers = [];
		#revealTimer = null;
		#pendingReveal = null;
		#pendingRender = null;
		#pendingCenter = null;
		constructor(options) {
			super();
			this.setEventNamespace('BX.Stafftrack.RouteLayer');
			this.#engine = options.engine;
			this.#measureFrame = options.measureFrame ?? measureEdgeGap;
			this.#headings = new HeadingSelection({
				surface: this.#engine,
				routeMarkerIds: () => this.#markerIds
			});
			main_core_events.EventEmitter.subscribe(this.#engine, location_core.CheckInMapEventType.MARKER_CLICKED, this.#handleMarkerClicked);
			main_core_events.EventEmitter.subscribe(this.#engine, location_core.CheckInMapEventType.MAP_LOADED, this.#handleMapLoaded);
		}
		render(assets, options = {}) {
			this.hide();
			if (this.#shouldWaitForStyle(options)) {
				this.#pendingRender = {
					assets,
					options
				};
				return;
			}
			this.#drawn = assets;
			this.#markers = assets.markers;
			this.#eventCoordsById = assets.eventCoordsById;
			this.#checkInIdByMarkerId = checkInIdByMarkerId(assets.markerIdByCheckInId);
			const isAppearing = options.appear === true && options.fitFrame !== false && this.#canAppear();
			if (assets.layers.length > 0) {
				this.#layerIds = assets.layers.map(layer => layer.id);
				this.#engine.addLayers(isAppearing ? seedLines(assets.layers) : assets.layers);
			}
			const markers = toMapMarkers(assets.markers);
			if (markers.length > 0) {
				this.#markerIds = markers.map(marker => marker.id);
				if (isAppearing) {
					this.#setContainerClass(ROUTE_HOLD_CLASS, true);
				}
				this.#engine.addMarkers(markers);
			}
			if (this.#layerIds.length === 0 && this.#markerIds.length === 0) {
				return;
			}
			this.#headings.hold();
			if (options.fitFrame === false) {
				return;
			}
			this.#fitFrame(assets);
			if (isAppearing) {
				this.#playAppear(assets);
			}
		}
		update(assets) {
			if (this.#pendingRender !== null) {
				this.#pendingRender = {
					...this.#pendingRender,
					assets
				};
				return;
			}
			this.#flushReveal();
			const drawn = this.#drawn;
			if (drawn === null || this.#appearTimers.length > 0 || !this.#engine.setLayerPath) {
				this.render(assets, {
					fitFrame: false
				});
				return;
			}
			const next = {
				...assets,
				markers: stafftrack_routeView.withActiveMarker(assets.markers, this.#activeMarkerId)
			};
			const diff = diffRoute({
				...drawn,
				markers: this.#markers
			}, next);
			if (diff.kind === 'redraw') {
				this.render(assets, {
					fitFrame: false
				});
				return;
			}
			this.#drawn = next;
			this.#markers = next.markers;
			this.#eventCoordsById = next.eventCoordsById;
			this.#checkInIdByMarkerId = checkInIdByMarkerId(next.markerIdByCheckInId);
			this.#applyGrow(diff);
		}
		fit() {
			if (this.#pendingRender !== null) {
				const {
					assets
				} = this.#pendingRender;
				if (assets.markers.length + assets.layers.length === 0) {
					return false;
				}
				this.#pendingCenter = null;
				return true;
			}
			if (this.#drawn === null || this.#markerIds.length + this.#layerIds.length === 0) {
				return false;
			}
			this.#fitFrame(this.#drawn);
			return true;
		}
		setActive(markerId) {
			this.#activeMarkerId = markerId;
			const next = stafftrack_routeView.withActiveMarker(this.#markers, markerId);
			const repainted = next.filter((marker, index) => isActive(marker) !== isActive(this.#markers[index]));
			this.#markers = next;
			if (repainted.length > 0) {
				this.#engine.addMarkers(toMapMarkers(repainted));
				this.#headings.refresh();
			}
		}
		centerOn(checkInId, options = {}) {
			if (this.#pendingRender !== null) {
				this.#pendingCenter = {
					checkInId,
					options
				};
				return;
			}
			const coords = this.#eventCoordsById.get(checkInId);
			if (coords === undefined) {
				return;
			}
			this.#engine.fitBounds([coords], {
				maxZoom: options.maxZoom ?? FIT_BOUNDS_MAX_ZOOM,
				offset: centerOffset(this.#measureFrame()),
				skipClusterTransition: true
			});
		}
		hide() {
			this.#cancelAppear();
			this.#cancelReveal();
			this.#pendingRender = null;
			this.#pendingCenter = null;
			if (this.#layerIds.length > 0) {
				this.#engine.removeLayers(this.#layerIds);
				this.#layerIds = [];
			}
			if (this.#markerIds.length > 0) {
				this.#engine.removeMarkers(this.#markerIds);
				this.#markerIds = [];
			}
			this.#drawn = null;
			this.#markers = [];
			this.#activeMarkerId = null;
			this.#eventCoordsById = new Map();
			this.#checkInIdByMarkerId = new Map();
		}
		destroy() {
			main_core_events.EventEmitter.unsubscribe(this.#engine, location_core.CheckInMapEventType.MARKER_CLICKED, this.#handleMarkerClicked);
			main_core_events.EventEmitter.unsubscribe(this.#engine, location_core.CheckInMapEventType.MAP_LOADED, this.#handleMapLoaded);
			this.#headings.destroy();
			this.hide();
		}
		#canAppear() {
			return Boolean(this.#engine.setLayerPath) && this.#engine.isStyleReady?.() === true && !prefersReducedMotion();
		}
		#shouldWaitForStyle(options) {
			return options.appear === true && options.fitFrame !== false && Boolean(this.#engine.setLayerPath) && this.#engine.isStyleReady?.() === false && !prefersReducedMotion();
		}
		#playAppear(assets) {
			const pathById = new Map(assets.layers.filter(layer => isLineLayer(layer)).map(layer => [layer.id, layer.config.points]));
			this.#scheduleAppear(stafftrack_routeView.ROUTE_APPEAR_FIT_WAIT_MS, () => {
				this.#setContainerClass(ROUTE_HOLD_CLASS, false);
				this.#setContainerClass(ROUTE_DROP_CLASS, true);
			});
			let at = stafftrack_routeView.ROUTE_APPEAR_FIT_WAIT_MS + stafftrack_routeView.ROUTE_APPEAR_DROP_SETTLE_MS;
			this.#scheduleAppear(at, () => this.#setContainerClass(ROUTE_DROP_CLASS, false));
			planGrow(assets.layers).forEach(step => {
				this.#scheduleAppear(at, () => {
					step.layerIds.forEach(layerId => {
						this.#engine.setLayerPath?.(layerId, pathById.get(layerId) ?? [], {
							animated: true,
							duration: step.durationMs
						});
					});
					this.#headings.hold();
				});
				at += step.durationMs;
			});
		}
		#scheduleAppear(delay, step) {
			const timer = setTimeout(() => {
				this.#appearTimers = this.#appearTimers.filter(item => item !== timer);
				step();
			}, delay);
			this.#appearTimers.push(timer);
		}
		#applyGrow(diff) {
			const markers = toMapMarkers(diff.upsertMarkers);
			const removedLayerIds = new Set(diff.removeLayerIds);
			const removedMarkerIds = new Set(diff.removeMarkerIds);
			const keptLayerIds = this.#layerIds.filter(id => !removedLayerIds.has(id));
			this.#layerIds = [...keptLayerIds, ...diff.addLayers.map(layer => layer.id).filter(id => !keptLayerIds.includes(id))];
			this.#markerIds = [...this.#markerIds.filter(id => !removedMarkerIds.has(id)), ...markers.map(marker => marker.id).filter(id => !this.#markerIds.includes(id))];
			diff.grow.forEach(({
				layerId,
				path
			}) => {
				this.#engine.setLayerPath?.(layerId, path, {
					animated: true,
					duration: stafftrack_routeView.ROUTE_GROW_ANIMATION_MS
				});
			});
			const reveal = () => {
				if (diff.removeLayerIds.length > 0) {
					this.#engine.removeLayers(diff.removeLayerIds);
				}
				if (diff.addLayers.length > 0) {
					this.#engine.addLayers(diff.addLayers);
				}
				if (diff.removeMarkerIds.length > 0) {
					this.#engine.removeMarkers(diff.removeMarkerIds);
				}
				if (markers.length > 0) {
					this.#engine.addMarkers(markers);
				}
			};
			if (diff.grow.length === 0) {
				reveal();
			} else {
				this.#pendingReveal = reveal;
				this.#revealTimer = setTimeout(() => this.#flushReveal(), stafftrack_routeView.ROUTE_GROW_ANIMATION_MS);
			}
			if (!isUnchanged(diff)) {
				this.#headings.hold();
			}
		}
		#flushReveal() {
			const reveal = this.#pendingReveal;
			this.#cancelReveal();
			reveal?.();
		}
		#cancelReveal() {
			if (this.#revealTimer !== null) {
				clearTimeout(this.#revealTimer);
				this.#revealTimer = null;
			}
			this.#pendingReveal = null;
		}
		#cancelAppear() {
			this.#appearTimers.forEach(timer => clearTimeout(timer));
			this.#appearTimers = [];
			this.#setContainerClass(ROUTE_HOLD_CLASS, false);
			this.#setContainerClass(ROUTE_DROP_CLASS, false);
		}
		#setContainerClass(className, isOn) {
			const container = this.#engine.getMapContainer?.() ?? null;
			if (container === null) {
				return;
			}
			if (isOn) {
				main_core.Dom.addClass(container, className);
			} else {
				main_core.Dom.removeClass(container, className);
			}
		}
		#fitFrame(assets) {
			const bounds = stafftrack_routeView.collectRouteBounds(assets);
			const padding = this.#measureFrame(ROUTE_MARKER_EXTENTS);
			this.#engine.fitBounds(bounds, {
				maxZoom: FIT_BOUNDS_MAX_ZOOM,
				padding,
				...(bounds.length === 1 ? {
					offset: centerOffset(padding)
				} : {})
			});
		}
		#handleMapLoaded = () => {
			const pending = this.#pendingRender;
			if (pending === null) {
				return;
			}
			const activeMarkerId = this.#activeMarkerId;
			const pendingCenter = this.#pendingCenter;
			this.#pendingRender = null;
			this.render(pending.assets, pending.options);
			this.setActive(activeMarkerId);
			if (pendingCenter !== null) {
				this.centerOn(pendingCenter.checkInId, pendingCenter.options);
			}
		};
		#handleMarkerClicked = event => {
			const checkInId = this.#checkInIdByMarkerId.get(event.getData()?.markerId);
			if (checkInId !== undefined) {
				this.emit(ROUTE_MARKER_CLICK_EVENT, {
					checkInId
				});
			}
		};
	}

	const MODULE_ID = 'stafftrack';
	const CHECK_IN_ADD = 'check_in_add';
	const CHECK_IN_BATCH_ADD = 'check_in_batch_add';
	const CHECK_IN_ADDRESS_RESOLVED = 'check_in_address_resolved';
	const ROUTE_DAY_CHANGE_DELAY_MS = 1000;
	const ROUTE_ADDRESS_BATCH_MS = 300;
	const ROUTE_WATCH_EXTEND_MS = 60000;
	const pageClient = () => globalThis.BX?.PULL ?? null;
	const asRecord = value => main_core.Type.isPlainObject(value) ? value : {};
	function userIdOfCheckIn(checkIn) {
		return Number(asRecord(checkIn).userId);
	}
	function checkInUserIds(params) {
		const push = asRecord(params);
		const batch = Array.isArray(push.checkIns) ? push.checkIns : [];
		const ids = batch.map(checkIn => userIdOfCheckIn(checkIn));
		ids.push(userIdOfCheckIn(push.checkIn), Number(push.userId), Number(asRecord(push.user).id));
		return ids.filter(id => Number.isInteger(id) && id > 0);
	}
	function resolvedAddresses(params) {
		if (!main_core.Type.isPlainObject(params)) {
			return null;
		}
		const addresses = {};
		let resolved = false;
		Object.entries(params).forEach(([checkInId, address]) => {
			if (main_core.Type.isStringFilled(address)) {
				addresses[checkInId] = address;
				resolved = true;
			}
		});
		return resolved ? addresses : null;
	}
	class RoutePull {
		#employeeId;
		#pullTag;
		#onDayChanged;
		#onAddresses;
		#client;
		#unsubscribes = [];
		#dayChangeTimer = null;
		#addressTimer = null;
		#addressBatch = {};
		#watchTimer = null;
		constructor(options) {
			this.#employeeId = options.employeeId;
			this.#pullTag = options.pullTag;
			this.#onDayChanged = options.onDayChanged;
			this.#onAddresses = options.onAddresses;
			this.#client = options.client === undefined ? pageClient() : options.client;
			this.#listen();
			this.#extendWatch();
		}
		destroy() {
			this.#unsubscribes.forEach(unsubscribe => unsubscribe());
			this.#unsubscribes = [];
			if (this.#dayChangeTimer !== null) {
				clearTimeout(this.#dayChangeTimer);
				this.#dayChangeTimer = null;
			}
			if (this.#addressTimer !== null) {
				clearTimeout(this.#addressTimer);
				this.#addressTimer = null;
				this.#addressBatch = {};
			}
			if (this.#watchTimer !== null) {
				clearInterval(this.#watchTimer);
				this.#watchTimer = null;
			}
		}
		#listen() {
			const client = this.#client;
			if (client === null) {
				return;
			}
			[CHECK_IN_ADD, CHECK_IN_BATCH_ADD].forEach(command => {
				this.#unsubscribes.push(client.subscribe({
					moduleId: MODULE_ID,
					command,
					callback: this.#handleCheckIn
				}));
			});
			this.#unsubscribes.push(client.subscribe({
				moduleId: MODULE_ID,
				command: CHECK_IN_ADDRESS_RESOLVED,
				callback: this.#handleAddresses
			}));
		}
		#extendWatch() {
			if (this.#client === null || !main_core.Type.isStringFilled(this.#pullTag)) {
				return;
			}
			this.#client.extendWatch(this.#pullTag);
			this.#watchTimer = setInterval(() => this.#client?.extendWatch(this.#pullTag), ROUTE_WATCH_EXTEND_MS);
		}
		#handleCheckIn = params => {
			if (!checkInUserIds(params).includes(this.#employeeId)) {
				return;
			}
			if (this.#dayChangeTimer !== null) {
				clearTimeout(this.#dayChangeTimer);
			}
			this.#dayChangeTimer = setTimeout(() => {
				this.#dayChangeTimer = null;
				this.#onDayChanged();
			}, ROUTE_DAY_CHANGE_DELAY_MS);
		};
		#handleAddresses = params => {
			const addresses = resolvedAddresses(params);
			if (addresses === null) {
				return;
			}
			Object.assign(this.#addressBatch, addresses);
			if (this.#addressTimer !== null) {
				return;
			}
			this.#addressTimer = setTimeout(() => {
				const batch = this.#addressBatch;
				this.#addressTimer = null;
				this.#addressBatch = {};
				this.#onAddresses(batch);
			}, ROUTE_ADDRESS_BATCH_MS);
		};
	}

	const TIMELINE_EXTENSION = 'stafftrack.route-timeline';
	const ROUTE_MAP_CLASS = 'stafftrack-offices-map--route';
	const CENTER_MAX_ZOOM = 16;
	const PANEL_ERROR_TEST_ID = 'stafftrack-route-panel-error';
	const PANEL_RETRY_TEST_ID = 'stafftrack-route-panel-retry';
	const MAP_OVERLAY_ATTRIBUTE = 'data-map-overlay';
	const PANEL_COLLAPSED_CLASS = '--collapsed';
	const RouteModeState = Object.freeze({
		LOADING: 'loading',
		READY: 'ready',
		EMPTY: 'empty',
		ERROR: 'error'
	});
	const hasTime = point => main_core.Type.isNumber(point.time) && Number.isFinite(point.time);
	const routeLine = track => track.filter(point => hasTime(point)).map(point => ({
		ts: point.time,
		coords: [point.lat, point.lon],
		gapBefore: point.gapBefore
	}));
	const isEmptyDay = day => day.markers.length === 0 && day.track.length === 0;
	const neverExpired = () => false;
	function collectAddressLessIds(points, into) {
		points.forEach(point => {
			const id = point?.id;
			if (main_core.Type.isNumber(id) && id > 0 && !main_core.Type.isStringFilled(point?.address)) {
				into.add(id);
			}
		});
	}
	function addressLessCheckInIds(day) {
		const ids = new Set();
		collectAddressLessIds(day.markers, ids);
		const track = day.track;
		if (track.length > 0) {
			collectAddressLessIds([track[0], track[track.length - 1]], ids);
		}
		return ids;
	}
	function dayPoints(day, isAddressWaitExpired = neverExpired) {
		return stafftrack_routeView.buildRoutePoints(day.markers, day.track, {
			isDayClosed: day.isDayClosed,
			isToday: true,
			isAddressWaitExpired,
			timing: day.timing
		});
	}
	const dayColorsOf = palette => ({
		from: palette.success,
		to: palette.primary,
		closed: palette.success
	});
	const paintOf = palette => ({
		colors: dayColorsOf(palette),
		kant: palette.kant
	});
	const dayAssets = (day, points, palette) => stafftrack_routeView.buildRouteAssets(points, routeLine(day.track), {
		isDayClosed: day.isDayClosed,
		employee: day.employee,
		...paintOf(palette)
	});
	function buildDayAssets(day, palette = stafftrack_routeView.LIGHT_MAP_PALETTE) {
		return dayAssets(day, dayPoints(day), palette);
	}
	function buildDayTimeline(day, isAddressWaitExpired, points) {
		return {
			rows: stafftrack_routeView.buildTimelineRows(points ?? dayPoints(day, isAddressWaitExpired), {
				...day,
				isAddressWaitExpired
			}),
			summary: stafftrack_routeView.buildTimelineSummary(day)
		};
	}
	function buildDayView(day, isAddressWaitExpired, palette) {
		const points = dayPoints(day, isAddressWaitExpired);
		return {
			assets: dayAssets(day, points, palette),
			...buildDayTimeline(day, isAddressWaitExpired, points)
		};
	}
	class RouteMode {
		#layer;
		#offices;
		#container;
		#api;
		#palette;
		#onStateChange;
		#employeeId = 0;
		#generation = 0;
		#state = RouteModeState.LOADING;
		#day = null;
		#view = null;
		#selectedCheckInId = null;
		#pull = null;
		#panel = null;
		#panelHost = null;
		#panelLoading = null;
		#addressWaitExpiredIds = new Set();
		#addressWaitDeadlines = new Map();
		#addressWaitTimer = null;
		constructor(options) {
			this.#layer = options.layer;
			this.#offices = options.offices;
			this.#container = options.container ?? null;
			this.#api = options.api ?? routeApi;
			this.#palette = options.palette ?? {
				...stafftrack_routeView.LIGHT_MAP_PALETTE
			};
			this.#onStateChange = options.onStateChange ?? null;
			this.#layer.subscribe(ROUTE_MARKER_CLICK_EVENT, this.#handleMarkerClick);
		}
		getState() {
			return this.#state;
		}
		getDay() {
			return this.#day;
		}
		getEmployeeId() {
			return this.#employeeId;
		}
		getPalette() {
			return this.#palette;
		}
		async open(employeeId) {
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
		fit() {
			return this.#layer.fit();
		}
		async reload() {
			if (this.#employeeId <= 0) {
				return;
			}
			await this.#load();
		}
		destroy() {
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
		#markRouteMap(isOn) {
			if (this.#container === null) {
				return;
			}
			if (isOn) {
				main_core.Dom.addClass(this.#container, ROUTE_MAP_CLASS);
			} else {
				main_core.Dom.removeClass(this.#container, ROUTE_MAP_CLASS);
			}
		}
		async #load({
			silent = false
		} = {}) {
			this.#generation += 1;
			const generation = this.#generation;
			const isQuiet = silent && this.#view !== null;
			if (!isQuiet) {
				this.#setState(RouteModeState.LOADING);
			}
			try {
				const day = await this.#api.get(this.#employeeId);
				if (generation === this.#generation) {
					this.#showDay(day, isQuiet);
				}
			} catch {
				if (generation !== this.#generation || isQuiet) {
					return;
				}
				this.#day = null;
				this.#view = null;
				this.#layer.hide();
				this.#setState(RouteModeState.ERROR);
			}
		}
		#showDay(day, isQuiet = false) {
			this.#day = day;
			this.#watchDay(day);
			if (isEmptyDay(day)) {
				this.#view = null;
				this.#selectedCheckInId = null;
				this.#stopAddressWait();
				this.#layer.hide();
				this.#pushDay();
				this.#setState(RouteModeState.EMPTY);
				return;
			}
			this.#view = buildDayView(day, this.#isAddressWaitExpired, this.#palette);
			if (isQuiet) {
				this.#layer.update(this.#view.assets);
			} else {
				this.#layer.render(this.#view.assets, {
					appear: true
				});
			}
			this.#pushDay();
			this.#restoreSelection(!isQuiet);
			this.#setState(RouteModeState.READY);
			this.#syncAddressWait(day);
		}
		#watchDay(day) {
			if (this.#pull !== null) {
				return;
			}
			this.#pull = new RoutePull({
				employeeId: this.#employeeId,
				pullTag: day.pullTag,
				onDayChanged: () => {
					void this.#load({
						silent: true
					});
				},
				onAddresses: this.#applyAddresses
			});
		}
		#stopWatching() {
			this.#pull?.destroy();
			this.#pull = null;
		}
		#isAddressWaitExpired = checkInId => this.#addressWaitExpiredIds.has(checkInId);
		#syncAddressWait(day) {
			const waiting = addressLessCheckInIds(day);
			const deadline = Date.now() + stafftrack_routeView.ADDRESS_WAIT_MS;
			this.#addressWaitExpiredIds.forEach(checkInId => {
				if (!waiting.has(checkInId)) {
					this.#addressWaitExpiredIds.delete(checkInId);
				}
			});
			this.#addressWaitDeadlines.forEach((_, checkInId) => {
				if (!waiting.has(checkInId)) {
					this.#addressWaitDeadlines.delete(checkInId);
				}
			});
			waiting.forEach(checkInId => {
				if (!this.#addressWaitExpiredIds.has(checkInId) && !this.#addressWaitDeadlines.has(checkInId)) {
					this.#addressWaitDeadlines.set(checkInId, deadline);
				}
			});
			this.#scheduleAddressWait();
		}
		#scheduleAddressWait() {
			if (this.#addressWaitTimer !== null) {
				clearTimeout(this.#addressWaitTimer);
				this.#addressWaitTimer = null;
			}
			if (this.#addressWaitDeadlines.size === 0) {
				return;
			}
			const earliest = Math.min(...this.#addressWaitDeadlines.values());
			this.#addressWaitTimer = setTimeout(this.#handleAddressWaitOver, Math.max(0, earliest - Date.now()));
		}
		#stopAddressWait() {
			if (this.#addressWaitTimer !== null) {
				clearTimeout(this.#addressWaitTimer);
				this.#addressWaitTimer = null;
			}
			this.#addressWaitExpiredIds.clear();
			this.#addressWaitDeadlines.clear();
		}
		#handleAddressWaitOver = () => {
			this.#addressWaitTimer = null;
			const now = Date.now();
			this.#addressWaitDeadlines.forEach((deadline, checkInId) => {
				if (deadline <= now) {
					this.#addressWaitDeadlines.delete(checkInId);
					this.#addressWaitExpiredIds.add(checkInId);
				}
			});
			this.#scheduleAddressWait();
			this.#rebuildTimeline();
		};
		#rebuildTimeline() {
			const day = this.#day;
			const view = this.#view;
			if (day === null || view === null) {
				return;
			}
			this.#view = {
				...view,
				...buildDayTimeline(day, this.#isAddressWaitExpired)
			};
			this.#pushDay();
		}
		#applyAddresses = addresses => {
			const day = this.#day;
			if (day === null) {
				return;
			}
			const patched = stafftrack_routeView.patchAddresses(day.markers, day.track, addresses);
			if (patched === null) {
				return;
			}
			this.#day = {
				...day,
				markers: patched.markers,
				track: patched.track
			};
			this.#syncAddressWait(this.#day);
			this.#rebuildTimeline();
		};
		#setState(state) {
			this.#state = state;
			this.#panel?.setState(state);
			this.#onStateChange?.(state, this.#day);
		}
		#mountPanel() {
			if (this.#panelLoading !== null || this.#container === null) {
				return;
			}
			this.#panelHost = main_core.Tag.render`<div class="stafftrack-offices-route-panel" data-testid="stafftrack-offices-route-panel"></div>`;
			main_core.Dom.attr(this.#panelHost, MAP_OVERLAY_ATTRIBUTE, true);
			main_core.Dom.append(this.#panelHost, this.#container);
			this.#panelLoading = this.#loadPanel();
		}
		async #loadPanel() {
			const extension = await main_core.Runtime.loadExtension(TIMELINE_EXTENSION).catch(() => null);
			const {
				RouteTimeline
			} = extension ?? {};
			const host = this.#panelHost;
			if (host === null) {
				return;
			}
			if (!main_core.Type.isFunction(RouteTimeline)) {
				this.#panelLoading = null;
				this.#showPanelError();
				return;
			}
			this.#panel = new RouteTimeline(host, {
				onRowSelect: this.#handleRowSelect,
				onRetry: this.#handleRetry,
				onCollapsedChange: this.#handlePanelCollapsedChange
			});
			this.#panel.setState(this.#state);
			this.#pushDay();
			this.#panel.selectRow(this.#selectedCheckInId);
		}
		#showPanelError() {
			const host = this.#panelHost;
			if (host === null) {
				return;
			}
			const retryOptions = {
				useAirDesign: true,
				text: main_core.Loc.getMessage('STAFFTRACK_ROUTE_MODE_PANEL_RETRY') ?? '',
				style: ui_buttons.AirButtonStyle.OUTLINE,
				size: ui_buttons.ButtonSize.SMALL,
				dataset: {
					testid: PANEL_RETRY_TEST_ID
				}
			};
			const retry = new ui_buttons.Button(retryOptions);
			main_core.Event.bind(retry.getContainer(), 'click', this.#handlePanelRetry);
			main_core.Dom.clean(host);
			main_core.Dom.append(main_core.Tag.render`
				<div class="stafftrack-route-mode-panel-error" data-testid="${PANEL_ERROR_TEST_ID}">
					<div class="stafftrack-route-mode-panel-error__text">
						${main_core.Loc.getMessage('STAFFTRACK_ROUTE_MODE_PANEL_LOAD_ERROR') ?? ''}
					</div>
					${retry.render()}
				</div>
			`, host);
		}
		#handlePanelRetry = () => {
			if (this.#panelLoading !== null || this.#panelHost === null) {
				return;
			}
			main_core.Dom.clean(this.#panelHost);
			this.#panelLoading = this.#loadPanel();
		};
		#unmountPanel() {
			this.#panel?.destroy();
			this.#panel = null;
			this.#panelLoading = null;
			if (this.#panelHost !== null) {
				main_core.Dom.remove(this.#panelHost);
				this.#panelHost = null;
			}
		}
		#pushDay() {
			const view = this.#view;
			this.#panel?.setDay(view?.rows ?? [], view?.summary ?? null, this.#day?.employee ?? null, {
				colors: dayColorsOf(this.#palette),
				isDayClosed: this.#day?.isDayClosed === true
			});
		}
		#restoreSelection(scrollPanel) {
			const checkInId = this.#selectedCheckInId;
			this.#layer.setActive(this.#markerIdOf(checkInId));
			if (scrollPanel) {
				this.#panel?.selectRow(checkInId);
			}
		}
		#markerIdOf(checkInId) {
			if (checkInId === null) {
				return null;
			}
			return this.#view?.assets.markerIdByCheckInId.get(checkInId) ?? null;
		}
		#handleRowSelect = checkInId => {
			this.#selectedCheckInId = checkInId;
			this.#layer.setActive(this.#markerIdOf(checkInId));
			if (checkInId !== null) {
				this.#layer.centerOn(checkInId, {
					maxZoom: CENTER_MAX_ZOOM
				});
			}
		};
		#handleMarkerClick = event => {
			const checkInId = event.getData()?.checkInId ?? null;
			this.#selectedCheckInId = checkInId;
			this.#layer.setActive(this.#markerIdOf(checkInId));
			this.#panel?.selectRow(checkInId);
		};
		#handlePanelCollapsedChange = isCollapsed => {
			if (this.#panelHost === null) {
				return;
			}
			if (isCollapsed) {
				main_core.Dom.addClass(this.#panelHost, PANEL_COLLAPSED_CLASS);
			} else {
				main_core.Dom.removeClass(this.#panelHost, PANEL_COLLAPSED_CLASS);
			}
		};
		#handleRetry = () => {
			void this.reload();
		};
	}

	exports.ROUTE_ACCESS_DENIED = ROUTE_ACCESS_DENIED;
	exports.ROUTE_MARKER_CLICK_EVENT = ROUTE_MARKER_CLICK_EVENT;
	exports.ROUTE_REQUEST_FAILED = ROUTE_REQUEST_FAILED;
	exports.RouteApi = RouteApi;
	exports.RouteLayer = RouteLayer;
	exports.RouteMode = RouteMode;
	exports.RouteModeState = RouteModeState;
	exports.buildDayAssets = buildDayAssets;
	exports.routeApi = routeApi;

})(this.BX.Stafftrack = this.BX.Stafftrack || {}, BX, BX.UI, BX.Stafftrack.RouteView, BX.Event, BX.Location.Core, BX.Location.CheckIn);
//# sourceMappingURL=route-mode.bundle.js.map
