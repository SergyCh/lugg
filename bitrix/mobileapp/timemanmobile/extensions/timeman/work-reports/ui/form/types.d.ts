import { LayoutWidget } from '../../../../../../../../../mobile/dev/janative/api';

type WorkReportUser = {
	id: number,
	name: string,
	photo: string,
};

type WorkReportFormProps = {
	buttonText?: string;
	report?: string | null;
	gptReport?: string | null;
	hasGpt?: boolean;
	period?: object;
	gptReportTitle?: string;
	dateReport?: Date | null;
	checkInCount?: number;
	snapshotUrl?: string | null;
	onClick?: (params: WorkReportFormOnClick) => void;
	layoutWidget?: LayoutWidget;
};

type WorkReportFormOnClick = {
	report: string | null;
};

type ContentHeightOptions = {
	hasGpt?: boolean;
	hasMap?: boolean;
};

export { WorkReportFormProps, WorkReportFormOnClick, WorkReportUser, ContentHeightOptions };
