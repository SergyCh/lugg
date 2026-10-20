declare type AhaStepTarget = string | Record<string, unknown> | null;

declare type AhaMomentsHost = {
	addCheckInButtonRef: AhaStepTarget,
	checkInsButtonRef: AhaStepTarget,
	isAhaScreenReady: () => boolean,
};

declare type AhaStepConfig = {
	id: string,
	testId: string,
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

declare type AhaRunResultValue = 'started' | 'not_applicable' | 'aborted';
