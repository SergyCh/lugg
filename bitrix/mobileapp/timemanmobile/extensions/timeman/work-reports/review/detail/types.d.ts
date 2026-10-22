import type { FullReportToSend } from '../../api/types';

type WorkReportApproveChange = (reportId: number, isApproved: boolean) => void;

type WorkReportDetailProps = {
	item: FullReportToSend,
	onApproveChange?: WorkReportApproveChange,
};

type WorkReportDetailOpenOptions = {
	item: FullReportToSend,
	onApproveChange?: WorkReportApproveChange,
	parentWidget?: object,
};

export { WorkReportDetailProps, WorkReportDetailOpenOptions };
