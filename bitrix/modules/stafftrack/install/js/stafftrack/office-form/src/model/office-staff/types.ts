export type StaffEntity = {
	type: string,
	id: number | string,
};

export type StaffItem = StaffEntity & {
	title: string,
	avatar: string | null,
};

// The counts of the server; the added count and the echo of the removed come only for an edited office
export type StaffPreview = {
	total: number,
	limit: number,
	moversCount: number,
	movesFingerprint: string,
	excludedUserIds: number[],
	addedCount?: number,
	removedUserIds?: number[],
};

export type StaffStatus = 'idle' | 'loading' | 'ready' | 'error';

export type StaffFailure = {
	kind:
		| 'tooManyCodes'
		| 'tooMany'
		| 'tooManyAdded'
		| 'selectionTooLarge'
		| 'tooManyRemoved'
		| 'unsupported'
		| 'network'
		| 'server',
	limit?: number,
	titles?: string[],
	atSave?: boolean,
};

export type OfficeStaffState = {
	selection: StaffItem[],
	preview: StaffPreview | null,
	excludedUserIds: number[],
	status: StaffStatus,
	failure: StaffFailure | null,
	generation: number,
	// Zero for a new office
	officeId: number,
	assignedCount: number,
	removedUserIds: number[],
	isLocked: boolean,
};
