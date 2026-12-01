declare type LocationPermissionPopupState = {
	// false when the server verdict is unknown (request failed): the flags below are defaults, not an answer
	isLoaded: boolean,
	// true when the server refused the action with a 403: a final answer, unlike a failed request
	isAccessDenied: boolean,
	isAutoCheckInEnabledInSettings: boolean,
	isCheckInRequiredOnWorkDayStart: boolean,
	isCheckInRolloutEnabled: boolean,
	isPresenceSignalEnabled: boolean,
	// true only on an explicit answer of the server: a server that does not send the key yet has no
	// limit. With isLoaded false it is a default too, so a caller that must not show the popup on an
	// unknown state checks isLoaded as well
	isPostponementLimitReached: boolean,
	// true unless the server answered an explicit ban: a server that does not know the field yet is
	// a server of a portal the check-in was never restricted on
	isGeoFeaturesAvailableByRegion: boolean,
};
