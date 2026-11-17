import { ReportTypeEnum } from '../enum/src/report-type';

type DateFilter = {
	from?: string | Date;
	to?: string | Date;
};

type GetDailyReportOptions = {
	dateFilter?: DateFilter | null;
	userId?: number;
};

type GetUserReportsOptions = {
	userId?: number;
	dateFilter?: DateFilter;
};

type SaveDailyReportOptions = {
	recordId: number;
	reportText: string;
};

type DailyReport = {
	id: number;
	recordId: number;
	report: string;
	gptReport: string;
	hasGpt: boolean;
	timestamp: number;
	type: string;
	userId: number;
	dateReport: Date;
};

type ReportUser = {
	id: number;
	name: string;
	photo: string;
};

type FullReportToSend = {
	id: number;
	userId: number;
	active: boolean;
	approve: string | null;
	reportType?: ReportTypeEnum;
	dateFrom: number;
	dateTo: number;
	reportDate: number;
	report: string;
	gptReport: string;
	hasGpt: boolean;
	plans: string;
	mark: string | null;
	isReadyForSubmit: boolean;
	files: object | null;
	events: object[];
	tasks: object[];
	fromUser: ReportUser;
	toUsers: ReportUser[];
};

export {
	DateFilter,
	ReportUser,
	FullReportToSend,
	DailyReport,
	GetDailyReportOptions,
	GetUserReportsOptions,
	SaveDailyReportOptions,
};
