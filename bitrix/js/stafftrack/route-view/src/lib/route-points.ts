import { Type } from 'main.core';
import { formatTimeInZone, zoneOffsetOfCheckIn } from 'stafftrack.zone-time';

import { COINCIDE_METERS } from '../const/thresholds';
import { isVisibleGap } from './gap-duration';
import { distanceMeters, type RouteCoords } from './route-segmenter';

export const MarkerKind = Object.freeze({
	MANUAL: 'manual',
	STAY: 'stay',
	MERGED: 'merged',
});

export const RoutePointKind = Object.freeze({
	START: 'start',
	END: 'end',
	MANUAL: 'manual',
	MERGED: 'merged',
	AUTO: 'auto',
});

export type DayMarker = {
	id: number,
	kind?: string,
	lat?: number | null,
	lon?: number | null,
	address?: string,
	time?: number | null,
	duration?: number | null,
	observedDuration?: number | null,
	description?: string,
	files?: unknown[] | null,
	dateCreate?: string,
};

export type DayTrackPoint = {
	id?: number,
	lat: number,
	lon: number,
	time?: number | null,
	address?: string,
	gapBefore?: boolean,
	gapBeforeSec?: number,
	pausedBeforeSec?: number,
};

export type DayTiming = {
	serverNow?: number | null,
	isDayLive?: boolean | null,
	dayStartTimestamp?: number | null,
	dayCloseTimestamp?: number | null,
	headGapSec?: number,
	headPausedSec?: number,
	tailPausedSec?: number,
	tailPauseOpen?: boolean,
	durationsSuppressed?: boolean,
};

export type RoutePointOptions = {
	isDayClosed?: boolean,
	isToday?: boolean,
	isAddressWaitExpired?: (checkInId: number) => boolean,
	timing?: DayTiming | null,
};

export type RoutePoint = {
	id: number | string,
	checkInId: number | null,
	kind: string,
	num: number | null,
	isNumbered: boolean,
	isAutoStay: boolean,
	coords: RouteCoords,
	time: number | null,
	timeLabel: string,
	durationSec: number,
	observedDurationSec: number | null,
	address: string,
	note: string,
	files: unknown[] | null,
	gapBefore: boolean,
	gapBeforeSec: number,
	pausedBeforeSec: number,
	gapAfterSec?: number,
	pausedAfterSec?: number,
	isFirst: boolean,
	isLast: boolean,
	isSynthetic: boolean,
	awaitingAddress: boolean,
};

type RouteEvent = {
	id: number,
	num: number | null,
	kind: string,
	coords: RouteCoords,
	time: number | null,
	timeLabel: string,
	durationSec: number,
	observedDurationSec: number | null,
	address: string,
	note: string,
	files: unknown[] | null,
	gapBefore: boolean,
	gapBeforeSec: number,
	pausedBeforeSec: number,
};

type RouteEndpoint = {
	id: string,
	checkInId: number | null,
	coords: RouteCoords,
	address: string,
	time: number | null,
	timeLabel: string,
};

type Gap = {
	gapBefore: boolean,
	gapBeforeSec: number,
	pausedBeforeSec: number,
};

const hasCoords = (marker: DayMarker): boolean => Number.isFinite(marker.lat) && Number.isFinite(marker.lon);

const isNumberedKind = (kind: string): boolean => kind === RoutePointKind.MANUAL || kind === RoutePointKind.MERGED;

export function countSignificantEvents(markers: DayMarker[] | null | undefined): number
{
	return Type.isArray(markers) ? (markers as DayMarker[]).filter((marker) => hasCoords(marker)).length : 0;
}

function pointKindOfMarker(kind: string | undefined): string
{
	if (kind === MarkerKind.STAY)
	{
		return RoutePointKind.AUTO;
	}

	if (kind === MarkerKind.MERGED)
	{
		return RoutePointKind.MERGED;
	}

	return RoutePointKind.MANUAL;
}

type TrackGap = {
	time: number,
	gapSec: number,
	pausedSec: number,
};

type GapRange = {
	hasGap: boolean,
	gapSec: number,
	pausedSec: number,
};

function trackGaps(track: DayTrackPoint[]): TrackGap[]
{
	return track
		.filter((point) => point.gapBefore === true && Number.isFinite(point.time))
		.map((point) => ({
			time: point.time as number,
			gapSec: Number.isFinite(point.gapBeforeSec) ? (point.gapBeforeSec as number) : 0,
			pausedSec: Number.isFinite(point.pausedBeforeSec) ? (point.pausedBeforeSec as number) : 0,
		}))
		.sort((a, b) => a.time - b.time)
	;
}

function firstGapAfter(gaps: TrackGap[], time: number): number
{
	let low = 0;
	let high = gaps.length;

	while (low < high)
	{
		const middle = (low + high) >> 1;

		if (gaps[middle].time > time)
		{
			high = middle;
		}
		else
		{
			low = middle + 1;
		}
	}

	return low;
}

function longestGapIn(gaps: TrackGap[], prevTime: number, curTime: number): GapRange
{
	let hasGap = false;
	let gapSec = 0;
	let pausedSec = 0;

	for (let index = firstGapAfter(gaps, prevTime); index < gaps.length && gaps[index].time <= curTime; index++)
	{
		hasGap = true;

		if (gaps[index].gapSec > gapSec)
		{
			gapSec = gaps[index].gapSec;
			pausedSec = gaps[index].pausedSec;
		}
	}

	return { hasGap, gapSec, pausedSec };
}

const gapOf = (row: { gapBefore?: boolean, gapBeforeSec?: number, pausedBeforeSec?: number }): Gap => ({
	gapBefore: row.gapBefore === true,
	gapBeforeSec: Number.isFinite(row.gapBeforeSec) ? (row.gapBeforeSec as number) : 0,
	pausedBeforeSec: Number.isFinite(row.pausedBeforeSec) ? (row.pausedBeforeSec as number) : 0,
});

function longerGap(a: Gap, b: Gap): Gap
{
	const longer = b.gapBeforeSec > a.gapBeforeSec ? b : a;

	return {
		gapBefore: a.gapBefore === true || b.gapBefore === true,
		gapBeforeSec: longer.gapBeforeSec,
		pausedBeforeSec: longer.pausedBeforeSec,
	};
}

function gapBehindEnd(gaps: TrackGap[], lastEvent: RouteEvent | null, endTime: number | null): Gap
{
	const from = Number.isFinite(lastEvent?.time) ? (lastEvent?.time as number) : Number.NEGATIVE_INFINITY;
	const gap = longestGapIn(gaps, from, Number.isFinite(endTime) ? (endTime as number) : Number.POSITIVE_INFINITY);

	return { gapBefore: gap.hasGap, gapBeforeSec: gap.gapSec, pausedBeforeSec: gap.pausedSec };
}

export function dayZoneOffset(markers: DayMarker[] | null | undefined): number | null
{
	const dayMarkers = Type.isArray(markers) ? (markers as DayMarker[]) : [];

	for (const marker of dayMarkers)
	{
		const offset = zoneOffsetOfCheckIn(marker);
		if (offset !== null)
		{
			return offset;
		}
	}

	return null;
}

function formatWallClock(dateCreate: string | undefined): string
{
	const wallMs = Date.parse(`${String(dateCreate).replace(' ', 'T')}Z`);

	return Number.isNaN(wallMs) ? '' : formatTimeInZone(Math.round(wallMs / 1000), 0);
}

function eventTimeLabel(marker: DayMarker, dayZoneOffsetSec: number | null): string
{
	if (dayZoneOffsetSec === null || !Number.isFinite(marker.time))
	{
		return formatWallClock(marker.dateCreate);
	}

	return formatTimeInZone(marker.time, dayZoneOffsetSec);
}

function markersToEvents(markers: DayMarker[], gaps: TrackGap[], dayZoneOffsetSec: number | null): RouteEvent[]
{
	const ordered = markers
		.filter((marker) => hasCoords(marker))
		.sort((a, b) => (a.time as number) - (b.time as number));
	const events: RouteEvent[] = [];
	let prevTime = Number.NEGATIVE_INFINITY;

	ordered.forEach((marker) => {
		const kind = pointKindOfMarker(marker.kind);
		const gap = longestGapIn(gaps, prevTime, marker.time as number);

		events.push({
			id: marker.id,
			num: null,
			kind,
			coords: [marker.lat as number, marker.lon as number],
			time: Number.isFinite(marker.time) ? (marker.time as number) : null,
			timeLabel: eventTimeLabel(marker, dayZoneOffsetSec),
			durationSec: Number.isFinite(marker.duration) ? (marker.duration as number) : 0,
			observedDurationSec: Number.isFinite(marker.observedDuration) ? (marker.observedDuration as number) : null,
			address: marker.address || '',
			note: isNumberedKind(kind) ? (marker.description || '') : '',
			files: Type.isArray(marker.files) ? (marker.files as unknown[]) : null,
			gapBefore: gap.hasGap,
			gapBeforeSec: gap.gapSec,
			pausedBeforeSec: gap.pausedSec,
		});

		prevTime = marker.time as number;
	});

	return events;
}

export function routeDistanceMeters(track: DayTrackPoint[] = []): number
{
	let total = 0;

	for (let index = 1; index < track.length; index++)
	{
		total += distanceMeters(
			[track[index - 1].lat, track[index - 1].lon],
			[track[index].lat, track[index].lon],
		);
	}

	return total;
}

function coincident(endpoint: RouteEndpoint | null, event: RouteEvent | null): boolean
{
	if (!endpoint || !event)
	{
		return false;
	}

	return distanceMeters(endpoint.coords, event.coords) <= COINCIDE_METERS;
}

function foldsIntoEndpoint(
	endpoint: RouteEndpoint | null,
	event: RouteEvent | null,
	betweenSec: number | null | undefined,
): boolean
{
	return coincident(endpoint, event) && !isVisibleGap(betweenSec);
}

function endpointFromTrack(point: DayTrackPoint, role: string, dayZoneOffsetSec: number | null): RouteEndpoint
{
	return {
		id: `track-${role}`,
		checkInId: Number.isFinite(point.id) && (point.id as number) > 0 ? (point.id as number) : null,
		coords: [point.lat, point.lon],
		address: Type.isString(point.address) ? (point.address as string) : '',
		time: Number.isFinite(point.time) ? (point.time as number) : null,
		timeLabel: formatTimeInZone(point.time, dayZoneOffsetSec),
	};
}

const awaitsOwnAddress = (
	endpoint: RouteEndpoint,
	isAddressWaitExpired: (checkInId: number) => boolean,
): boolean => (
	endpoint.checkInId !== null && endpoint.address === '' && !isAddressWaitExpired(endpoint.checkInId)
);

function eventToRoutePoint(event: RouteEvent): RoutePoint
{
	return {
		id: event.id,
		checkInId: event.id,
		kind: event.kind,
		num: event.num,
		isNumbered: isNumberedKind(event.kind),
		isAutoStay: event.kind === RoutePointKind.AUTO,
		coords: event.coords,
		time: event.time,
		timeLabel: event.timeLabel || '',
		durationSec: event.durationSec,
		observedDurationSec: event.observedDurationSec,
		address: event.address || '',
		note: event.note || '',
		files: event.files,
		gapBefore: event.gapBefore === true,
		gapBeforeSec: event.gapBeforeSec,
		pausedBeforeSec: event.pausedBeforeSec,
		isFirst: false,
		isLast: false,
		isSynthetic: false,
		awaitingAddress: false,
	};
}

function endpointToRoutePoint(kind: string, endpoint: RouteEndpoint, extra: Partial<RoutePoint> = {}): RoutePoint
{
	return {
		id: endpoint.id,
		checkInId: endpoint.checkInId,
		kind,
		num: null,
		isNumbered: false,
		isAutoStay: false,
		coords: endpoint.coords,
		time: endpoint.time,
		timeLabel: endpoint.timeLabel || '',
		durationSec: 0,
		observedDurationSec: null,
		address: endpoint.address || '',
		note: '',
		files: null,
		gapBefore: false,
		gapBeforeSec: 0,
		pausedBeforeSec: 0,
		isFirst: false,
		isLast: false,
		isSynthetic: true,
		awaitingAddress: false,
		...extra,
	};
}

function mergedEndpointToRoutePoint(kind: string, event: RouteEvent, extra: Partial<RoutePoint> = {}): RoutePoint
{
	return {
		...eventToRoutePoint(event),
		kind,
		num: null,
		isNumbered: false,
		isAutoStay: false,
		isSynthetic: false,
		...extra,
	};
}

function withDayEdges(
	points: RoutePoint[],
	timing: DayTiming | null | undefined,
	{ isDayClosed, isToday, trackEndTime }: { isDayClosed: boolean, isToday: boolean, trackEndTime: number | null },
): RoutePoint[]
{
	const {
		serverNow = null,
		isDayLive = null,
		dayStartTimestamp = null,
		dayCloseTimestamp = null,
		headGapSec = 0,
		headPausedSec = 0,
		tailPausedSec = 0,
		durationsSuppressed = false,
	} = timing ?? {};
	const hasDayStart = Number.isFinite(dayStartTimestamp) && (dayStartTimestamp as number) > 0;

	if (points.length === 0 || !timing || durationsSuppressed === true)
	{
		return points;
	}

	const edged = [...points];

	if (hasDayStart && headGapSec > 0)
	{
		edged[0] = { ...edged[0], gapBeforeSec: headGapSec, pausedBeforeSec: headPausedSec };
	}

	const nowSec = Number.isFinite(serverNow) ? (serverNow as number) : null;
	const live = isToday === true && isDayLive !== false;
	const tailTo = isDayClosed ? dayCloseTimestamp : (live ? nowSec : null);
	const tailSec = Number.isFinite(tailTo) && Number.isFinite(trackEndTime)
		? (tailTo as number) - (trackEndTime as number)
		: 0;

	if (tailSec <= 0)
	{
		return edged;
	}

	const lastIndex = edged.length - 1;

	edged[lastIndex] = { ...edged[lastIndex], gapAfterSec: tailSec, pausedAfterSec: tailPausedSec };

	return edged;
}

export function buildRoutePoints(
	markers: DayMarker[] = [],
	track: DayTrackPoint[] = [],
	options: RoutePointOptions = {},
): RoutePoint[]
{
	const {
		isDayClosed = false,
		isToday = false,
		isAddressWaitExpired = () => false,
		timing = null,
	} = options;
	const trackPoints = Type.isArray(track) ? track : [];
	const dayMarkers = Type.isArray(markers) ? markers : [];
	const zoneOffsetSec = dayZoneOffset(dayMarkers);
	const gaps = trackGaps(trackPoints);
	const events = markersToEvents(dayMarkers, gaps, zoneOffsetSec);

	const start = trackPoints.length > 0 ? endpointFromTrack(trackPoints[0], 'start', zoneOffsetSec) : null;
	const end = trackPoints.length > 0
		? endpointFromTrack(trackPoints[trackPoints.length - 1], 'end', zoneOffsetSec)
		: null;
	const lastEventIndex = events.length - 1;
	const firstEvent = events[0] ?? null;
	const lastEvent = events[lastEventIndex] ?? null;

	const sameEndpoint = trackPoints.length === 1;
	const gapPastLastEvent = gapBehindEnd(gaps, lastEvent, end?.time ?? null);

	const startMerges = foldsIntoEndpoint(start, firstEvent, firstEvent?.gapBeforeSec);
	let endMerges = !sameEndpoint && foldsIntoEndpoint(end, lastEvent, gapPastLastEvent.gapBeforeSec);
	if (startMerges && endMerges && events.length === 1)
	{
		endMerges = false;
	}

	let numberCounter = 0;
	const numbered = events.map((event, index) => {
		const mergesIntoStart = startMerges && index === 0;
		const mergesIntoEnd = endMerges && index === lastEventIndex && isDayClosed;
		const isNumbered = isNumberedKind(event.kind) && !mergesIntoStart && !mergesIntoEnd;

		numberCounter += isNumbered ? 1 : 0;

		return { ...event, num: isNumbered ? numberCounter : null };
	});

	const points: RoutePoint[] = [];

	if (start && !startMerges)
	{
		points.push(endpointToRoutePoint(RoutePointKind.START, start, {
			awaitingAddress: awaitsOwnAddress(start, isAddressWaitExpired),
		}));
	}

	numbered.forEach((event, index) => {
		if (startMerges && index === 0)
		{
			points.push(mergedEndpointToRoutePoint(RoutePointKind.START, event));

			return;
		}

		if (endMerges && index === lastEventIndex && end)
		{
			const openDayNumbering = isDayClosed
				? {}
				: {
					num: event.num,
					isNumbered: isNumberedKind(event.kind),
					isAutoStay: event.kind === RoutePointKind.AUTO,
				};

			points.push(mergedEndpointToRoutePoint(RoutePointKind.END, event, {
				...openDayNumbering,
				coords: end.coords,
				...longerGap(gapOf(event), gapPastLastEvent),
			}));

			return;
		}

		points.push(eventToRoutePoint(event));
	});

	if (end && !sameEndpoint && !endMerges)
	{
		points.push(endpointToRoutePoint(RoutePointKind.END, end, {
			awaitingAddress: awaitsOwnAddress(end, isAddressWaitExpired),
			...gapPastLastEvent,
		}));
	}

	const framed = points.map((point, index) => ({
		...point,
		isFirst: index === 0,
		isLast: index === points.length - 1,
	}));

	return withDayEdges(framed, timing, { isDayClosed, isToday, trackEndTime: end?.time ?? null });
}
