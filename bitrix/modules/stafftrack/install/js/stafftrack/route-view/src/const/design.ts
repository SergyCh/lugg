export const ROUTE_LINE_WEIGHT = 6;
export const ROUTE_LINE_KANT = 2;
export const ROUTE_DASH_WEIGHT = 5;
export const ROUTE_DASH_PATTERN: [number, number] = [8, 6];

export const HEADING_CANDIDATE_STEP_METERS = 50;
export const HEADING_MAX_CANDIDATES = 120;
export const HEADING_SETTLE_MS = 900;
export const ROUTE_FULLY_VISIBLE_MARGIN_PX = 24;

export const ROUTE_APPEAR_DROP_OFFSET_PX = 30;
export const ROUTE_APPEAR_DROP_MS = 140;
export const ROUTE_APPEAR_FIT_MS = 700;
export const ROUTE_APPEAR_FIT_WAIT_MS = 750;
export const ROUTE_APPEAR_DROP_SETTLE_MS = 220;
export const ROUTE_APPEAR_GROW_TOTAL_MS = 1400;
export const ROUTE_APPEAR_MIN_SEGMENT_MS = 120;
export const ROUTE_GROW_ANIMATION_MS = 600;

export type MapPalette = {
	primary: string,
	success: string,
	grey: string,
	warning: string,
	white: string,
	kant: string,
	surface: string,
	softBlue1: string,
	softBlue2: string,
	heading: string,
};

export const LIGHT_MAP_PALETTE: Readonly<MapPalette> = Object.freeze({
	primary: '#0075ff',
	success: '#1bce7b',
	grey: '#909090',
	warning: '#faa72c',
	white: '#ffffff',
	kant: '#ffffff',
	surface: '#ffffff',
	softBlue1: '#c4e6ff',
	softBlue2: '#e6f4ff',
	heading: '#555555',
});
