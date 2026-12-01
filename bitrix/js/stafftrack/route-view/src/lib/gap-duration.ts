import { Loc } from 'main.core';

import { SIGNIFICANT_SILENCE_SEC } from '../const/thresholds';

const HOUR_SEC = 3600;
const MINUTES_IN_HOUR = 60;
const STEP_UNDER_HOUR_MIN = 5;
const STEP_FROM_HOUR_MIN = 10;

export function formatTimeOffset(minutes: number): string
{
	const hours = Math.floor(minutes / MINUTES_IN_HOUR);
	const restMinutes = minutes % MINUTES_IN_HOUR;
	const parts: string[] = [];

	if (hours > 0)
	{
		parts.push(Loc.getMessage('STAFFTRACK_ROUTE_VIEW_HOURS_SHORT', { '#COUNT#': String(hours) }) ?? '');
	}

	if (restMinutes > 0)
	{
		parts.push(Loc.getMessage('STAFFTRACK_ROUTE_VIEW_MINUTES_SHORT', { '#COUNT#': String(restMinutes) }) ?? '');
	}

	return parts.join(' ');
}

export function isVisibleGap(gapSec: unknown): boolean
{
	return Number.isFinite(gapSec) && (gapSec as number) >= SIGNIFICANT_SILENCE_SEC;
}

export function roundGapMinutes(sec: number): number
{
	const minutes = Math.floor(sec / MINUTES_IN_HOUR);
	const step = sec < HOUR_SEC ? STEP_UNDER_HOUR_MIN : STEP_FROM_HOUR_MIN;

	return Math.round(minutes / step) * step;
}

function spellDuration(sec: unknown): string | null
{
	if (!Number.isFinite(sec) || (sec as number) <= 0)
	{
		return null;
	}

	const label = formatTimeOffset(roundGapMinutes(sec as number));

	return label === '' ? null : label;
}

export function formatGapDuration(gapSec: unknown, labelSec: unknown = gapSec): string | null
{
	return isVisibleGap(gapSec) ? spellDuration(labelSec) : null;
}
