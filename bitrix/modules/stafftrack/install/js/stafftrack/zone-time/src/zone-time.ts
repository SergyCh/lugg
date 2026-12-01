import { DateTimeFormat } from 'main.date';
import { Type } from 'main.core';

const MIN_ZONE_OFFSET_SECONDS = -12 * 3600;
const MAX_ZONE_OFFSET_SECONDS = 14 * 3600;

const MILLISECONDS_IN_DAY = 24 * 3600 * 1000;
const CLOCK_REFERENCE_DAY_MS = Date.UTC(2001, 0, 15);
const CLOCK_DAYS_TRIED = 4;

const TIME_FORMAT_KEY = 'SHORT_TIME_FORMAT';
const DATE_FORMAT_KEY = 'DAY_MONTH_FORMAT';

export type ZonedCheckIn = {
	time?: number | null,
	dateCreate?: string | null,
};

function wallClockOf(timestampSec: number, offsetSec: number): Date
{
	return new Date((timestampSec + offsetSec) * 1000);
}

function localMomentShowing(hours: number, minutes: number): Date
{
	let fallback: Date | null = null;

	for (let shift = 0; shift < CLOCK_DAYS_TRIED; shift++)
	{
		const day = new Date(CLOCK_REFERENCE_DAY_MS + (shift * MILLISECONDS_IN_DAY));
		const moment = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes, 0, 0);

		if (moment.getHours() === hours && moment.getMinutes() === minutes)
		{
			return moment;
		}

		fallback = fallback ?? moment;
	}

	return fallback as Date;
}

function dayMomentInZone(timestampSec: number, offsetSec: number | null): Date
{
	if (!Number.isFinite(offsetSec))
	{
		return new Date(timestampSec * 1000);
	}

	const wall = wallClockOf(timestampSec, offsetSec as number);

	return new Date(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate(), 12, 0, 0, 0);
}

function print(moment: Date, formatKey: string): string
{
	return DateTimeFormat.format(DateTimeFormat.getFormat(formatKey), moment.getTime() / 1000);
}

export function zoneOffsetOfCheckIn(checkIn: ZonedCheckIn | null | undefined): number | null
{
	const time = checkIn?.time;
	const dateCreate = checkIn?.dateCreate;

	if (!Number.isFinite(time) || !Type.isStringFilled(dateCreate))
	{
		return null;
	}

	const wallMs = Date.parse(`${(dateCreate as string).replace(' ', 'T')}Z`);
	if (Number.isNaN(wallMs))
	{
		return null;
	}

	const offset = Math.round(wallMs / 1000) - (time as number);

	return offset >= MIN_ZONE_OFFSET_SECONDS && offset <= MAX_ZONE_OFFSET_SECONDS ? offset : null;
}

export function formatTimeInZone(timestampSec: number | null | undefined, offsetSec: number | null | undefined): string
{
	if (!Number.isFinite(timestampSec))
	{
		return '';
	}

	if (!Number.isFinite(offsetSec))
	{
		return print(new Date((timestampSec as number) * 1000), TIME_FORMAT_KEY);
	}

	const wall = wallClockOf(timestampSec as number, offsetSec as number);

	return print(localMomentShowing(wall.getUTCHours(), wall.getUTCMinutes()), TIME_FORMAT_KEY);
}

export function formatDateInZone(timestampSec: number | null | undefined, offsetSec: number | null | undefined): string
{
	if (!Number.isFinite(timestampSec))
	{
		return '';
	}

	return print(dayMomentInZone(timestampSec as number, offsetSec ?? null), DATE_FORMAT_KEY);
}
