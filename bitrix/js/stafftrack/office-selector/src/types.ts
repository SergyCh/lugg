export type OfficeSelectorOpenOptions = {
	multiple?: boolean,
	selectedIds?: number[],
	excludedIds?: number[],
	targetNode?: HTMLElement,
};

export type OfficeSelectorItem = {
	id: number,
	title: string,
};
