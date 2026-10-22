/**
 * One of the CompactDisabledGeoViewReason values of extension.js. The set of reasons is a
 * runtime constant of the component, so it is not duplicated here as an enum.
 */
declare type CompactDisabledGeoViewReasonValue = string;

declare type CompactDisabledGeoViewProps = {
	testId?: string,
	reason?: CompactDisabledGeoViewReasonValue,
	onRequestGeoAccess: () => void,
};
