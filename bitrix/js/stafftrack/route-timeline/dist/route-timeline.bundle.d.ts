/* eslint-disable */
type RouteTimelineOptions = {
	onRowSelect?: (checkInId: number | null, row: BX.Stafftrack.RouteView.TimelineRow) => void;
	onRetry?: () => void;
	onCollapsedChange?: (isCollapsed: boolean) => void;
};

type TimelineEmployee = {
	id: number;
	name: string;
	workPosition: string;
	avatar: string;
};

type RouteTimelineDayOptions = {
	colors?: BX.Stafftrack.RouteView.DayColors | null;
	isDayClosed?: boolean;
};

declare namespace BX.Stafftrack {
	class RouteTimeline {
		constructor(container: HTMLElement, options?: RouteTimelineOptions);
		setDay(rows: BX.Stafftrack.RouteView.TimelineRow[], summary: BX.Stafftrack.RouteView.TimelineSummary | null, employee: TimelineEmployee | null, options?: RouteTimelineDayOptions): void;
		setState(state: string): void;
		selectRow(checkInId: number | null): void;
		destroy(): void;
	}

	const RouteTimelineState: Readonly<{
		LOADING: "loading";
		READY: "ready";
		EMPTY: "empty";
		ERROR: "error";
	}>;
}
