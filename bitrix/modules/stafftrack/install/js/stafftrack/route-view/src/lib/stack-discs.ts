import { type NumberedRouteMarker } from './marker-ids';

export const DiscKind = Object.freeze({
	MANUAL: 'manual',
	AUTO: 'auto',
});

export type RouteStackDisc = {
	kind: string,
	num?: number,
};

const discOf = (point: NumberedRouteMarker): RouteStackDisc => {
	if (point.isManual && point.num !== null)
	{
		return { kind: DiscKind.MANUAL, num: point.num };
	}

	return { kind: DiscKind.AUTO };
};

export function buildStackDiscs(points: NumberedRouteMarker[]): RouteStackDisc[]
{
	if (points.length === 0)
	{
		return [];
	}

	const top = points[points.length - 1];
	const rest = points.slice(0, -1).reverse().map((point) => discOf(point));

	return [discOf(top), ...rest];
}
