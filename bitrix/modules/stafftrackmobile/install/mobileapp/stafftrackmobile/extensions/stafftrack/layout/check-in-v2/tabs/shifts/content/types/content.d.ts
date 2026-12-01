declare type CheckInV2ContentProps = {
	preloadData: { isEnabled?: boolean },
	parentWidget: LayoutWidget,
	tabsWidget: { nestedWidgets: () => Record<string, LayoutWidget> },
	tabId?: string,
	isTabUnavailable?: boolean,
};

declare type CheckInV2ContentState = {
	isDisabled: boolean,
	isGeoDisabled: boolean,
	isLoading: boolean,
	isSearchResultEmpty: boolean,
	isTextSearchApplied: boolean,
	viewMode: 'employeeList' | 'employeeRoute',
	selectedEmployeeId: number | null,
	isMapReady: boolean,
	routeStatus: 'idle' | 'loading' | 'ready',
};
