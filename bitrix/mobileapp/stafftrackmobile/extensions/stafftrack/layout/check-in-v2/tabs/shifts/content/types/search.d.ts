declare type CheckInV2SearchProps = {
	layout: LayoutWidget,
	onShow: () => void,
	onHide: () => void,
	onSearch: () => void,
	onCancel: () => void,
};

declare type CheckInV2SearchEmployee = {
	name?: string,
	firstName?: string,
	lastName?: string,
	secondName?: string,
};
