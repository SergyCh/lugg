/**
 * @module stafftrack/check-in-v3/onboarding/const
 */
jn.define('stafftrack/check-in-v3/onboarding/const', (require, exports, module) => {
	const ONBOARDING_COMPONENT_NAME = 'stafftrack:stafftrack.check-in-v3-onboarding';
	// shared with the check-in-v2 onboarding: the value must stay identical in both families
	const ONBOARDING_TOURIST_EVENT = 'stafftrack_check_in_v2_onboarding_shown';
	const EMPLOYEE_ONBOARDING_TOURIST_EVENT = 'stafftrack_check_in_v2_onboarding_employee_shown';

	/** @type {{ ONBOARDING: 'onboarding', AHA: 'aha' }} */
	const EmployeeOnboardingStage = Object.freeze({
		ONBOARDING: 'onboarding',
		AHA: 'aha',
	});

	/** @type {{ MANAGER: 'manager', EMPLOYEE: 'employee' }} */
	const ONBOARDING_TYPE = Object.freeze({
		MANAGER: 'manager',
		EMPLOYEE: 'employee',
	});

	module.exports = {
		ONBOARDING_COMPONENT_NAME,
		ONBOARDING_TOURIST_EVENT,
		EMPLOYEE_ONBOARDING_TOURIST_EVENT,
		EmployeeOnboardingStage,
		ONBOARDING_TYPE,
	};
});
