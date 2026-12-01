/**
 * @module stafftrack/check-in-v3/onboarding/const
 */
jn.define('stafftrack/check-in-v3/onboarding/const', (require, exports, module) => {
	const ONBOARDING_COMPONENT_NAME = 'stafftrack:stafftrack.check-in-v3-onboarding';
	// shared with the check-in-v2 onboarding: the value must stay identical in both families
	const ONBOARDING_TOURIST_EVENT = 'stafftrack_check_in_v2_onboarding_shown';
	const EMPLOYEE_ONBOARDING_TOURIST_EVENT = 'stafftrack_check_in_v2_onboarding_employee_shown';

	/**
	 * The stages the server keeps the onboarding of one person by. `PRESENCE_AHA` is not a step of the
	 * tour of an employee: it is the popup about the presence list, whose audience is a manager, and it
	 * shares the action only because the action is the one place such a fact is written.
	 * @type {{ ONBOARDING: 'onboarding', AHA: 'aha', GEO_AHA: 'geo_aha', PRESENCE_AHA: 'presence_aha' }}
	 */
	const EmployeeOnboardingStage = Object.freeze({
		ONBOARDING: 'onboarding',
		AHA: 'aha',
		GEO_AHA: 'geo_aha',
		PRESENCE_AHA: 'presence_aha',
	});

	/** @type {{ SHOWN: 1, PENDING: 0 }} */
	const GeoAhaStep = Object.freeze({
		SHOWN: 1,
		PENDING: 0,
	});

	/** @type {{ SHOWN: 'shown', PENDING: 'pending' }} */
	const GeoAhaState = Object.freeze({
		SHOWN: 'shown',
		PENDING: 'pending',
	});

	/** @type {{ MANAGER: 'manager', EMPLOYEE: 'employee' }} */
	const ONBOARDING_TYPE = Object.freeze({
		MANAGER: 'manager',
		EMPLOYEE: 'employee',
	});

	/**
	 * How the decision about the tour ended in this start of the app: the tour is handed to the queue
	 * of background windows, the tour is not shown and nothing has to wait for it, or no decision came.
	 * @type {{ QUEUED: 'queued', NOT_NEEDED: 'not_needed', UNKNOWN: 'unknown' }}
	 */
	const OnboardingRunResult = Object.freeze({
		QUEUED: 'queued',
		NOT_NEEDED: 'not_needed',
		UNKNOWN: 'unknown',
	});

	// Where that decision is published for the rest of the start of the application. The background takes
	// it and the screens read it: the announcement reaches whoever is already up, and the record in the
	// shared storage answers whoever came up after it. Both are needed - a screen opened later hears no
	// announcement, and a screen already open would otherwise hold the value of a start before this one.
	const ONBOARDING_RUN_RESULT_STORAGE_ID = 'stafftrack.check-in-v3-onboarding';
	const ONBOARDING_RUN_RESULT_KEY = 'runResult';
	const ONBOARDING_RUN_RESULT_EVENT = 'stafftrack.check-in-v3:onboardingRunResult';

	module.exports = {
		ONBOARDING_COMPONENT_NAME,
		ONBOARDING_TOURIST_EVENT,
		EMPLOYEE_ONBOARDING_TOURIST_EVENT,
		ONBOARDING_RUN_RESULT_STORAGE_ID,
		ONBOARDING_RUN_RESULT_KEY,
		ONBOARDING_RUN_RESULT_EVENT,
		EmployeeOnboardingStage,
		GeoAhaStep,
		GeoAhaState,
		ONBOARDING_TYPE,
		OnboardingRunResult,
	};
});
