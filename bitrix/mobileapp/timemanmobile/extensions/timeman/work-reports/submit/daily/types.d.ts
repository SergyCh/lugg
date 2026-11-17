import { DailyReport, DateFilter } from '../../api/types';
import { LayoutWidget } from '../../../../../../../../../mobile/dev/janative/api';

type DailyReportBoxOpenOptions = {
	prepareRequest: () => Promise<{ dateFilter: DateFilter }>;
	parentWidget?: object;
};

type DailyReportBoxOpenReportOptions = {
	dateFilter?: DateFilter | null;
	parentWidget?: object;
	data?: DailyReport;
};

type DailyReportBoxFetchOptions = {
	prepareRequest?: (() => Promise<{ dateFilter: DateFilter }>) | null;
	dateFilter?: DateFilter | null;
};

type CreateContainerComponentParams = {
	data: DailyReport;
};

type CreateReportComponentParams = {
	data: DailyReport;
};

type DailyReportContainerProps = {
	layoutWidget: LayoutWidget;
	parentWidget: object;
	data: DailyReport;
	onSave: (args: { report: string }) => Promise<void>;
};

type SaveReportParams = {
	recordId: number;
	layoutWidget: LayoutWidget;
};

type OpenSheetOptions = {
	data: DailyReport;
	component: (layoutWidget: LayoutWidget) => object;
	height: number;
};

type StatusViewProps = {
	layoutWidget: LayoutWidget;
	parentWidget: object;
	hasGpt: boolean;
	date?: string;
	onContinue: () => void;
};

export {
	LayoutWidget,
	DailyReportBoxOpenOptions,
	DailyReportBoxOpenReportOptions,
	DailyReportBoxFetchOptions,
	CreateContainerComponentParams,
	CreateReportComponentParams,
	DailyReportContainerProps,
	SaveReportParams,
	OpenSheetOptions,
	StatusViewProps,
};
