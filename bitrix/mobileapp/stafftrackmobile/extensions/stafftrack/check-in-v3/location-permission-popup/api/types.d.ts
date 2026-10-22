declare type LocationPermissionPopupState = {
	// false when the server verdict is unknown (request failed): the flags below are defaults, not an answer
	isLoaded: boolean,
	isAutoCheckInEnabledInSettings: boolean,
	isCheckInRequiredOnWorkDayStart: boolean,
	isCheckInRolloutEnabled: boolean,
	// true unless the server answered an explicit ban: a server that does not know the field yet is
	// a server of a portal the check-in was never restricted on
	isGeoFeaturesAvailableByRegion: boolean,
};
