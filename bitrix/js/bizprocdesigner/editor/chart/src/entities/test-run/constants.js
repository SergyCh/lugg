export const TEST_RUN_NODE_STATES = Object.freeze({
	RUNNING: 'running',
	PASSED: 'passed',
	ERROR: 'error',
});

export type TestRunNodeState = 'running' | 'passed' | 'error';

export const MIN_RUNNING_DISPLAY_MS = 1000;
