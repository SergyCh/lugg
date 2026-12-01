declare type WorkdayIntentCheck = {
	trigger: string,
	isSettled: boolean,
	isOpenStarted: boolean,
	slotTimer: number | null,
};

// The fields of the answer of getWorkdayIntentBoxData the checks read, not the whole answer.
declare type WorkdayIntentBoxData = {
	canOpen: boolean,
	refusalReason?: string | null,
	checkedAt?: number,
	schedule?: {
		mode: string,
		targetStartTimestamp: number,
		targetStartBasis?: string,
	} | null,
};
