declare type OnboardingType = 'manager' | 'employee';

declare type OnboardingProps = {
	type?: OnboardingType,
	onActivate: (id: string) => Promise<void>,
	onClose?: (result: { wasSuccessful: boolean, shouldRevealCheckIn: boolean }) => void,
	isPlanningServiceEnabled?: boolean,
	isWorkReportsEnabled?: boolean,
	canEnableFeatures?: boolean,
	isGeoFeaturesAvailableByRegion?: boolean,
};

declare type OnboardingState = {
	showSuccess: boolean,
};

declare type OnboardingRunResultValue = 'queued' | 'not_needed' | 'unknown';
