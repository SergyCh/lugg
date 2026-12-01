import { type RouteMarker } from './route-stacker';

export type NumberedRouteMarker = RouteMarker & {
	markerId: string,
	num: number | null,
	type: string,
};

const ROUTE_POINT_MARKER_PREFIX = 'route-point-';
const ROUTE_STACK_MARKER_PREFIX = 'route-stack-';

export function getRoutePointMarkerId(pointId: string | number): string
{
	return `${ROUTE_POINT_MARKER_PREFIX}${pointId}`;
}

export function getRouteStackMarkerId(topPointId: string | number): string
{
	return `${ROUTE_STACK_MARKER_PREFIX}${topPointId}`;
}
