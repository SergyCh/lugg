import type { DailyReport, DateFilter } from '../../api/types';
import { LayoutWidget, PageManager } from '../../../../../../../../../mobile/dev/janative/api';

type SheetHostWidget = PageManager | LayoutWidget;

type PrepareRequestResult = {
	dateFilter?: DateFilter;
	recordId?: number | null;
};

type DailyReportBoxOptions = {
	parentWidget?: SheetHostWidget;
};

type DailyReportBoxOpenOptions = DailyReportBoxOptions & {
	prepareRequest: () => Promise<PrepareRequestResult>;
};

type WorkReportViewOptions = {
	readOnly?: boolean;
};

type DailyReportBoxOpenReportOptions = DailyReportBoxOptions & {
	userId?: number;
	dateFilter?: DateFilter | null;
	recordId?: number | null;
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
	parentWidget: SheetHostWidget;
	data: DailyReport;
	onSave: (args: { report: string }) => Promise<void>;
	onReportChange?: (report: string | null) => void;
};

type DailyReportLayoutResult = {
	component: (layoutWidget: LayoutWidget) => LayoutComponent;
	data: DailyReport;
};

type SaveReportParams = {
	recordId: number;
	layoutWidget: LayoutWidget;
};

type RegisterDismissSaveParams = {
	layoutWidget: LayoutWidget;
};

type SaveDailyReportSilentlyParams = {
	recordId: number | null;
};

type OpenSheetOptions = {
	component: (layoutWidget: LayoutWidget) => LayoutComponent;
	height: number;
	title?: string;
};

type StatusViewProps = {
	layoutWidget: LayoutWidget;
	parentWidget: SheetHostWidget;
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
	SheetHostWidget,
	WorkReportViewOptions,
	PrepareRequestResult,
	DailyReportBoxOptions,
	DailyReportBoxOpenOptions,
	DailyReportBoxOpenReportOptions,
	DailyReportBoxFetchOptions,
	CreateContainerComponentParams,
	CreateReportComponentParams,
	DailyReportLayoutResult,
	DailyReportContainerProps,
	SaveReportParams,
	RegisterDismissSaveParams,
	SaveDailyReportSilentlyParams,
	OpenSheetOptions,
	StatusViewProps,
	StatusViewBannerProps,
};
