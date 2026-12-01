declare type CheckInV3ContentProps = {
	preloadData: { isEnabled?: boolean },
	parentWidget: LayoutWidget,
	tabsWidget: { nestedWidgets: () => Record<string, LayoutWidget> },
	tabId?: string,
	isTabUnavailable?: boolean,
	introClipRun?: ICheckInV3IntroClipRun,
};

declare type CheckInV3ContentState = {
	isDisabled: boolean,
	isGeoDisabled: boolean,
	isLoading: boolean,
	isSearchResultEmpty: boolean,
	isTextSearchApplied: boolean,
	viewMode: 'employeeList' | 'employeeRoute' | 'teamRoutes',
	selectedEmployeeId: number | null,
	isMapReady: boolean,
	routeStatus: 'idle' | 'loading' | 'ready',
	isGeoEncryptionAvailable: boolean,
	isSearchActive: boolean,
	isFitToMeActive: boolean,
	isWorkdayStateSettled: boolean,
};

declare type CheckInV3PillAccentFxProps = {
	color: string,
	analytics?: { section?: string, element?: string },
};

declare type CheckInV3PillAccentFxState = Record<string, never>;

declare interface ICheckInV3IntroClipRun
{
	readonly isCovering: boolean;
	subscribe(listener: (phase: string) => void): () => void;
	contentReady(): void;
	waitForPage(): void;
	endMeasure(source: string): void;
}
