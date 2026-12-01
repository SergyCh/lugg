import { Loc, Type } from 'main.core';

import { formatDistance } from './distance-text';
import { formatGapDuration, formatTimeOffset } from './gap-duration';
import { headerDayLabel } from './header-date';
import { pathShareAt, type ShareTrackPoint } from './path-share';
import {
	countSignificantEvents,
	routeDistanceMeters,
	type DayMarker,
	type DayTiming,
	type DayTrackPoint,
	type RoutePoint,
} from './route-points';
import { type RouteCoords } from './route-segmenter';

export const GapState = Object.freeze({
	NO_DATA: 'no-data',
	PAUSED: 'paused',
});

const GAP_NOTE_ID: Record<string, string> = Object.freeze({
	[GapState.NO_DATA]: 'STAFFTRACK_ROUTE_VIEW_GAP_NO_DATA',
	[GapState.PAUSED]: 'STAFFTRACK_ROUTE_VIEW_GAP_PAUSED',
});

const SECONDS_IN_MINUTE = 60;

export type TimelineDay = {
	markers?: DayMarker[] | null,
	track?: DayTrackPoint[] | null,
	isDayClosed?: boolean,
	timing?: DayTiming | null,
	isAddressWaitExpired?: (checkInId: number) => boolean,
};

export type TimelineRow = {
	kind: string,
	id: string,
	checkInId: number | null,
	blockId: string,
	num: number | null,
	isNumbered: boolean,
	isAutoStay: boolean,
	dashedRailBefore: boolean,
	gapDurationLabel: string | null,
	gapState: string | null,
	gapNote: string | null,
	gapAfterDurationLabel: string | null,
	gapAfterState: string | null,
	gapAfterNote: string | null,
	isFirst: boolean,
	isLast: boolean,
	timeLabel: string,
	durationLabel: string | null,
	address: string,
	note: string,
	files: unknown[] | null,
	coords: RouteCoords | null,
	pathShare: number | null,
	isDayClosed: boolean,
	isSynthetic: boolean,
	awaitingAddress: boolean,
};

export type TimelineSummary = {
	dateLabel: string,
	checkInsLabel: string,
	distanceLabel: string,
};

type GapLabel = {
	durationLabel: string | null,
	state: string | null,
	note: string | null,
};

export function checkInIdOf(point: { id?: number | string, checkInId?: number | null }): number | null
{
	if (Number.isFinite(point?.checkInId))
	{
		return (point.checkInId as number) > 0 ? (point.checkInId as number) : null;
	}

	const fromId = Number(point?.id);

	return Number.isFinite(fromId) && fromId > 0 ? fromId : null;
}

function isAwaitingAddress(
	point: RoutePoint,
	checkInId: number | null,
	isAddressWaitExpired: (checkInId: number) => boolean,
): boolean
{
	return point.awaitingAddress === true
		|| (checkInId !== null && !Type.isStringFilled(point.address) && !isAddressWaitExpired(checkInId));
}

function gapLabelOf(gapSec: number, pausedSec: number): GapLabel
{
	const isPaused = pausedSec > 0 && pausedSec * 2 >= gapSec;
	const durationLabel = formatGapDuration(gapSec, isPaused ? pausedSec : gapSec);

	if (durationLabel === null)
	{
		return { durationLabel: null, state: null, note: null };
	}

	const state = isPaused ? GapState.PAUSED : GapState.NO_DATA;

	return { durationLabel, state, note: Loc.getMessage(GAP_NOTE_ID[state]) ?? '' };
}

function resolveDurationLabel(durationSec: number): string | null
{
	const durationMinutes = Math.floor(durationSec / SECONDS_IN_MINUTE);

	return durationMinutes > 0 ? formatTimeOffset(durationMinutes) : null;
}

function shareTrackOf(track: DayTrackPoint[] | null | undefined): ShareTrackPoint[] | null
{
	if (!Type.isArrayFilled(track))
	{
		return null;
	}

	return (track as DayTrackPoint[]).map((trackPoint) => ({
		ts: trackPoint.time ?? null,
		coords: [trackPoint.lat, trackPoint.lon] as RouteCoords,
	}));
}

export function buildTimelineRows(points: RoutePoint[] = [], day: TimelineDay = {}): TimelineRow[]
{
	const { isDayClosed = false, isAddressWaitExpired = () => false, track } = day;
	const shareTrack = shareTrackOf(track);

	return (Type.isArray(points) ? points : []).map((point) => {
		const checkInId = checkInIdOf(point);
		const gap = gapLabelOf(point.gapBeforeSec ?? 0, point.pausedBeforeSec ?? 0);
		const gapAfter = gapLabelOf(point.gapAfterSec ?? 0, point.pausedAfterSec ?? 0);

		return {
			kind: point.kind,
			id: String(point.id),
			checkInId,
			blockId: `ci-tl-${point.id}`,
			num: point.num,
			isNumbered: point.isNumbered === true,
			isAutoStay: point.isAutoStay === true,
			dashedRailBefore: point.gapBefore === true || gap.durationLabel !== null,
			gapDurationLabel: gap.durationLabel,
			gapState: gap.state,
			gapNote: gap.note,
			gapAfterDurationLabel: gapAfter.durationLabel,
			gapAfterState: gapAfter.state,
			gapAfterNote: gapAfter.note,
			isFirst: point.isFirst === true,
			isLast: point.isLast === true,
			timeLabel: point.timeLabel || '',
			durationLabel: resolveDurationLabel(point.durationSec ?? 0),
			address: point.address || '',
			note: point.note || '',
			files: Type.isArray(point.files) ? (point.files as unknown[]) : null,
			coords: point.coords ?? null,
			pathShare: pathShareAt(shareTrack, point.coords, point.time ?? null),
			isDayClosed,
			isSynthetic: point.isSynthetic === true,
			awaitingAddress: isAwaitingAddress(point, checkInId, isAddressWaitExpired),
		};
	});
}

export function buildTimelineSummary(day: TimelineDay = {}): TimelineSummary
{
	const markers = Type.isArray(day.markers) ? (day.markers as DayMarker[]) : [];
	const track = Type.isArray(day.track) ? (day.track as DayTrackPoint[]) : [];
	const serverNow = Number.isFinite(day.timing?.serverNow)
		? (day.timing?.serverNow as number)
		: Math.floor(Date.now() / 1000);
	const checkInsCount = countSignificantEvents(markers);

	return {
		dateLabel: headerDayLabel(markers, track, serverNow),
		checkInsLabel: Loc.getMessagePlural('STAFFTRACK_ROUTE_VIEW_EVENTS_COUNT', checkInsCount, {
			'#COUNT#': String(checkInsCount),
		}) ?? '',
		distanceLabel: formatDistance(routeDistanceMeters(track)),
	};
}
