import type { DailyReport, DateFilter } from '../../api/types';
import { LayoutWidget } from '../../../../../../../../../mobile/dev/janative/api';

type PrepareRequestResult = {
	dateFilter?: DateFilter;
	recordId?: number | null;
};

type DailyReportBoxOpenOptions = {
	prepareRequest: () => Promise<PrepareRequestResult>;
	parentWidget?: object;
};

type WorkReportViewOptions = {
	readOnly?: boolean;
};

type DailyReportBoxOpenReportOptions = {
	userId?: number;
	dateFilter?: DateFilter | null;
	recordId?: number | null;
	parentWidget?: object;
	data?: DailyReport;
	viewOptions?: WorkReportViewOptions;
};

type DailyReportBoxFetchOptions = {
	prepareRequest?: (() => Promise<PrepareRequestResult>) | null;
	userId?: number;
	dateFilter?: DateFilter | null;
	recordId?: number | null;
};

type CreateContainerComponentParams = {
	data: DailyReport;
};

type CreateReportComponentParams = {
	data: DailyReport;
	viewOptions?: WorkReportViewOptions;
};

type DailyReportContainerProps = {
	layoutWidget: LayoutWidget;
	parentWidget: object;
	data: DailyReport;
	onSave: (args: { report: string }) => Promise<void>;
	onReportChange?: (report: string | null) => void;
};

type SaveReportParams = {
	recordId: number;
	layoutWidget: LayoutWidget;
	dateReport: Date;
};

type RegisterDismissSaveParams = {
	layoutWidget: LayoutWidget;
};

type SaveDailyReportSilentlyParams = {
	recordId: number;
};

type OpenSheetOptions = {
	component: (layoutWidget: LayoutWidget) => object;
	height: number;
	title?: string;
};

type StatusViewProps = {
	layoutWidget: LayoutWidget;
	parentWidget: object;
	hasGpt: boolean;
	hasAutoReport: boolean;
	date?: string;
	onContinue: () => void;
};

type StatusViewBannerProps = {
	text: string;
	hasAutoReport: boolean;
	hasGpt: boolean;
};

export {
	LayoutWidget,
	WorkReportViewOptions,
	PrepareRequestResult,
	DailyReportBoxOpenOptions,
	DailyReportBoxOpenReportOptions,
	DailyReportBoxFetchOptions,
	CreateContainerComponentParams,
	CreateReportComponentParams,
	DailyReportContainerProps,
	SaveReportParams,
	RegisterDismissSaveParams,
	SaveDailyReportSilentlyParams,
	OpenSheetOptions,
	StatusViewProps,
	StatusViewBannerProps,
};
