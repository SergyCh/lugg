declare type AhaStepTarget = string | Record<string, unknown> | null;

declare type AhaMomentsHost = {
	addCheckInButtonRef: AhaStepTarget,
	checkInsButtonRef: AhaStepTarget,
	isAhaScreenReady: (mode?: AhaRunModeValue) => boolean,
};

declare type AhaStepConfig = {
	id: string,
	testId: string,
	requiresGeo?: boolean,
	getTargetRef: (content: AhaMomentsHost) => AhaStepTarget,
	title: string,
	description: string,
};

declare type AhaVisibleStep = {
	step: AhaStepConfig,
	canonicalIndex: number,
};

declare type AhaStepProgress = {
	current: number,
	total: number,
};

declare type AhaStepAction = 'next' | 'stop';

declare type AhaStepOutcome = {
	action: AhaStepAction,
	isShown: boolean,
};

declare type AhaRunResultValue = 'started' | 'started_geo_pending' | 'not_applicable' | 'aborted';

declare type AhaRunModeValue = 'full' | 'no_geo';
