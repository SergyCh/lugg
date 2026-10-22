declare type WorkReportsPreloadData = {
	draftReport: object | null,
};

declare type WorkReportsContentProps = {
	parentWidget: object,
	tabsWidget?: object,
	preloadData?: WorkReportsPreloadData,
};
