import { EventEmitter } from 'main.core.events';
import { CheckInEngineRegistry } from 'location.osm';
import { CheckInMapServiceMapLibre } from 'location.osm.check-in-maplibre';
import { maplibregl } from 'location.osm.maplibre';
import { type MapZoomRange } from 'stafftrack.map-zoom-controls';

export const OFFICE_FORM_MAP_ENGINE_CODE = 'stafftrack-office-form';

export const POINT_ZOOM = 16;

// [latitude, longitude], the coordinate order of the check-in engines
export type LatLng = [number, number];

type LngLatLike = {
	lat: number,
	lng: number,
};

type MapLibreMarker = {
	setLngLat(lngLat: number[]): MapLibreMarker,
	getLngLat(): LngLatLike,
	addTo(map: unknown): MapLibreMarker,
	on(type: string, handler: () => void): unknown,
	getElement(): HTMLElement,
	remove(): void,
};

export class OfficeFormMapEngine extends CheckInMapServiceMapLibre
{
	#marker: MapLibreMarker | null = null;
	#onPick: ((coords: LatLng) => void) | null = null;

	sendEvent(type: string, data: Record<string, unknown> = {}): void
	{
		EventEmitter.emit(this, type, data);
	}

	enablePointPicking(onPick: (coords: LatLng) => void): void
	{
		this.#onPick = onPick;
		this.mapInstance?.on('click', this.#handleMapClick);
	}

	placePoint(coords: LatLng): void
	{
		this.#placeMarker(coords);
	}

	showPoint(coords: LatLng): void
	{
		this.#placeMarker(coords);
		this.mapInstance?.easeTo({
			center: this.toLngLat(coords),
			zoom: Math.max(this.mapInstance.getZoom(), POINT_ZOOM),
		});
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

	destroy(): void
	{
		this.mapInstance?.off('click', this.#handleMapClick);
		this.#marker?.remove();
		this.#marker = null;
		this.#onPick = null;
		super.destroy();
	}

	#handleMapClick = (event: { lngLat: LngLatLike }): void => {
		this.#pick(event.lngLat);
	};

	#handleMarkerDragEnd = (): void => {
		if (this.#marker)
		{
			this.#pick(this.#marker.getLngLat());
		}
	};

	#pick({ lat, lng }: LngLatLike): void
	{
		const coords: LatLng = [lat, lng];

		this.#placeMarker(coords);
		this.#onPick?.(coords);
	}

	#placeMarker(coords: LatLng): void
	{
		if (this.#marker)
		{
			this.#marker.setLngLat(this.toLngLat(coords));

			return;
		}

		const marker: MapLibreMarker = new maplibregl.Marker({ draggable: true })
			.setLngLat(this.toLngLat(coords))
			.addTo(this.mapInstance);
		// on() answers a subscription, not the marker, so it is not chained
		marker.on('dragend', this.#handleMarkerDragEnd);
		OfficeFormMapEngine.#hideFromAssistiveTech(marker.getElement());
		this.#marker = marker;
	}

	// The marker only repeats the point the address field describes, and no key moves it:
	// MapLibre's own button role and English name would promise an action that does not exist
	static #hideFromAssistiveTech(markerElement: HTMLElement): void
	{
		markerElement.removeAttribute('role');
		markerElement.removeAttribute('aria-label');
		markerElement.setAttribute('aria-hidden', 'true');
	}
}

CheckInEngineRegistry.register(OFFICE_FORM_MAP_ENGINE_CODE, OfficeFormMapEngine);
