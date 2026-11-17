declare type WorkReportsListProps = {
	userId?: number,
	selectedUserIds?: number[],
	parentWidget?: object,
	draftReport?: WorkReportListReport | null,
};

declare type FilterBarSelectedUser = {
	id: number,
	name?: string,
	photo?: string,
};

declare type FilterBarProps = {
	parentWidget: object,
	selectedUserIds?: number[],
	timestamp?: number,
	onUsersSelected?: (users: FilterBarSelectedUser[]) => void,
	onMonthSelected?: (timestamp: number) => void,
};

declare type WorkReportListUser = {
	id: number,
	name?: string,
	photo?: string,
};

declare type WorkReportListReport = {
	id: number,
	userId: number,
	dateFrom?: number | null,
	dateTo?: number | null,
	approve?: string | null,
	gptReport?: string | null,
	fromUser?: WorkReportListUser | null,
	toUsers?: WorkReportListUser[],
};

declare type ReportItemProps = {
	item: {
		id: string,
		itemType: 'WorkReportRow',
		userId: number,
		report: WorkReportListReport,
		showBorder?: boolean,
		onApproveChange?: (rowId: string) => void,
	},
};

declare type UserItemProps = {
	item: {
		id: string,
		itemType: 'WorkReportUser',
		userId: number,
		user: WorkReportListUser,
	},
};

declare type WorkReportsListActionParams = {
	loadItems: {
		filter: {
			userIds?: number[],
			dateFrom: number,
			dateTo: number,
		},
	},
};
