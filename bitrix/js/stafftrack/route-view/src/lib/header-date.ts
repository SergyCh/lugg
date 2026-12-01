import { Type } from 'main.core';
import { formatDateInZone } from 'stafftrack.zone-time';

import { dayZoneOffset, type DayMarker, type DayTrackPoint } from './route-points';

function earliestTimeSec(markers: DayMarker[], track: DayTrackPoint[]): number | null
{
	let earliest: number | null = null;

	for (const list of [track, markers])
	{
		for (const item of list)
		{
			const time = item?.time;
			if (Number.isFinite(time) && (earliest === null || (time as number) < earliest))
			{
				earliest = time as number;
			}
		}
	}

	return earliest;
}

export function headerDayLabel(
	markers: DayMarker[] | null | undefined,
	track: DayTrackPoint[] | null | undefined,
	selectedTimestampSec: number,
): string
{
	const dayMarkers = Type.isArray(markers) ? (markers as DayMarker[]) : [];
	const zoneOffsetSec = dayZoneOffset(dayMarkers);

	if (zoneOffsetSec === null)
	{
		return formatDateInZone(selectedTimestampSec, null);
	}

	const dayStartSec = earliestTimeSec(dayMarkers, Type.isArray(track) ? (track as DayTrackPoint[]) : []);

	if (dayStartSec === null)
	{
		return formatDateInZone(selectedTimestampSec, null);
	}

	return formatDateInZone(dayStartSec, zoneOffsetSec);
}
