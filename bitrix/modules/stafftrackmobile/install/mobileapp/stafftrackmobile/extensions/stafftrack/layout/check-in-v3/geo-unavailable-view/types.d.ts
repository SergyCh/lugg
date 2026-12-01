declare type GeoUnavailableReasonValue = string;

declare type GeoUnavailableViewProps = {
	testId?: string,
	reason?: GeoUnavailableReasonValue,
	onRetry?: () => void,
	isRetrying?: boolean,
};
