import { interpolatePoint, projectionFraction } from './route-projection';
import { distanceMeters, type RouteCoords, type RouteSegment } from './route-segmenter';

const METERS_PER_DEGREE = 111_320;
const MIN_CELL_DEGREES = 1e-7;
const MIN_LONGITUDE_SCALE = 0.01;
const TARGET_EDGES_PER_CELL = 2;
const MAX_CELLS_PER_EDGE = 8;

export type RouteAnchorIndex = {
	anchor: (coords: RouteCoords) => RouteCoords,
};

type Edge = {
	from: RouteCoords,
	to: RouteCoords,
};

type EdgeGrid = {
	minLat: number,
	minLon: number,
	cellLat: number,
	cellLon: number,
	cols: number,
	rows: number,
	lonScale: number,
	cells: Map<number, number[]>,
	spread: number[],
};

type Nearest = {
	distance: number,
	index: number,
	coords: RouteCoords,
};

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

const clamp = (value: number, max: number): number => Math.max(0, Math.min(max, value));

function collectEdges(line: RouteSegment[]): Edge[]
{
	const edges: Edge[] = [];

	line.forEach((segment) => {
		for (let index = 0; index < segment.points.length - 1; index++)
		{
			edges.push({ from: segment.points[index], to: segment.points[index + 1] });
		}
	});

	return edges;
}

const cellRow = (grid: EdgeGrid, lat: number): number => clamp(
	Math.floor((lat - grid.minLat) / grid.cellLat),
	grid.rows - 1,
);

const cellCol = (grid: EdgeGrid, lon: number): number => clamp(
	Math.floor((lon - grid.minLon) / grid.cellLon),
	grid.cols - 1,
);

function placeEdge(grid: EdgeGrid, edge: Edge, index: number): void
{
	const fromRow = cellRow(grid, Math.min(edge.from[0], edge.to[0]));
	const toRow = cellRow(grid, Math.max(edge.from[0], edge.to[0]));
	const fromCol = cellCol(grid, Math.min(edge.from[1], edge.to[1]));
	const toCol = cellCol(grid, Math.max(edge.from[1], edge.to[1]));

	if ((toRow - fromRow + 1) * (toCol - fromCol + 1) > MAX_CELLS_PER_EDGE)
	{
		grid.spread.push(index);

		return;
	}

	for (let row = fromRow; row <= toRow; row++)
	{
		for (let col = fromCol; col <= toCol; col++)
		{
			const key = (row * grid.cols) + col;
			const bucket = grid.cells.get(key);

			if (bucket === undefined)
			{
				grid.cells.set(key, [index]);
			}
			else
			{
				bucket.push(index);
			}
		}
	}
}

function buildGrid(edges: Edge[]): EdgeGrid
{
	let minLat = Infinity;
	let maxLat = -Infinity;
	let minLon = Infinity;
	let maxLon = -Infinity;

	edges.forEach((edge) => {
		minLat = Math.min(minLat, edge.from[0], edge.to[0]);
		maxLat = Math.max(maxLat, edge.from[0], edge.to[0]);
		minLon = Math.min(minLon, edge.from[1], edge.to[1]);
		maxLon = Math.max(maxLon, edge.from[1], edge.to[1]);
	});

	const lonScale = Math.max(
		Math.cos(toRadians(Math.max(Math.abs(minLat), Math.abs(maxLat)))),
		MIN_LONGITUDE_SCALE,
	);
	const side = Math.max(1, Math.ceil(Math.sqrt(edges.length / TARGET_EDGES_PER_CELL)));
	const cellLat = Math.max((maxLat - minLat) / side, MIN_CELL_DEGREES);
	const cellLon = Math.max((maxLon - minLon) / side, cellLat / lonScale);
	const grid: EdgeGrid = {
		minLat,
		minLon,
		cellLat,
		cellLon,
		cols: Math.max(1, Math.ceil((maxLon - minLon) / cellLon)),
		rows: Math.max(1, Math.ceil((maxLat - minLat) / cellLat)),
		lonScale,
		cells: new Map(),
		spread: [],
	};

	edges.forEach((edge, index) => placeEdge(grid, edge, index));

	return grid;
}

function ringLowerBound(grid: EdgeGrid, ring: number): number
{
	const steps = Math.max(0, ring - 1);
	const cellSide = Math.min(grid.cellLat, grid.cellLon * grid.lonScale);

	return steps * cellSide * METERS_PER_DEGREE;
}

function considerEdges(edges: Edge[], indexes: number[], coords: RouteCoords, nearest: Nearest): Nearest
{
	return indexes.reduce((best: Nearest, index: number) => {
		const edge = edges[index];
		const projected = interpolatePoint(edge.from, edge.to, projectionFraction(coords, edge.from, edge.to));
		const distance = distanceMeters(coords, projected);
		const isCloser = distance < best.distance || (distance === best.distance && index < best.index);

		return isCloser ? { distance, index, coords: projected } : best;
	}, nearest);
}

function considerRing(
	edges: Edge[],
	grid: EdgeGrid,
	center: { col: number, row: number },
	ring: number,
	coords: RouteCoords,
	nearest: Nearest,
): Nearest
{
	const minRow = center.row - ring;
	const maxRow = center.row + ring;
	const minCol = center.col - ring;
	const maxCol = center.col + ring;
	let best = nearest;

	for (let row = Math.max(0, minRow); row <= Math.min(grid.rows - 1, maxRow); row++)
	{
		const step = row === minRow || row === maxRow || ring === 0 ? 1 : ring * 2;

		for (let col = minCol; col <= maxCol; col += step)
		{
			const bucket = col < 0 || col >= grid.cols ? undefined : grid.cells.get((row * grid.cols) + col);

			if (bucket !== undefined)
			{
				best = considerEdges(edges, bucket, coords, best);
			}
		}
	}

	return best;
}

function nearestOnLine(edges: Edge[], grid: EdgeGrid, coords: RouteCoords): RouteCoords
{
	const center = { col: cellCol(grid, coords[1]), row: cellRow(grid, coords[0]) };
	const maxRing = grid.cols + grid.rows;
	let nearest = considerEdges(edges, grid.spread, coords, { distance: Infinity, index: -1, coords });

	for (let ring = 0; ring <= maxRing; ring++)
	{
		if (nearest.index >= 0 && ringLowerBound(grid, ring) > nearest.distance)
		{
			break;
		}

		nearest = considerRing(edges, grid, center, ring, coords, nearest);
	}

	return nearest.coords;
}

export function createRouteAnchorIndex(line: RouteSegment[]): RouteAnchorIndex
{
	const edges = collectEdges(line);

	if (edges.length === 0)
	{
		return { anchor: (coords: RouteCoords) => coords };
	}

	const grid = buildGrid(edges);

	return { anchor: (coords: RouteCoords) => nearestOnLine(edges, grid, coords) };
}
