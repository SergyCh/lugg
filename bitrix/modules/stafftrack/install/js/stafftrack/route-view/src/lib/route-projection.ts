import { distanceMeters, type RouteCoords } from './route-segmenter';

export type RouteProjection = {
	index: number,
	t: number,
	coords: RouteCoords,
};

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

export function projectionFraction(point: RouteCoords, a: RouteCoords, b: RouteCoords): number
{
	const cos0 = Math.cos(toRadians(a[0]));
	const ax = toRadians(a[1]) * cos0;
	const ay = toRadians(a[0]);
	const bx = toRadians(b[1]) * cos0;
	const by = toRadians(b[0]);
	const px = toRadians(point[1]) * cos0;
	const py = toRadians(point[0]);
	const abx = bx - ax;
	const aby = by - ay;
	const ab2 = (abx * abx) + (aby * aby);

	if (ab2 === 0)
	{
		return 0;
	}

	const t = (((px - ax) * abx) + ((py - ay) * aby)) / ab2;

	return Math.max(0, Math.min(1, t));
}

export function interpolatePoint(a: RouteCoords, b: RouteCoords, t: number): RouteCoords
{
	return [a[0] + (t * (b[0] - a[0])), a[1] + (t * (b[1] - a[1]))];
}

export function projectPoint(track: RouteCoords[], point: RouteCoords): RouteProjection | null
{
	let best: RouteProjection | null = null;
	let bestDistance = Infinity;

	for (let index = 0; index < track.length - 1; index++)
	{
		const t = projectionFraction(point, track[index], track[index + 1]);
		const coords = interpolatePoint(track[index], track[index + 1], t);
		const distance = distanceMeters(point, coords);

		if (distance < bestDistance)
		{
			bestDistance = distance;
			best = { index, t, coords };
		}
	}

	return best;
}
