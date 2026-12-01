declare type DailyPointBudgetProps = {
	// the local calendar day of the device as 'YYYY-MM-DD', the same calendar the map filters by
	readLocalDate?: (() => string | null) | null,
	// null means the record of the work day is not loaded yet, never "another record"
	readWorkDayRecordId?: (() => number | string | null) | null,
	// the mark of unsaved tracker state; the budget owns no storage key and never writes one itself
	markDirty?: (() => void) | null,
	// the diagnostic journal, injected and optional: without it the budget works silently. Only a stage,
	// an outcome and the step of coarsening ever reach it, all three values of the frozen lists of the journal
	telemetry?: { record: (stage: string, outcome: string, details: { count: number }) => void } | null,
};

// The fields the budget contributes to the snapshot of the tracker. It has no snapshot of its own: the
// pair and the counter are serialized together with the rest of the tracker state under one storage key
declare type DailyPointBudgetState = {
	budgetScope: string | null,
	budgetSpentToday: number,
};
