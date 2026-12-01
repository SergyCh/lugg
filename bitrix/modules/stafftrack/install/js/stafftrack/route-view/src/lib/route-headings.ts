import { HEADING_CANDIDATE_STEP_METERS, HEADING_MAX_CANDIDATES } from '../const/design';
import { distanceMeters, type RouteCoords } from './route-segmenter';

export type HeadingCandidate = {
	lat: number,
	lng: number,
	bearing: number,
	order: number,
	straightMercatorMeters: number,
};

export type HeadingSegment = {
	gap?: boolean,
	points?: RouteCoords[],
};

export type HeadingCandidateOptions = {
	stepMeters?: number,
	maxCandidates?: number,
};

export type RouteHeadingLayerSpec = {
	id: string,
	config: {
		type: 'headings',
		points: HeadingCandidate[],
	},
};

type MeasuredSegment = {
	points: RouteCoords[],
	lengths: number[],
	bearings: number[],
	total: number,
};

export const ROUTE_HEADINGS_LAYER_ID = 'route-headings';

const STRAIGHT_TOLERANCE_DEG = 20;

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

const usablePoints = (segment: HeadingSegment | null | undefined): RouteCoords[] => (
	Array.isArray(segment?.points) ? segment.points : []
);

function initialBearingDegrees(from: RouteCoords, to: RouteCoords): number
{
	const lngDelta = toRadians(to[1] - from[1]);
	const latFrom = toRadians(from[0]);
	const latTo = toRadians(to[0]);
	const y = Math.sin(lngDelta) * Math.cos(latTo);
	const x = (Math.cos(latFrom) * Math.sin(latTo)) - (Math.sin(latFrom) * Math.cos(latTo) * Math.cos(lngDelta));

	return (((Math.atan2(y, x) * 180) / Math.PI) + 360) % 360;
}

function angleBetween(a: number, b: number): number
{
	const delta = Math.abs(a - b) % 360;

	return delta > 180 ? 360 - delta : delta;
}

const toMercatorMeters = (groundMeters: number, lat: number): number => groundMeters / Math.cos(toRadians(lat));

function measureSegment(points: RouteCoords[]): MeasuredSegment
{
	const lengths: number[] = [];
	const bearings: number[] = [];
	let total = 0;

	for (let i = 1; i < points.length; i++)
	{
		const length = distanceMeters(points[i - 1], points[i]);
		lengths.push(length);
		bearings.push(initialBearingDegrees(points[i - 1], points[i]));
		total += length;
	}

	return { points, lengths, bearings, total };
}

function straightRunMeters(measured: MeasuredSegment, edgeIndex: number): number
{
	const { lengths, bearings } = measured;
	const bearing = bearings[edgeIndex];
	let total = lengths[edgeIndex];

	const walk = (step: number): void => {
		for (let i = edgeIndex + step; i >= 0 && i < lengths.length; i += step)
		{
			if (lengths[i] === 0)
			{
				continue;
			}

			if (!Number.isFinite(bearings[i]) || angleBetween(bearings[i], bearing) > STRAIGHT_TOLERANCE_DEG)
			{
				return;
			}

			total += lengths[i];
		}
	};

	walk(-1);
	walk(1);

	return total;
}

const positiveOr = (value: number | undefined, fallback: number): number => (
	Number.isFinite(value) && (value as number) > 0 ? (value as number) : fallback
);

export function buildHeadingCandidates(
	segments: HeadingSegment[] | null,
	options: HeadingCandidateOptions = {},
): HeadingCandidate[]
{
	if (!Array.isArray(segments))
	{
		return [];
	}

	const drawn = segments
		.filter((segment) => usablePoints(segment).length >= 2)
		.map((segment) => measureSegment(usablePoints(segment)));
	const totalLength = drawn.reduce((sum, segment) => sum + segment.total, 0);

	if (totalLength <= 0)
	{
		return [];
	}

	const requested = positiveOr(options.stepMeters, HEADING_CANDIDATE_STEP_METERS);
	const cap = positiveOr(options.maxCandidates, HEADING_MAX_CANDIDATES);
	const step = Math.max(requested, totalLength / cap);

	const candidates: HeadingCandidate[] = [];
	let sinceLast = step / 2;

	drawn.forEach((segment) => {
		const { points, lengths, bearings } = segment;

		for (let i = 1; i < points.length; i++)
		{
			const from = points[i - 1];
			const to = points[i];
			const edge = lengths[i - 1];

			if (edge <= 0)
			{
				continue;
			}

			let walked = 0;

			while (sinceLast + (edge - walked) >= step)
			{
				walked += step - sinceLast;
				sinceLast = 0;

				const along = walked / edge;
				const bearing = bearings[i - 1];

				if (Number.isFinite(bearing))
				{
					const lat = from[0] + ((to[0] - from[0]) * along);

					candidates.push({
						lat,
						lng: from[1] + ((to[1] - from[1]) * along),
						bearing,
						order: candidates.length,
						straightMercatorMeters: toMercatorMeters(straightRunMeters(segment, i - 1), lat),
					});
				}
			}

			sinceLast += edge - walked;
		}
	});

	return candidates;
}

export function buildHeadingLayer(segments: HeadingSegment[]): RouteHeadingLayerSpec | null
{
	const points = buildHeadingCandidates(segments);

	if (points.length === 0)
	{
		return null;
	}

	return { id: ROUTE_HEADINGS_LAYER_ID, config: { type: 'headings', points } };
}
