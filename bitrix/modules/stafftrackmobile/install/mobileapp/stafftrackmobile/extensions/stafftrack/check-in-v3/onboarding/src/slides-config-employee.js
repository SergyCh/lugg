/**
 * @module stafftrack/check-in-v3/onboarding/src/slides-config-employee
 */
jn.define('stafftrack/check-in-v3/onboarding/src/slides-config-employee', (require, exports, module) => {
	const { Loc } = require('loc');
	const { makeLibraryImagePath } = require('asset-manager');

	/** @type {OnboardingSlideConfig[]} */
	const EMPLOYEE_SLIDES_CONFIG = [
		{
			id: 'employee-slide-1',
			title: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_ONBOARDING_EMPLOYEE_SLIDE_1_TITLE'),
			description: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_ONBOARDING_EMPLOYEE_SLIDE_1_DESCRIPTION'),
			image: makeLibraryImagePath('worktime.png', 'onboarding', 'stafftrack', false),
		},
		{
			id: 'employee-slide-2',
			title: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_ONBOARDING_EMPLOYEE_SLIDE_2_TITLE'),
			description: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_ONBOARDING_EMPLOYEE_SLIDE_2_DESCRIPTION'),
			image: makeLibraryImagePath('map.png', 'onboarding', 'stafftrack', false),
		},
		{
			id: 'employee-slide-3',
			title: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_ONBOARDING_EMPLOYEE_SLIDE_3_TITLE'),
			description: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_ONBOARDING_EMPLOYEE_SLIDE_3_DESCRIPTION'),
			image: makeLibraryImagePath('calendar.png', 'onboarding', 'stafftrack', false),
		},
		{
			id: 'employee-slide-4',
			title: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_ONBOARDING_EMPLOYEE_SLIDE_4_TITLE'),
			description: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_ONBOARDING_EMPLOYEE_SLIDE_4_DESCRIPTION'),
			image: makeLibraryImagePath('route.png', 'onboarding', 'stafftrack', false),
		},
		{
			id: 'employee-slide-5',
			title: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_ONBOARDING_EMPLOYEE_SLIDE_5_TITLE'),
			description: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_ONBOARDING_EMPLOYEE_SLIDE_5_DESCRIPTION'),
			image: makeLibraryImagePath('report.png', 'onboarding', 'stafftrack', false),
			requiresWorkReports: true,
		},
	];

	/**
	 * @param {object} [options]
	 * @param {boolean} [options.isWorkReportsEnabled=false]
	 * @returns {OnboardingSlideConfig[]}
	 */
	function getEmployeeSlidesConfig({ isWorkReportsEnabled = false } = {})
	{
		return EMPLOYEE_SLIDES_CONFIG.filter((slide) => !slide.requiresWorkReports || isWorkReportsEnabled);
	}

	module.exports = {
		EMPLOYEE_SLIDES_CONFIG,
		getEmployeeSlidesConfig,
	};
});
