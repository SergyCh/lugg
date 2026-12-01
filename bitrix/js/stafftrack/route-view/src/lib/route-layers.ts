import { ROUTE_DASH_PATTERN, ROUTE_DASH_WEIGHT, ROUTE_LINE_KANT, ROUTE_LINE_WEIGHT } from '../const/design';
import { type DayGradientPlanItem, type GradientStops } from './day-gradient';
import { type RouteCoords, type RouteSegment } from './route-segmenter';

export type RouteLayerOptions = {
	color: string,
	weight: number,
	opacity: number,
	lineCap: string,
	lineJoin: string,
	dashArray?: string,
	gradientStops?: GradientStops,
};

export type RouteLayerSpec = {
	id: string,
	config: {
		type: 'polyline',
		points: RouteCoords[],
		options: RouteLayerOptions,
	},
};

export type RouteLayerPaint = {
	plan: DayGradientPlanItem[],
	kant: string,
};

const KANT_WEIGHT = ROUTE_LINE_WEIGHT + (ROUTE_LINE_KANT * 2);
const DASH_ARRAY = ROUTE_DASH_PATTERN.join(', ');

const strokeOf = (color: string, weight: number, dashArray?: string): RouteLayerOptions => {
	const options: RouteLayerOptions = {
		color,
		weight,
		opacity: 1,
		lineCap: 'round',
		lineJoin: 'round',
	};

	if (dashArray !== undefined)
	{
		options.dashArray = dashArray;
	}

	return options;
};

const gradientStrokeOf = (item: DayGradientPlanItem, weight: number): RouteLayerOptions => {
	const options = strokeOf(item.color, weight);

	if (item.gradientStops !== undefined)
	{
		options.gradientStops = item.gradientStops;
	}

	return options;
};

const layerOf = (id: string, points: RouteCoords[], options: RouteLayerOptions): RouteLayerSpec => ({
	id,
	config: { type: 'polyline', points, options },
});

export function buildRouteLayers(segments: RouteSegment[], paint: RouteLayerPaint): RouteLayerSpec[]
{
	const layers: RouteLayerSpec[] = [];

	segments.forEach((segment, index) => {
		if (segment.points.length < 2)
		{
			return;
		}

		const item = paint.plan[index];

		if (segment.gap)
		{
			layers.push(
				layerOf(`route-dash-bg-${index}`, segment.points, strokeOf(paint.kant, KANT_WEIGHT, DASH_ARRAY)),
				layerOf(`route-dash-${index}`, segment.points, strokeOf(item.color, ROUTE_DASH_WEIGHT, DASH_ARRAY)),
			);

			return;
		}

		layers.push(
			layerOf(`route-bg-${index}`, segment.points, strokeOf(paint.kant, KANT_WEIGHT)),
			layerOf(`route-main-${index}`, segment.points, gradientStrokeOf(item, ROUTE_LINE_WEIGHT)),
		);
	});

	return layers;
}
