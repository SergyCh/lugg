import { EventEmitter } from 'main.core.events';
import { CheckInMapEventType } from 'location.core';
import { CheckInEngineRegistry } from 'location.osm';
import { CheckInMapServiceMapLibre } from 'location.osm.check-in-maplibre';
import { type MapZoomRange } from 'stafftrack.map-zoom-controls';

import { MapLicenceLink } from '../map-licence-link';

export const OFFICES_MAP_ENGINE_CODE = 'stafftrack-offices';

export type MapPoint = {
	latitude: number,
	longitude: number,
};

const CAMERA_MOVE_END_EVENT = 'moveend';
const CAMERA_MOVE_EVENTS: string[] = ['move'];
const CAMERA_SETTLED_EVENTS: string[] = ['zoomend', 'rotateend', 'pitchend'];
const MAP_IDLE_EVENT = 'idle';
const USER_MOVE_EVENTS: string[] = ['movestart'];

type CameraHandler = () => void;

type CameraMoveEvent = {
	originalEvent?: Event,
};

export type PanOptions = {
	duration: number,
};

type MapLayer = {
	id: string | number,
	config: Record<string, unknown>,
};

type CameraSubscription = {
	events: string[],
	handler: CameraHandler,
};

export class OfficesMapEngine extends CheckInMapServiceMapLibre
{
	#pendingCameraSubscriptions: Set<CameraSubscription> = new Set();
	#pendingSettleAttachments: Set<CameraHandler> = new Set();
	#isStyleReady: boolean = false;
	#headingLayersAddedHandlers: Set<CameraHandler> = new Set();

	sendEvent(type: string, data: Record<string, unknown> = {}): void
	{
		if (type === CheckInMapEventType.MAP_LOADED)
		{
			this.#isStyleReady = true;
			this.#attachPendingCameraSubscriptions();
			this.#attachPendingSettleHandlers();
			this.#attachLicenceLink();
		}

		EventEmitter.emit(this, type, data);
	}

	destroy(): void
	{
		this.#isStyleReady = false;
		super.destroy();
	}

	addLayers(layers: MapLayer[]): void
	{
		super.addLayers(layers);

		if (!Array.isArray(layers) || !this.#hasHeadingLayer(layers))
		{
			return;
		}

		queueMicrotask(() => {
			this.#headingLayersAddedHandlers.forEach((handler) => handler());
		});
	}

	subscribeToHeadingLayersAdded(handler: CameraHandler): () => void
	{
		this.#headingLayersAddedHandlers.add(handler);

		return () => {
			this.#headingLayersAddedHandlers.delete(handler);
		};
	}

	isStyleReady(): boolean
	{
		return this.#isStyleReady;
	}

	getMapContainer(): HTMLElement | null
	{
		return this.mapInstance?.getContainer() ?? null;
	}

	getCenter(): MapPoint | null
	{
		const center = this.mapInstance?.getCenter();
		if (!center)
		{
			return null;
		}

		return {
			latitude: center.lat,
			longitude: center.lng,
		};
	}

	getZoom(): number | null
	{
		return this.mapInstance?.getZoom() ?? null;
	}

	getZoomRange(): MapZoomRange | null
	{
		if (!this.mapInstance)
		{
			return null;
		}

		return {
			min: this.mapInstance.getMinZoom(),
			max: this.mapInstance.getMaxZoom(),
		};
	}

	resize(): void
	{
		this.mapInstance?.resize();
	}

	whenCameraSettled(handler: CameraHandler): () => void
	{
		const map = this.mapInstance;

		if (!map?.isMoving())
		{
			handler();

			return () => {};
		}

		map.once(CAMERA_MOVE_END_EVENT, handler);

		return () => map.off(CAMERA_MOVE_END_EVENT, handler);
	}

	onceSettled(handler: CameraHandler): () => void
	{
		let isWithdrawn = false;
		let detach: () => void = () => {};

		const attach = (): void => {
			if (!isWithdrawn)
			{
				detach = this.#waitForIdle(handler);
			}
		};

		if (this.mapInstance === null)
		{
			this.#pendingSettleAttachments.add(attach);
		}
		else
		{
			attach();
		}

		return () => {
			isWithdrawn = true;
			this.#pendingSettleAttachments.delete(attach);
			detach();
		};
	}

	panBy(offset: [number, number], options: PanOptions): void
	{
		this.mapInstance?.panBy(offset, {
			duration: options.duration,
			animate: options.duration > 0,
		});
	}

	subscribeToUserMove(handler: CameraHandler): () => void
	{
		return this.#subscribeToCamera(USER_MOVE_EVENTS, (event?: CameraMoveEvent) => {
			if (event?.originalEvent)
			{
				handler();
			}
		});
	}

	subscribeToCameraMove(handler: CameraHandler): () => void
	{
		return this.#subscribeToCamera(CAMERA_MOVE_EVENTS, handler);
	}

	subscribeToCameraSettled(handler: CameraHandler): () => void
	{
		return this.#subscribeToCamera(CAMERA_SETTLED_EVENTS, handler);
	}

	getMarkerElements(ids: string[]): HTMLElement[]
	{
		return ids
			.map((id) => this.markers.get(id)?.getElement())
			.filter((element): element is HTMLElement => element instanceof HTMLElement);
	}

	#waitForIdle(handler: CameraHandler): () => void
	{
		const map = this.mapInstance;

		map.once(MAP_IDLE_EVENT, handler);
		map.triggerRepaint?.();

		return () => map.off(MAP_IDLE_EVENT, handler);
	}

	#subscribeToCamera(events: string[], handler: CameraHandler): () => void
	{
		const subscription: CameraSubscription = { events, handler };

		if (this.mapInstance === null)
		{
			this.#pendingCameraSubscriptions.add(subscription);
		}
		else
		{
			events.forEach((event) => this.mapInstance.on(event, handler));
		}

		return () => {
			this.#pendingCameraSubscriptions.delete(subscription);
			events.forEach((event) => this.mapInstance?.off(event, handler));
		};
	}

	#hasHeadingLayer(layers: MapLayer[]): boolean
	{
		const headingLayerIds = new Set(this.getHeadingLayerIds());

		return layers.some((layer) => headingLayerIds.has(layer?.id));
	}

	#attachLicenceLink(): void
	{
		const container = this.getMapContainer();
		if (container)
		{
			MapLicenceLink.attach(container);
		}
	}

	#attachPendingCameraSubscriptions(): void
	{
		this.#pendingCameraSubscriptions.forEach(({ events, handler }) => {
			events.forEach((event) => this.mapInstance?.on(event, handler));
		});
		this.#pendingCameraSubscriptions.clear();
	}

	#attachPendingSettleHandlers(): void
	{
		if (!this.mapInstance)
		{
			return;
		}

		const attachments = [...this.#pendingSettleAttachments];
		this.#pendingSettleAttachments.clear();
		attachments.forEach((attach) => attach());
	}
}

CheckInEngineRegistry.register(OFFICES_MAP_ENGINE_CODE, OfficesMapEngine);
