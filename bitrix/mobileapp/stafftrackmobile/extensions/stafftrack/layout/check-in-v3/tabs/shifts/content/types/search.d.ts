declare type CheckInV3SearchProps = {
	layout: LayoutWidget,
	onShow: () => void,
	onHide: () => void,
	onSearch: (params?: CheckInV3SearchParams) => void | Promise<void>,
	onCancel: () => void,
	isCheckInV3StaffSelectorEnabled: boolean,
};

declare type CheckInV3SearchEntity = Pick<NestedDepartmentSelectorTreeItem, 'id'> & {
	type: NestedDepartmentSelectorTreeItem['entityId'],
};

declare type CheckInV3SearchParams = {
	entities?: Array<CheckInV3SearchEntity>,
};
