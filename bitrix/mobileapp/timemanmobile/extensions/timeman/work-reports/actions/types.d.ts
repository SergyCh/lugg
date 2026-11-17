declare type OpenDiscussChatParams = {
	userIds: number[],
	entityId: number,
	message: string,
	title: string,
};

declare type OpenMonthPickerParams = {
	timestamp?: number,
	onPicked?: (monthStart: number) => void,
};

declare type OpenUserSelectorParams = {
	selectedUserIds?: number[],
	parentWidget?: object,
};
