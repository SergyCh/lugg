import { MarkerType } from 'location.check-in';

import { LIGHT_MAP_PALETTE } from '../const/design';
import { buildDayGradientPlan, dayColorAt, type DayColors } from './day-gradient';
import { getRoutePointMarkerId, getRouteStackMarkerId, type NumberedRouteMarker } from './marker-ids';
import { smoothPath } from './path-smoothing';
import { createRouteAnchorIndex, type RouteAnchorIndex } from './route-anchor-index';
import { buildHeadingLayer, type RouteHeadingLayerSpec } from './route-headings';
import { buildRouteLayers, type RouteLayerSpec } from './route-layers';
import { RoutePointKind, type RoutePoint } from './route-points';
import {
	buildRouteSegments,
	type RouteCoords,
	type RoutePoint as RouteTrackPoint,
	type RouteSegment,
} from './route-segmenter';
import { stackRoutePoints, type RouteMarker } from './route-stacker';
import { buildStackDiscs, type RouteStackDisc } from './stack-discs';

export type RouteEmployee = {
	id: number,
	name: string,
	avatar: string,
};

export type RouteMarkerData = {
	num?: number,
	durationSec?: number,
	count?: number,
	discs?: RouteStackDisc[],
	avatarUrl?: string,
	name?: string,
	id?: number,
	isAuto?: boolean,
	time?: string,
	active?: boolean,
	pathColor?: string,
	checkInCount?: number,
};

export type RouteMarkerAsset = {
	id: string,
	type: string,
	coords: RouteCoords,
	memberIds: string[],
	data: RouteMarkerData,
};

export type RouteMapLayerSpec = RouteLayerSpec | RouteHeadingLayerSpec;

export type RouteAssets = {
	layers: RouteMapLayerSpec[],
	markers: RouteMarkerAsset[],
	eventCoordsById: Map<number, RouteCoords>,
	markerIdByCheckInId: Map<number, string>,
};

export type RouteAssetsOptions = {
	isDayClosed?: boolean,
	employee?: RouteEmployee | null,
	colors?: DayColors,
	kant?: string,
};

type PlacedPoint = {
	point: RoutePoint,
	coords: RouteCoords,
	type: string,
	data: RouteMarkerData,
};

type PathColorAt = (coords: RouteCoords, time: number | null) => string;

type PlacementContext = {
	trackStart: RouteCoords | null,
	anchors: RouteAnchorIndex,
	isDayClosed: boolean,
	employee: RouteEmployee | null,
	checkInCount: number,
	pathColorAt: PathColorAt,
};

const ROUTE_END_MARKER_ID = getRoutePointMarkerId('route-end');

const LIGHT_DAY_COLORS: Readonly<DayColors> = Object.freeze({
	from: LIGHT_MAP_PALETTE.success,
	to: LIGHT_MAP_PALETTE.primary,
	closed: LIGHT_MAP_PALETTE.success,
});

const drawnLineOf = (segments: RouteSegment[]): RouteSegment[] => (
	segments.filter((segment) => !segment.gap && segment.points.length >= 2)
);

function coordsOfPoint(point: RoutePoint, trackStart: RouteCoords | null, anchors: RouteAnchorIndex): RouteCoords
{
	if (point.kind === RoutePointKind.START)
	{
		return trackStart ?? point.coords;
	}

	if (point.kind === RoutePointKind.END)
	{
		return point.coords;
	}

	return anchors.anchor(point.coords);
}

function placePoint(point: RoutePoint, context: PlacementContext): PlacedPoint
{
	const { trackStart, anchors, isDayClosed, employee, checkInCount, pathColorAt } = context;
	const coords = coordsOfPoint(point, trackStart, anchors);

	if (point.kind === RoutePointKind.START)
	{
		return { point, coords, type: MarkerType.START_POINT, data: {} };
	}

	if (point.kind === RoutePointKind.END)
	{
		if (isDayClosed)
		{
			return { point, coords, type: MarkerType.FINISH_POINT, data: { checkInCount } };
		}

		return {
			point,
			coords,
			type: MarkerType.EMPLOYEE_AVATAR,
			data: {
				avatarUrl: employee?.avatar ?? '',
				name: employee?.name ?? '',
				id: employee?.id,
				isAuto: point.isNumbered !== true,
				time: point.timeLabel,
				active: true,
				checkInCount,
			},
		};
	}

	const pathColor = pathColorAt(coords, point.time);

	if (point.num === null)
	{
		return { point, coords, type: MarkerType.AUTO_DOT, data: { durationSec: point.durationSec, pathColor } };
	}

	return {
		point,
		coords,
		type: MarkerType.NUM_PIN,
		data: { num: point.num, durationSec: point.durationSec, pathColor },
	};
}

const markerOf = (placed: PlacedPoint): RouteMarkerAsset => ({
	id: getRoutePointMarkerId(placed.point.id),
	type: placed.type,
	coords: placed.coords,
	memberIds: [getRoutePointMarkerId(placed.point.id)],
	data: placed.data,
});

const toStackMarker = (placed: PlacedPoint): RouteMarker => ({
	id: placed.point.id,
	coords: placed.coords,
	isManual: placed.point.isNumbered,
});

const toDisc = (placed: PlacedPoint): NumberedRouteMarker => ({
	...toStackMarker(placed),
	markerId: getRoutePointMarkerId(placed.point.id),
	num: placed.point.num,
	type: placed.type,
});

function stackMarkerOf(members: PlacedPoint[], centroid: RouteCoords, pathColorAt: PathColorAt): RouteMarkerAsset
{
	const top = members[members.length - 1];
	const start = members.find((member) => member.point.kind === RoutePointKind.START);
	const coords = start ? start.coords : centroid;

	return {
		id: getRouteStackMarkerId(top.point.id),
		type: MarkerType.STACK,
		coords,
		memberIds: members.map((member) => getRoutePointMarkerId(member.point.id)),
		data: {
			count: members.length,
			discs: buildStackDiscs(members.map((member) => toDisc(member))),
			pathColor: pathColorAt(coords, top.point.time),
		},
	};
}

function routeEndMarkerOf(
	segments: RouteSegment[],
	track: RouteTrackPoint[],
	pathColorAt: PathColorAt,
): RouteMarkerAsset | null
{
	const lastPoints = segments.at(-1)?.points ?? [];
	const coords = lastPoints.at(-1);

	if (coords === undefined)
	{
		return null;
	}

	return {
		id: ROUTE_END_MARKER_ID,
		type: MarkerType.ROUTE_END,
		coords,
		memberIds: [ROUTE_END_MARKER_ID],
		data: { pathColor: pathColorAt(coords, track.at(-1)?.ts ?? null) },
	};
}

function buildMarkers(
	placed: PlacedPoint[],
	isDayClosed: boolean,
	pathColorAt: PathColorAt,
	routeEnd: RouteMarkerAsset | null,
): RouteMarkerAsset[]
{
	const terminal = isDayClosed
		? null
		: (placed.find((item) => item.point.kind === RoutePointKind.END) ?? null);
	const stackable = placed.filter((item) => item !== terminal);
	const placedById = new Map(stackable.map((item) => [String(item.point.id), item]));
	const resolve = (id: string | number): PlacedPoint => placedById.get(String(id)) as PlacedPoint;

	const markers = stackRoutePoints(stackable.map((item) => toStackMarker(item))).map((group) => (
		group.stack
			? stackMarkerOf(group.stack.points.map((member) => resolve(member.id)), group.stack.coords, pathColorAt)
			: markerOf(resolve((group.point as RouteMarker).id))
	));

	if (terminal !== null)
	{
		if (routeEnd !== null)
		{
			markers.push(routeEnd);
		}

		markers.push(markerOf(terminal));
	}

	return markers;
}

const countCheckIns = (points: RoutePoint[]): number => (
	new Set(points.map((point) => point.checkInId).filter((checkInId) => checkInId !== null)).size
);

type CheckInIndexes = Pick<RouteAssets, 'eventCoordsById' | 'markerIdByCheckInId'>;

function indexCheckIns(placed: PlacedPoint[], markers: RouteMarkerAsset[]): CheckInIndexes
{
	const markerByPointId = new Map<string, RouteMarkerAsset>();
	const eventCoordsById = new Map<number, RouteCoords>();
	const markerIdByCheckInId = new Map<number, string>();

	markers.forEach((marker) => {
		marker.memberIds.forEach((memberId) => markerByPointId.set(memberId, marker));
	});

	placed.forEach((item) => {
		const marker = markerByPointId.get(getRoutePointMarkerId(item.point.id));

		if (item.point.checkInId === null || marker === undefined)
		{
			return;
		}

		eventCoordsById.set(item.point.checkInId, marker.coords);
		markerIdByCheckInId.set(item.point.checkInId, marker.id);
	});

	return { eventCoordsById, markerIdByCheckInId };
}

export function buildRouteAssets(
	points: RoutePoint[] = [],
	track: RouteTrackPoint[] = [],
	options: RouteAssetsOptions = {},
): RouteAssets
{
	const {
		isDayClosed = false,
		employee = null,
		colors = LIGHT_DAY_COLORS,
		kant = LIGHT_MAP_PALETTE.kant,
	} = options;
	const segments = buildRouteSegments(smoothPath(track));
	const layers: RouteMapLayerSpec[] = buildRouteLayers(
		segments,
		{ plan: buildDayGradientPlan(segments, colors, isDayClosed), kant },
	);
	const headingLayer = buildHeadingLayer(segments);

	if (headingLayer !== null)
	{
		layers.push(headingLayer);
	}

	const line = drawnLineOf(segments);
	const pathColorAt: PathColorAt = (coords, time) => dayColorAt(track, coords, time, colors, isDayClosed);
	const context: PlacementContext = {
		trackStart: segments[0]?.points[0] ?? null,
		anchors: createRouteAnchorIndex(line),
		isDayClosed,
		employee,
		checkInCount: countCheckIns(points),
		pathColorAt,
	};
	const placed = points.map((point) => placePoint(point, context));
	const routeEnd = isDayClosed ? null : routeEndMarkerOf(segments, track, pathColorAt);
	const markers = buildMarkers(placed, isDayClosed, pathColorAt, routeEnd);

	return { layers, markers, ...indexCheckIns(placed, markers) };
}
