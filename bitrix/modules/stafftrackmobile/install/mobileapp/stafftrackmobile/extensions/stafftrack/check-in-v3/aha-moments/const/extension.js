/**
 * @module stafftrack/check-in-v3/aha-moments/const
 */
jn.define('stafftrack/check-in-v3/aha-moments/const', (require, exports, module) => {
	const AHA_STEP_DELAY_MS = 200;

	const AhaStepId = Object.freeze({
		MAP: 'map',
		ADD_CHECK_IN: 'add_check_in',
		WORK_DAYS: 'work_days',
		ROUTE: 'route',
		WORK_REPORTS: 'work_reports',
	});

	const AhaTabSpotlightId = Object.freeze({
		MAP: 'stafftrack-aha-shifts-tab',
		WORK_DAYS: 'stafftrack-aha-work-days-tab',
		WORK_REPORTS: 'stafftrack-aha-work-reports-tab',
	});

	const AhaRunResult = Object.freeze({
		STARTED: 'started',
		STARTED_GEO_PENDING: 'started_geo_pending',
		NOT_APPLICABLE: 'not_applicable',
		ABORTED: 'aborted',
	});

	const AhaRunMode = Object.freeze({
		FULL: 'full',
		NO_GEO: 'no_geo',
	});

	module.exports = {
		AHA_STEP_DELAY_MS,
		AhaStepId,
		AhaTabSpotlightId,
		AhaRunResult,
		AhaRunMode,
	};
});
