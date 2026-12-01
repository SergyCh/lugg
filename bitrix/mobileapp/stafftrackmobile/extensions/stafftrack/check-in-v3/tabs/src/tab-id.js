/**
 * @module stafftrack/check-in-v3/tabs/src/tab-id
 */
jn.define('stafftrack/check-in-v3/tabs/src/tab-id', (require, exports, module) => {
	const TabId = Object.freeze({
		SHIFTS: 'shifts',
		OFFICES: 'offices',
		WORK_REPORTS: 'work-reports',
		WORK_DAYS: 'work-days',
	});

	module.exports = { TabId };
});
