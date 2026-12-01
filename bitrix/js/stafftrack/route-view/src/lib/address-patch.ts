import { Type } from 'main.core';

import { type DayMarker, type DayTrackPoint } from './route-points';

export type AddressByCheckInId = Record<string | number, string | null | undefined>;

export type PatchedDay = {
	markers: DayMarker[],
	track: DayTrackPoint[],
};

type AddressedPoint = { id?: number, address?: string };

function applyResolvedAddresses<T extends AddressedPoint>(points: T[], addressByCheckInId: AddressByCheckInId): T[]
{
	let changed = false;
	const patched = points.map((point) => {
		if (!Number.isInteger(point.id) || (point.id as number) <= 0)
		{
			return point;
		}

		const address = addressByCheckInId[point.id as number];
		if (!Type.isStringFilled(address))
		{
			return point;
		}

		changed = true;

		return { ...point, address: address as string };
	});

	return changed ? patched : points;
}

export function patchAddresses(
	markers: DayMarker[] | null | undefined,
	track: DayTrackPoint[] | null | undefined,
	addressByCheckInId: AddressByCheckInId | null | undefined,
): PatchedDay | null
{
	if (!Type.isPlainObject(addressByCheckInId))
	{
		return null;
	}

	const dayMarkers = Type.isArray(markers) ? (markers as DayMarker[]) : [];
	const dayTrack = Type.isArray(track) ? (track as DayTrackPoint[]) : [];
	const patchedMarkers = applyResolvedAddresses(dayMarkers, addressByCheckInId as AddressByCheckInId);
	const patchedTrack = applyResolvedAddresses(dayTrack, addressByCheckInId as AddressByCheckInId);

	if (patchedMarkers === dayMarkers && patchedTrack === dayTrack)
	{
		return null;
	}

	return { markers: patchedMarkers, track: patchedTrack };
}
