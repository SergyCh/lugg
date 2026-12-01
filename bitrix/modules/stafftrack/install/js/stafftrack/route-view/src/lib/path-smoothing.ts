import { distanceMeters, type RouteCoords, type RoutePoint } from './route-segmenter';

export const PATH_WINDOW_METERS = 25;
export const SPEED_CHORD_SEC = 60;
export const MIN_SPEED_MPS = 0.3;
export const MAX_WINDOW_SEC = 60;
export const MIN_WINDOW_POINTS = 3;

function median(values: number[]): number
{
	const sorted = [...values].sort((a, b) => a - b);
	const middle = Math.floor(sorted.length / 2);

	return sorted.length % 2 === 1
		? sorted[middle]
		: (sorted[middle - 1] + sorted[middle]) / 2;
}

function createSpeedReader(points: RouteCoords[], times: number[]): (index: number) => number
{
	const half = SPEED_CHORD_SEC / 2;
	let from = 0;
	let to = 0;

	return (index: number): number => {
		while (from < index && (times[index] - times[from + 1]) >= half)
		{
			from++;
		}

		if (to < index)
		{
			to = index;
		}

		while (to < (points.length - 1) && (times[to] - times[index]) < half)
		{
			to++;
		}

		const span = times[to] - times[from];

		return span > 0 ? distanceMeters(points[from], points[to]) / span : 0;
	};
}

export function smoothPath(track: RoutePoint[]): RoutePoint[]
{
	if (!Array.isArray(track) || track.length < MIN_WINDOW_POINTS || !track.every((point) => Number.isFinite(point.ts)))
	{
		return Array.isArray(track) ? [...track] : [];
	}

	const points = track.map((point) => point.coords);
	const times = track.map((point) => point.ts);
	const speedAt = createSpeedReader(points, times);
	let windowFrom = 0;
	let windowTo = 0;

	return track.map((point, index) => {
		if (index === 0 || index === (track.length - 1))
		{
			return point;
		}

		const speed = Math.max(MIN_SPEED_MPS, speedAt(index));
		const half = Math.min(MAX_WINDOW_SEC, PATH_WINDOW_METERS / speed) / 2;

		while (windowFrom < index && (times[index] - times[windowFrom]) > half)
		{
			windowFrom++;
		}

		while (windowFrom > 0 && (times[index] - times[windowFrom - 1]) <= half)
		{
			windowFrom--;
		}

		if (windowTo < index)
		{
			windowTo = index;
		}

		while (windowTo > index && (times[windowTo] - times[index]) > half)
		{
			windowTo--;
		}

		while (windowTo < (points.length - 1) && (times[windowTo + 1] - times[index]) <= half)
		{
			windowTo++;
		}

		if (((windowTo - windowFrom) + 1) < MIN_WINDOW_POINTS)
		{
			return point;
		}

		const window = points.slice(windowFrom, windowTo + 1);

		return {
			...point,
			coords: [
				median(window.map((coords) => coords[0])),
				median(window.map((coords) => coords[1])),
			] as RouteCoords,
		};
	});
}
