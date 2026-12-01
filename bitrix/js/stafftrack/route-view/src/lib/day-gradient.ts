import { mixHexColors, mixRgbColor, parseHexRgb, pathShareAt, type ShareTrackPoint } from './path-share';
import { distanceMeters, type RouteCoords, type RouteSegment } from './route-segmenter';

export type DayColors = {
	from: string,
	to: string,
	closed: string,
};

export type GradientStops = [[0, string], [1, string]];

export type DayGradientPlanItem = {
	gradientStops?: GradientStops,
	color: string,
};

export type RailRow = {
	pathShare: number | null,
};

type GradientSegment = Pick<RouteSegment, 'gap' | 'points'>;

function polylineLength(points: RouteCoords[] | null | undefined): number
{
	if (!Array.isArray(points))
	{
		return 0;
	}

	let total = 0;
	for (let i = 1; i < points.length; i++)
	{
		total += distanceMeters(points[i - 1], points[i]);
	}

	return total;
}

export function buildDayGradientPlan(
	segments: GradientSegment[],
	colors: DayColors,
	isDayClosed: boolean,
): DayGradientPlanItem[]
{
	if (!Array.isArray(segments))
	{
		return [];
	}

	if (isDayClosed)
	{
		return segments.map(() => ({ color: colors.closed }));
	}

	const fromRgb = parseHexRgb(colors.from);
	const toRgb = parseHexRgb(colors.to);
	const lengths = segments.map((segment) => polylineLength(segment?.points));
	const totalLength = lengths.reduce((sum, length) => sum + length, 0);
	if (!fromRgb || !toRgb || !Number.isFinite(totalLength) || totalLength <= 0)
	{
		return segments.map(() => ({ color: colors.to }));
	}

	const colorAt = (fraction: number): string => mixRgbColor(fromRgb, toRgb, fraction);
	let covered = 0;

	return segments.map((segment, index) => {
		const startFrac = covered / totalLength;
		covered += lengths[index];
		const endFrac = covered / totalLength;
		const color = colorAt((startFrac + endFrac) / 2);

		if (segment.gap || !Array.isArray(segment.points) || segment.points.length < 2)
		{
			return { color };
		}

		return {
			gradientStops: [[0, colorAt(startFrac)], [1, colorAt(endFrac)]],
			color,
		};
	});
}

export function dayColorAt(
	track: ShareTrackPoint[] | null | undefined,
	coords: RouteCoords | null | undefined,
	time: number | null,
	colors: DayColors,
	isDayClosed: boolean,
): string
{
	if (isDayClosed)
	{
		return colors.closed;
	}

	const share = pathShareAt(track, coords, time);
	if (share === null)
	{
		return colors.to;
	}

	return mixHexColors(colors.from, colors.to, share) ?? colors.to;
}

export function railShares(rows: RailRow[]): Array<number | null>
{
	if (!Array.isArray(rows))
	{
		return [];
	}

	return rows.slice(1).map((row, index) => {
		const below = rows[index].pathShare;
		const above = row.pathShare;

		return Number.isFinite(below) && Number.isFinite(above)
			? ((below as number) + (above as number)) / 2
			: null;
	});
}
