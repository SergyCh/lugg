import { MarkerType } from 'location.check-in';
import {
	type RouteAssets,
	type RouteCoords,
	type RouteLayerSpec,
	type RouteMapLayerSpec,
	type RouteMarkerAsset,
} from 'stafftrack.route-view';

import { isLineLayer, segmentIndexOf } from './route-appear';

export type RouteGrowPath = {
	layerId: string,
	path: RouteCoords[],
};

export type RouteDiff = {
	kind: 'grow' | 'redraw',
	grow: RouteGrowPath[],
	addLayers: RouteMapLayerSpec[],
	removeLayerIds: string[],
	upsertMarkers: RouteMarkerAsset[],
	removeMarkerIds: string[],
};

const redraw = (): RouteDiff => ({
	kind: 'redraw',
	grow: [],
	addLayers: [],
	removeLayerIds: [],
	upsertMarkers: [],
	removeMarkerIds: [],
});

const isSame = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

const isClosedDay = (assets: RouteAssets): boolean => (
	assets.markers.some((marker) => marker.type === MarkerType.FINISH_POINT)
);

const hasOnlyLengthened = (drawn: RouteLayerSpec, next: RouteLayerSpec): boolean => (
	next.config.points.length >= drawn.config.points.length
	&& isSame(next.config.points[0], drawn.config.points[0])
);

type LineChanges = Pick<RouteDiff, 'grow' | 'addLayers' | 'removeLayerIds'>;

function diffLines(drawn: RouteLayerSpec[], next: RouteLayerSpec[]): LineChanges | null
{
	const nextById = new Map(next.map((layer) => [layer.id, layer]));
	const drawnIds = new Set(drawn.map((layer) => layer.id));
	const lastIndex = Math.max(-1, ...drawn.map((layer) => segmentIndexOf(layer.id)));
	const grow: RouteGrowPath[] = [];
	let isRepainted = false;

	for (const layer of drawn)
	{
		const successor = nextById.get(layer.id);

		if (successor === undefined)
		{
			return null;
		}

		isRepainted ||= !isSame(successor.config.options, layer.config.options);

		if (isSame(successor.config.points, layer.config.points))
		{
			continue;
		}

		if (segmentIndexOf(layer.id) < lastIndex || !hasOnlyLengthened(layer, successor))
		{
			return null;
		}

		grow.push({ layerId: layer.id, path: successor.config.points });
	}

	const added = next.filter((layer) => !drawnIds.has(layer.id));

	if (added.some((layer) => segmentIndexOf(layer.id) <= lastIndex))
	{
		return null;
	}

	if (isRepainted)
	{
		return { grow, addLayers: next, removeLayerIds: drawn.map((layer) => layer.id) };
	}

	return { grow, addLayers: added, removeLayerIds: [] };
}

type MarkerChanges = Pick<RouteDiff, 'upsertMarkers' | 'removeMarkerIds'>;

function diffMarkers(drawn: RouteMarkerAsset[], next: RouteMarkerAsset[]): MarkerChanges
{
	const drawnById = new Map(drawn.map((marker) => [marker.id, marker]));
	const nextIds = new Set(next.map((marker) => marker.id));

	return {
		upsertMarkers: next.filter((marker) => !isSame(drawnById.get(marker.id), marker)),
		removeMarkerIds: drawn.filter((marker) => !nextIds.has(marker.id)).map((marker) => marker.id),
	};
}

export function diffRoute(drawn: RouteAssets, next: RouteAssets): RouteDiff
{
	if (isClosedDay(drawn) !== isClosedDay(next))
	{
		return redraw();
	}

	const lines = diffLines(
		drawn.layers.filter((layer) => isLineLayer(layer)),
		next.layers.filter((layer) => isLineLayer(layer)),
	);

	if (lines === null)
	{
		return redraw();
	}

	const isRestacked = lines.addLayers.length > 0;
	const drawnOthers = drawn.layers.filter((layer) => !isLineLayer(layer));
	const nextOthers = next.layers.filter((layer) => !isLineLayer(layer));
	const nextOtherIds = new Set(nextOthers.map((layer) => layer.id));
	const drawnOtherById = new Map(drawnOthers.map((layer) => [layer.id, layer]));

	return {
		kind: 'grow',
		grow: lines.grow,
		addLayers: [
			...lines.addLayers,
			...nextOthers.filter((layer) => isRestacked || !isSame(drawnOtherById.get(layer.id), layer)),
		],
		removeLayerIds: [
			...lines.removeLayerIds,
			...drawnOthers
				.filter((layer) => isRestacked || !nextOtherIds.has(layer.id))
				.map((layer) => layer.id),
		],
		...diffMarkers(drawn.markers, next.markers),
	};
}
