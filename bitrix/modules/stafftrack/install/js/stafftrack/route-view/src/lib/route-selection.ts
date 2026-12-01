import { MarkerType } from 'location.check-in';

import { type RouteMarkerAsset } from './route-assets';

const holdsMarker = (marker: RouteMarkerAsset, markerId: string): boolean => (
	marker.id === markerId || marker.memberIds.includes(markerId)
);

export function withActiveMarker(markers: RouteMarkerAsset[], markerId: string | null): RouteMarkerAsset[]
{
	return markers.map((marker) => {
		if (marker.type === MarkerType.EMPLOYEE_AVATAR)
		{
			return marker;
		}

		return {
			...marker,
			data: { ...marker.data, active: markerId !== null && holdsMarker(marker, markerId) },
		};
	});
}
