declare type GeoAccessState = {
	isRemembered: boolean,
	isPermissionGranted: boolean,
	// The consent alone, as the row shows it: the permission of the phone does not change it.
	hasAccess: boolean,
};

declare type GeoAccessGrantOutcome = 'success' | 'denied' | 'unavailable' | 'timeout' | 'pending';

declare type GeoAccessGrantResult = {
	outcome: GeoAccessGrantOutcome,
	// The permission of the phone as it stood BEFORE the request. Absent on the 'pending' outcome
	// alone: a tap that arrived over an attempt already standing asks the phone about nothing, so
	// it has nothing to say about what the permission was.
	hadPermission?: boolean,
};
