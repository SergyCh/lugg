import { type RouteAssets } from './route-assets';
import { type RouteCoords } from './route-segmenter';

export function collectRouteBounds({ layers, markers }: Pick<RouteAssets, 'layers' | 'markers'>): RouteCoords[]
{
	const bounds: RouteCoords[] = [];

	layers.forEach((layer) => {
		if (layer.config.type === 'polyline')
		{
			layer.config.points.forEach((point) => bounds.push(point));
		}
	});

	markers.forEach((marker) => bounds.push(marker.coords));

	return bounds;
}
