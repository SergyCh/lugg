import { Type } from 'main.core';

const OFFICE_MARKER_PREFIX = 'office-';

export function getOfficeMarkerId(officeId: number): string
{
	return `${OFFICE_MARKER_PREFIX}${officeId}`;
}

export function getOfficeIdFromMarker(markerId: unknown): number | null
{
	if (!Type.isString(markerId) || !markerId.startsWith(OFFICE_MARKER_PREFIX))
	{
		return null;
	}

	const officeId = Number.parseInt(markerId.slice(OFFICE_MARKER_PREFIX.length), 10);

	return Number.isNaN(officeId) ? null : officeId;
}
