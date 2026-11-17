import type { FullReportToSend } from '../../api/types';

type FullReportBoxOpenOptions = {
	prepareRequest?: () => Promise<void>;
	parentWidget?: object;
	dateReport?: Date;
};

type FullReportBoxOpenReportOptions = {
	parentWidget?: object;
	reportToSend?: FullReportToSend;
	onSent?: () => void;
	dateReport?: Date;
};

type FullReportBoxFetchOptions = {
	prepareRequest?: (() => Promise<void>) | null;
};

export {
	FullReportBoxOpenOptions,
	FullReportBoxFetchOptions,
	FullReportBoxOpenReportOptions,
};
