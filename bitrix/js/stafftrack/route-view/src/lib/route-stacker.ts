import { MarkerType } from 'location.check-in';

import { STACK_RADIUS_METERS } from '../const/thresholds';
import { distanceMeters, type RouteCoords } from './route-segmenter';

export type RouteMarker = {
	id: string | number,
	coords: RouteCoords,
	isManual: boolean,
};

export type RouteStack = {
	type: string,
	count: number,
	coords: RouteCoords,
	points: RouteMarker[],
};

export type RouteStackItem = {
	point?: RouteMarker,
	stack?: RouteStack,
};

export { STACK_RADIUS_METERS } from '../const/thresholds';

const METERS_PER_DEGREE = 111_320;
const MIN_CELL_METERS = 1;
const MIN_LONGITUDE_SCALE = 0.01;

type StackGroup = {
	order: number,
	points: RouteMarker[],
	sumLat: number,
	sumLng: number,
	centroid: RouteCoords,
	cell: string,
};

type CentroidGrid = {
	cellLat: number,
	cellLon: number,
	buckets: Map<string, StackGroup[]>,
};

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

function createCentroidGrid(markers: RouteMarker[], radiusMeters: number): CentroidGrid
{
	const maxAbsLat = markers.reduce((top, marker) => Math.max(top, Math.abs(marker.coords[0])), 0);
	const lonScale = Math.max(Math.cos(toRadians(maxAbsLat)), MIN_LONGITUDE_SCALE);
	const cellLat = Math.max(radiusMeters, MIN_CELL_METERS) / METERS_PER_DEGREE;

	return { cellLat, cellLon: cellLat / lonScale, buckets: new Map() };
}

const cellKeyOf = (grid: CentroidGrid, coords: RouteCoords): string => (
	`${Math.floor(coords[0] / grid.cellLat)}:${Math.floor(coords[1] / grid.cellLon)}`
);

function neighbourGroups(grid: CentroidGrid, coords: RouteCoords): StackGroup[]
{
	const row = Math.floor(coords[0] / grid.cellLat);
	const col = Math.floor(coords[1] / grid.cellLon);
	const found: StackGroup[] = [];

	for (let rowShift = -1; rowShift <= 1; rowShift++)
	{
		for (let colShift = -1; colShift <= 1; colShift++)
		{
			const bucket = grid.buckets.get(`${row + rowShift}:${col + colShift}`);

			if (bucket !== undefined)
			{
				found.push(...bucket);
			}
		}
	}

	return found;
}

function nearestGroup(grid: CentroidGrid, coords: RouteCoords, radiusMeters: number): StackGroup | null
{
	let earliest: StackGroup | null = null;

	neighbourGroups(grid, coords).forEach((group) => {
		if (distanceMeters(group.centroid, coords) > radiusMeters)
		{
			return;
		}

		if (earliest === null || group.order < earliest.order)
		{
			earliest = group;
		}
	});

	return earliest;
}

function addToBucket(grid: CentroidGrid, group: StackGroup): void
{
	const bucket = grid.buckets.get(group.cell);

	if (bucket === undefined)
	{
		grid.buckets.set(group.cell, [group]);

		return;
	}

	bucket.push(group);
}

function removeFromBucket(grid: CentroidGrid, group: StackGroup): void
{
	const bucket = grid.buckets.get(group.cell) ?? [];
	const at = bucket.indexOf(group);

	if (at >= 0)
	{
		bucket.splice(at, 1);
	}
}

export function stackRoutePoints(markers: RouteMarker[], radiusMeters: number = STACK_RADIUS_METERS): RouteStackItem[]
{
	const groups: StackGroup[] = [];
	const grid = createCentroidGrid(markers, radiusMeters);

	markers.forEach((marker) => {
		const group = nearestGroup(grid, marker.coords, radiusMeters);

		if (group !== null)
		{
			group.points.push(marker);
			group.sumLat += marker.coords[0];
			group.sumLng += marker.coords[1];
			group.centroid = [group.sumLat / group.points.length, group.sumLng / group.points.length];

			const cell = cellKeyOf(grid, group.centroid);

			if (cell !== group.cell)
			{
				removeFromBucket(grid, group);
				group.cell = cell;
				addToBucket(grid, group);
			}

			return;
		}

		const created: StackGroup = {
			order: groups.length,
			points: [marker],
			sumLat: marker.coords[0],
			sumLng: marker.coords[1],
			centroid: marker.coords,
			cell: cellKeyOf(grid, marker.coords),
		};

		groups.push(created);
		addToBucket(grid, created);
	});

	return groups.map((group) => {
		if (group.points.length === 1)
		{
			return { point: group.points[0] };
		}

		return {
			stack: {
				type: MarkerType.STACK,
				count: group.points.length,
				coords: group.centroid,
				points: group.points,
			},
		};
	});
}
