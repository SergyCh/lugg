import { Type } from 'main.core';

import { GAP_DISTANCE_METERS, GAP_THRESHOLD_SEC } from '../const/thresholds';

export type RouteCoords = [number, number];

export type RoutePoint = {
	ts: number,
	coords: RouteCoords,
	gapBefore?: boolean,
};

export type RouteSegment = {
	gap: boolean,
	points: RouteCoords[],
	times: number[],
};

const EARTH_RADIUS_METERS = 6_371_000;

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

export function distanceMeters(a: RouteCoords, b: RouteCoords): number
{
	const deltaLat = toRadians(b[0] - a[0]);
	const deltaLng = toRadians(b[1] - a[1]);
	const haversine = (Math.sin(deltaLat / 2) ** 2)
		+ (Math.cos(toRadians(a[0])) * Math.cos(toRadians(b[0])) * (Math.sin(deltaLng / 2) ** 2));

	return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(haversine)));
}

function isGapBetween(previous: RoutePoint, next: RoutePoint): boolean
{
	if (Type.isBoolean(next.gapBefore))
	{
		return next.gapBefore;
	}

	return (next.ts - previous.ts) > GAP_THRESHOLD_SEC
		&& distanceMeters(previous.coords, next.coords) > GAP_DISTANCE_METERS;
}

export function buildRouteSegments(track: RoutePoint[]): RouteSegment[]
{
	if (!Array.isArray(track) || track.length < 2)
	{
		return [];
	}

	const segments: RouteSegment[] = [];
	let current: RouteSegment = { gap: false, points: [track[0].coords], times: [track[0].ts] };

	for (let index = 1; index < track.length; index++)
	{
		const previous = track[index - 1];
		const next = track[index];

		if (isGapBetween(previous, next))
		{
			segments.push(
				current,
				{ gap: true, points: [previous.coords, next.coords], times: [previous.ts, next.ts] },
			);
			current = { gap: false, points: [next.coords], times: [next.ts] };
		}
		else
		{
			current.points.push(next.coords);
			current.times.push(next.ts);
		}
	}

	segments.push(current);

	return segments;
}
