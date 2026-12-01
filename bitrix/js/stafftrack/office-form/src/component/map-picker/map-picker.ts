import { Loc, Text } from 'main.core';
import { defineComponent, markRaw, type PropType } from 'ui.vue3';

import { type OSM } from 'location.osm';
import { MapZoomControls } from 'stafftrack.map-zoom-controls';

import {
	OfficeFormMapEngine,
	POINT_ZOOM,
	type LatLng,
} from '../../lib/map-engine/map-engine';
import { type MapPoint } from '../../model/office-form/types';

import './map-picker.css';

export type MapView = {
	center: MapPoint,
	zoom: number | null,
};

export type MapPick = MapPoint & {
	by: 'map',
};

type MapPickerData = {
	engine: OfficeFormMapEngine | null,
	zoomControls: MapZoomControls | null,
	resizeObserver: ResizeObserver | null,
	isMapReady: boolean,
	shownPoint: MapPoint | null,
};

function toLatLng(point: MapPoint): LatLng
{
	return [point.latitude, point.longitude];
}

export function isSamePoint(first: MapPoint | null, second: MapPoint | null): boolean
{
	return first?.latitude === second?.latitude && first?.longitude === second?.longitude;
}

export const MapPicker = defineComponent({
	name: 'StafftrackOfficeFormMapPicker',
	props: {
		source: {
			type: Object as PropType<OSM | null>,
			default: null,
		},
		mapView: {
			type: Object as PropType<MapView>,
			required: true,
		},
		point: {
			type: Object as PropType<MapPoint | null>,
			default: null,
		},
	},
	emits: ['pick'],
	setup(): { containerId: string }
	{
		return {
			containerId: `stafftrack-office-form-map-${Text.getRandom(8).toLowerCase()}`,
		};
	},
	data(): MapPickerData
	{
		return {
			engine: null,
			zoomControls: null,
			resizeObserver: null,
			isMapReady: false,
			shownPoint: this.point,
		};
	},
	watch: {
		point(point: MapPoint | null): void
		{
			if (point === null || isSamePoint(point, this.shownPoint))
			{
				return;
			}

			this.shownPoint = point;
			if (this.isMapReady)
			{
				this.engine?.showPoint(toLatLng(point));
			}
		},
	},
	mounted(): void
	{
		const engine = this.findEngine();
		if (engine)
		{
			// Vue proxies would break the private fields of the engine
			this.engine = markRaw(engine);
			this.zoomControls = markRaw(new MapZoomControls({
				engine,
				container: this.$refs.frame as HTMLElement,
				testIdPrefix: 'stafftrack-office-form-map',
			}));
			this.whenMapHasSize(() => this.initMap(engine));
		}
	},
	beforeUnmount(): void
	{
		this.resizeObserver?.disconnect();
		this.zoomControls?.destroy();
		this.engine?.destroy();
	},
	methods: {
		findEngine(): OfficeFormMapEngine | null
		{
			const engine = this.source?.checkinMap;

			return engine instanceof OfficeFormMapEngine ? engine : null;
		},
		whenMapHasSize(callback: () => void): void
		{
			// The engine builds the map by a document selector, so the slider must insert the form first
			const container = this.$refs.map as HTMLElement;
			if (container.isConnected && container.offsetWidth > 0)
			{
				callback();

				return;
			}

			const resizeObserver = new ResizeObserver(() => {
				if (!container.isConnected || container.offsetWidth === 0)
				{
					return;
				}

				resizeObserver.disconnect();
				this.resizeObserver = null;
				callback();
			});
			this.resizeObserver = markRaw(resizeObserver);
			resizeObserver.observe(container);
		},
		initMap(engine: OfficeFormMapEngine): void
		{
			const center = this.shownPoint ?? this.mapView.center;

			engine.init({
				containerId: `#${this.containerId}`,
				mapCenter: toLatLng(center),
				mapZoom: this.shownPoint ? POINT_ZOOM : this.mapView.zoom,
			});
			engine.enablePointPicking(this.handlePick);

			if (this.shownPoint)
			{
				engine.placePoint(toLatLng(this.shownPoint));
			}

			(this.$refs.map as HTMLElement).querySelector('canvas')?.setAttribute(
				'aria-label',
				Loc.getMessage('STAFFTRACK_OFFICE_FORM_MAP_ARIA_LABEL') ?? '',
			);
			this.isMapReady = true;
		},
		handlePick([latitude, longitude]: LatLng): void
		{
			this.shownPoint = { latitude, longitude };
			this.$emit('pick', { latitude, longitude, by: 'map' });
		},
	},
	template: `
		<div ref="frame" class="stafftrack-office-form-map-picker__frame">
			<div
				ref="map"
				:id="containerId"
				class="stafftrack-office-form-map-picker"
				data-testid="stafftrack-office-form-map"
			/>
		</div>
	`,
});
