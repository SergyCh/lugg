declare type LocationPermissionPopupProps = {
	layout?: LayoutWidget,
	isAutoCheckInEnabledInSettings?: boolean,
	isCheckInRequiredOnWorkDayStart?: boolean,
	isLocationPermissionGranted?: boolean,
	onAllow?: () => void | Promise<void>,
};
