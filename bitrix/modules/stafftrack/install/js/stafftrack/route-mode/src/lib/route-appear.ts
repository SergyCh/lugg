import {
	distanceMeters,
	ROUTE_APPEAR_GROW_TOTAL_MS,
	ROUTE_APPEAR_MIN_SEGMENT_MS,
	type RouteCoords,
	type RouteLayerSpec,
	type RouteMapLayerSpec,
} from 'stafftrack.route-view';

export type GrowStep = {
	layerIds: string[],
	durationMs: number,
};

type GrowSegment = {
	index: number,
	layerIds: string[],
	lengthMeters: number,
};

const SEGMENT_INDEX = /-(\d+)$/;

export const isLineLayer = (layer: RouteMapLayerSpec): layer is RouteLayerSpec => layer.config.type === 'polyline';

function lengthMeters(points: RouteCoords[]): number
{
	let total = 0;

	for (let i = 1; i < points.length; i++)
	{
		total += distanceMeters(points[i - 1], points[i]);
	}

	return total;
}

export function segmentIndexOf(layerId: string): number
{
	const match = SEGMENT_INDEX.exec(layerId);

	return match ? Number(match[1]) : 0;
}

function lineSegmentsOf(layers: RouteMapLayerSpec[]): GrowSegment[]
{
	const byIndex = new Map<number, GrowSegment>();

	layers.filter((layer) => isLineLayer(layer)).forEach((layer) => {
		const index = segmentIndexOf(layer.id);
		const segment = byIndex.get(index) ?? { index, layerIds: [], lengthMeters: 0 };

		segment.layerIds.push(layer.id);
		segment.lengthMeters = Math.max(segment.lengthMeters, lengthMeters(layer.config.points));
		byIndex.set(index, segment);
	});

	return [...byIndex.values()].sort((a, b) => a.index - b.index);
}

export function planGrow(layers: RouteMapLayerSpec[]): GrowStep[]
{
	const segments = lineSegmentsOf(layers);
	const totalMeters = segments.reduce((sum, segment) => sum + segment.lengthMeters, 0);

	return segments.map((segment) => {
		const share = totalMeters > 0 ? segment.lengthMeters / totalMeters : 1 / segments.length;

		return {
			layerIds: segment.layerIds,
			durationMs: Math.max(ROUTE_APPEAR_MIN_SEGMENT_MS, Math.round(ROUTE_APPEAR_GROW_TOTAL_MS * share)),
		};
	});
}

export function seedLines(layers: RouteMapLayerSpec[]): RouteMapLayerSpec[]
{
	return layers.map((layer) => {
		if (!isLineLayer(layer) || layer.config.points.length === 0)
		{
			return layer;
		}

		const [first] = layer.config.points;

		return { ...layer, config: { ...layer.config, points: [first, first] } };
	});
}
