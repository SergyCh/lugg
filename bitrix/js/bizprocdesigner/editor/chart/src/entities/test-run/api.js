import { post } from '../../shared/api';
import { type ActiveRun, type RunForm, type StartedRun, type StartTestRunPayload } from './types';

/** Refusals of `TestRun\ErrorCode` the dialog answers itself; every other one is told by a toast. */
export const TestRunErrorCode = Object.freeze({
	activeRunExists: 'ACTIVE_RUN_EXISTS',
	draftChanged: 'DRAFT_CHANGED',
	invalidValues: 'INVALID_VALUES',
	triggerNotSupported: 'TRIGGER_NOT_SUPPORTED',
	startFailed: 'START_FAILED',
	documentCreateFailed: 'DOCUMENT_CREATE_FAILED',
	documentNotFound: 'DOCUMENT_NOT_FOUND',
});

export const testRunApi = {
	status: (params: { templateId: number }): Promise<{ activeRun: ActiveRun | null }> => {
		return post('TestRun.status', params);
	},
	prepare: (params: { templateId: number, blockId: string }): Promise<{ form: RunForm }> => {
		return post('TestRun.prepare', params);
	},
	start: (params: { templateId: number, ...StartTestRunPayload }): Promise<StartedRun> => {
		return post('TestRun.start', params);
	},
	finish: (params: { sessionId: number }): Promise<{ ... }> => {
		return post('TestRun.finish', params);
	},
};
