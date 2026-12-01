import { Type } from 'main.core';

import { distanceMeters, type RouteCoords } from './route-segmenter';

export type ShareTrackPoint = {
	ts?: number | null,
	coords: RouteCoords,
};

export type Rgb = [number, number, number];

type PathLengths = {
	cumulative: number[],
	total: number,
	isOrderedByTime: boolean,
	shares: Map<string, number>,
};

const pathLengthsByTrack: WeakMap<ShareTrackPoint[], PathLengths> = new WeakMap();

function pathLengthsOf(track: ShareTrackPoint[]): PathLengths
{
	let lengths = pathLengthsByTrack.get(track);
	if (!lengths)
	{
		const cumulative = [0];
		let isOrderedByTime = Number.isFinite(track[0].ts);
		for (let i = 1; i < track.length; i++)
		{
			cumulative.push(cumulative[i - 1] + distanceMeters(track[i - 1].coords, track[i].coords));
			isOrderedByTime = isOrderedByTime
				&& Number.isFinite(track[i].ts)
				&& (track[i].ts as number) >= (track[i - 1].ts as number);
		}

		lengths = { cumulative, total: cumulative[cumulative.length - 1], isOrderedByTime, shares: new Map() };
		pathLengthsByTrack.set(track, lengths);
	}

	return lengths;
}

function lengthCoveredBy(track: ShareTrackPoint[], cumulative: number[], time: number): number
{
	const last = track.length - 1;
	const timeOf = (index: number): number => track[index].ts as number;
	if (time <= timeOf(0))
	{
		return 0;
	}

	if (time >= timeOf(last))
	{
		return cumulative[last];
	}

	let low = 0;
	let high = last;
	while (low < high)
	{
		const middle = Math.floor((low + high) / 2);
		if (timeOf(middle) >= time)
		{
			high = middle;
		}
		else
		{
			low = middle + 1;
		}
	}

	if (timeOf(low) === time)
	{
		return cumulative[low];
	}

	const legTimeGone = (time - timeOf(low - 1)) / (timeOf(low) - timeOf(low - 1));

	return cumulative[low - 1] + ((cumulative[low] - cumulative[low - 1]) * legTimeGone);
}

export function pathShareAt(
	track: ShareTrackPoint[] | null | undefined,
	coords: RouteCoords | null | undefined,
	time: number | null = null,
): number | null
{
	if (!Array.isArray(track) || track.length < 2 || !Array.isArray(coords))
	{
		return null;
	}

	const lengths = pathLengthsOf(track);
	if (!Number.isFinite(lengths.total) || lengths.total <= 0)
	{
		return null;
	}

	if (lengths.isOrderedByTime)
	{
		return Number.isFinite(time)
			? lengthCoveredBy(track, lengths.cumulative, time as number) / lengths.total
			: null;
	}

	const key = `${coords[0]},${coords[1]}`;
	if (!lengths.shares.has(key))
	{
		let nearest = 0;
		let nearestMeters = Number.POSITIVE_INFINITY;
		for (const [index, point] of track.entries())
		{
			const meters = distanceMeters(coords, point.coords);
			if (meters < nearestMeters)
			{
				nearestMeters = meters;
				nearest = index;
			}
		}

		lengths.shares.set(key, lengths.cumulative[nearest] / lengths.total);
	}

	return lengths.shares.get(key) as number;
}

export function parseHexRgb(hex: unknown): Rgb | null
{
	if (!Type.isString(hex))
	{
		return null;
	}

	const value = (hex as string).trim().replace(/^#/, '');
	let channels: string[] | null = null;
	if (value.length === 3)
	{
		channels = [value[0] + value[0], value[1] + value[1], value[2] + value[2]];
	}
	else if (value.length === 6)
	{
		channels = [value.slice(0, 2), value.slice(2, 4), value.slice(4, 6)];
	}

	if (!channels)
	{
		return null;
	}

	const rgb = channels.map((channel) => parseInt(channel, 16));

	return rgb.every((component) => Number.isFinite(component)) ? (rgb as Rgb) : null;
}

export function mixRgbColor(from: Rgb, to: Rgb, fraction: number): string
{
	const channel = (i: number): number => Math.round(from[i] + ((to[i] - from[i]) * fraction));

	return `rgb(${channel(0)}, ${channel(1)}, ${channel(2)})`;
}

export function mixHexColors(fromHex: unknown, toHex: unknown, fraction: number): string | null
{
	const fromRgb = parseHexRgb(fromHex);
	const toRgb = parseHexRgb(toHex);
	if (!fromRgb || !toRgb)
	{
		return null;
	}

	return mixRgbColor(fromRgb, toRgb, Math.min(1, Math.max(0, fraction)));
}
