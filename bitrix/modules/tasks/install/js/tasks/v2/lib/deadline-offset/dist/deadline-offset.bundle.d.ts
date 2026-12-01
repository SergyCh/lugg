/* eslint-disable */
type DeadlineReplicateParams = {
	deadlineOffset?: number | null;
	deadlineType?: string | null;
};

declare namespace BX.Tasks.V2.Lib {
	const DeadlineType: Readonly<{
		CreationDay: "creation_day";
	}>;

	function getEffectiveDeadlineOffset(replicateParams: DeadlineReplicateParams | null | undefined): number | null;

	function withDeadlineOffset(replicateParams: DeadlineReplicateParams, offsetSec: number | null): DeadlineReplicateParams;
}
