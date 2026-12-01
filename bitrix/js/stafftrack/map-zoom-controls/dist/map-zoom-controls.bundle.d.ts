/* eslint-disable */
type MapZoomControlsOptions = {
	engine: MapZoomSurface;
	container: HTMLElement;
	testIdPrefix: string;
	overlayAttribute?: string;
	fit?: MapZoomFitOptions;
};

type MapZoomSurface = {
	zoomIn: () => void;
	zoomOut: () => void;
	getZoom: () => number | null;
	getZoomRange: () => MapZoomRange | null;
};

type MapZoomRange = {
	min: number;
	max: number;
};

type MapZoomFitOptions = {
	label: string;
	testId: string;
	onClick: () => void;
};

declare namespace BX.Stafftrack {
	class MapZoomControls {
		constructor(options: MapZoomControlsOptions);
		destroy(): void;
	}
}
