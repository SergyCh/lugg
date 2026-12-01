import { ajax, Type } from 'main.core';
import { type DayMarker, type DayTiming, type DayTrackPoint } from 'stafftrack.route-view';

const ROUTE_ACTION = 'stafftrack.CheckInRoute.get';

export const ROUTE_ACCESS_DENIED = 'STAFFTRACK_ROUTE_ACCESS_DENIED';
export const ROUTE_REQUEST_FAILED = 'STAFFTRACK_ROUTE_REQUEST_FAILED';

const TRACK_KEYS = ['id', 'time', 'gapBefore', 'address', 'gapBeforeSec', 'pausedBeforeSec'] as const;

const MARKER_KEYS = [
	'id',
	'kind',
	'address',
	'time',
	'duration',
	'observedDuration',
	'description',
	'files',
	'dateCreate',
] as const;

const TIMING_KEYS = [
	'serverNow',
	'isDayLive',
	'dayStartTimestamp',
	'dayCloseTimestamp',
	'headGapSec',
	'headPausedSec',
	'tailPausedSec',
	'tailPauseOpen',
	'durationsSuppressed',
] as const;

export type RouteDayEmployee = {
	id: number,
	name: string,
	workPosition: string,
	avatar: string,
};

export type RouteDay = {
	employee: RouteDayEmployee | null,
	pullTag: string,
	track: DayTrackPoint[],
	markers: DayMarker[],
	isDayClosed: boolean,
	timing: DayTiming,
};

export type RouteLoadError = Error & { code: string };

const routeLoadError = (code: string): RouteLoadError => Object.assign(new Error(code), { code });

const asRecord = (value: unknown): Record<string, unknown> => (
	Type.isPlainObject(value) ? value as Record<string, unknown> : {}
);

const asList = (value: unknown): Array<Record<string, unknown>> => (
	Array.isArray(value) ? value.map((item) => asRecord(item)) : []
);

function toFiniteNumber(value: unknown): number | null
{
	const numeric = Type.isStringFilled(value) ? Number(value) : value;

	return Type.isNumber(numeric) && Number.isFinite(numeric) ? numeric : null;
}

function pick(source: Record<string, unknown>, keys: readonly string[]): Record<string, unknown>
{
	const picked: Record<string, unknown> = {};

	keys.forEach((key) => {
		if (key in source)
		{
			picked[key] = source[key];
		}
	});

	return picked;
}

function withCoords<T>(point: Record<string, unknown>, keys: readonly string[]): T | null
{
	const lat = toFiniteNumber(point.lat);
	const lon = toFiniteNumber(point.lon);

	return lat === null || lon === null ? null : { ...pick(point, keys), lat, lon } as T;
}

function parsePoints<T>(value: unknown, keys: readonly string[]): T[]
{
	const points: T[] = [];

	asList(value).forEach((point) => {
		const parsed = withCoords<T>(point, keys);

		if (parsed !== null)
		{
			points.push(parsed);
		}
	});

	return points;
}

function parseMarkers(value: unknown): DayMarker[]
{
	return parsePoints<DayMarker>(value, MARKER_KEYS)
		.filter((marker) => Number.isInteger(marker.id) && marker.id > 0)
	;
}

function parseEmployee(value: unknown): RouteDayEmployee | null
{
	const employee = asRecord(value);
	const id = toFiniteNumber(employee.id);

	if (id === null || id <= 0)
	{
		return null;
	}

	return {
		id,
		name: Type.isString(employee.name) ? employee.name : '',
		workPosition: Type.isString(employee.workPosition) ? employee.workPosition : '',
		avatar: Type.isString(employee.avatar) ? employee.avatar : '',
	};
}

function errorCodeOf(reason: unknown): string
{
	const errors = asRecord(reason).errors;
	const code = Array.isArray(errors) ? asRecord(errors[0]).code : null;

	return Type.isStringFilled(code) ? code as string : ROUTE_REQUEST_FAILED;
}

export class RouteApi
{
	async get(employeeId: number): Promise<RouteDay>
	{
		const day = asRecord(asRecord(await this.#request(employeeId)).data);

		return {
			employee: parseEmployee(day.employee),
			pullTag: Type.isString(day.pullTag) ? day.pullTag : '',
			track: parsePoints<DayTrackPoint>(day.track, TRACK_KEYS),
			markers: parseMarkers(day.markers),
			isDayClosed: day.isDayClosed === true,
			timing: pick(day, TIMING_KEYS) as DayTiming,
		};
	}

	async #request(employeeId: number): Promise<unknown>
	{
		try
		{
			return await ajax.runAction(ROUTE_ACTION, { data: { employeeId } });
		}
		catch (reason)
		{
			throw routeLoadError(errorCodeOf(reason));
		}
	}
}

export const routeApi = new RouteApi();
