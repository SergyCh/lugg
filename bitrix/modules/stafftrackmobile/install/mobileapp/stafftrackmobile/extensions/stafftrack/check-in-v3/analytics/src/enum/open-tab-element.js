/**
 * @module stafftrack/check-in-v3/analytics/src/enum/open-tab-element
 */
jn.define('stafftrack/check-in-v3/analytics/src/enum/open-tab-element', (require, exports, module) => {
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * @class OpenTabElementEnum
	 */
	class OpenTabElementEnum extends BaseEnum
	{
		static WORKDAYS_TAB = new OpenTabElementEnum('WORKDAYS_TAB', 'workdays_tab');
		static REPORTS_TAB = new OpenTabElementEnum('REPORTS_TAB', 'reports_tab');
		static DEPARTMENT_CHECKINS = new OpenTabElementEnum('DEPARTMENT_CHECKINS', 'department_checkins');
		static OTHER_EMPLOYEES_CHECKINS = new OpenTabElementEnum('OTHER_EMPLOYEES_CHECKINS', 'other_employees_checkins');
	}

	module.exports = { OpenTabElementEnum };
});
