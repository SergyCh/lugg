/**
 * @module stafftrack/check-in-v3/aha-moments/src/steps-config
 */
jn.define('stafftrack/check-in-v3/aha-moments/src/steps-config', (require, exports, module) => {
	const { Loc } = require('loc');
	const { AhaStepId, AhaTabSpotlightId } = require('stafftrack/check-in-v3/aha-moments/const');

	/**
	 * @type {AhaStepConfig[]}
	 */
	const AHA_STEPS = [
		{
			id: AhaStepId.MAP,
			testId: 'stafftrack-check-in-v3-aha-map',
			getTargetRef: () => AhaTabSpotlightId.MAP,
			get title() { return Loc.getMessage('M_STAFFTRACK_AHA_MAP_TITLE'); },
			get description() { return Loc.getMessage('M_STAFFTRACK_AHA_MAP_DESCRIPTION'); },
		},
		{
			id: AhaStepId.ADD_CHECK_IN,
			testId: 'stafftrack-check-in-v3-aha-add-check-in',
			requiresGeo: true,
			getTargetRef: (content) => content.addCheckInButtonRef,
			get title() { return Loc.getMessage('M_STAFFTRACK_AHA_ADD_CHECK_IN_TITLE'); },
			get description() { return Loc.getMessage('M_STAFFTRACK_AHA_ADD_CHECK_IN_DESCRIPTION'); },
		},
		{
			id: AhaStepId.WORK_DAYS,
			testId: 'stafftrack-check-in-v3-aha-work-days',
			getTargetRef: () => AhaTabSpotlightId.WORK_DAYS,
			get title() { return Loc.getMessage('M_STAFFTRACK_AHA_WORK_DAYS_TITLE'); },
			get description() { return Loc.getMessage('M_STAFFTRACK_AHA_WORK_DAYS_DESCRIPTION'); },
		},
		{
			id: AhaStepId.ROUTE,
			testId: 'stafftrack-check-in-v3-aha-route',
			getTargetRef: (content) => content.checkInsButtonRef ?? null,
			get title() { return Loc.getMessage('M_STAFFTRACK_AHA_ROUTE_TITLE'); },
			get description() { return Loc.getMessage('M_STAFFTRACK_AHA_ROUTE_DESCRIPTION'); },
		},
		{
			id: AhaStepId.WORK_REPORTS,
			testId: 'stafftrack-check-in-v3-aha-work-reports',
			getTargetRef: () => AhaTabSpotlightId.WORK_REPORTS,
			get title() { return Loc.getMessage('M_STAFFTRACK_AHA_WORK_REPORTS_TITLE'); },
			get description() { return Loc.getMessage('M_STAFFTRACK_AHA_WORK_REPORTS_DESCRIPTION'); },
		},
	];

	module.exports = {
		AHA_STEPS,
	};
});
