declare type TimelineRailVisibleRange = {
	start: number,
	end: number,
};

declare type TimelineDashedRailProps = {
	testId?: string,
	height?: number,
	offset?: number,
	width: number,
	dashSegmentLength: number,
	dashGapLength: number,
	color?: string,
	visibleRange?: TimelineRailVisibleRange,
	style?: ElementStyle,
};

declare type TimelineRailSegmentProps = {
	testIdSuffix: string,
	left: number,
	top: number,
	height?: number,
	bottom?: number,
	offset?: number,
	visibleRange?: TimelineRailVisibleRange,
	dashed: boolean,
	fromColor: string,
	toColor: string,
};
