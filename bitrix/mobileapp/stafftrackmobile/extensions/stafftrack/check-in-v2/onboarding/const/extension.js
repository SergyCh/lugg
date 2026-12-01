/**
 * @module stafftrack/check-in-v2/onboarding/const
 */
jn.define('stafftrack/check-in-v2/onboarding/const', (require, exports, module) => {
	const ONBOARDING_COMPONENT_NAME = 'stafftrack:stafftrack.check-in-v2-onboarding';
	// shared with the check-in-v3 onboarding: the value must stay identical in both families
	const ONBOARDING_TOURIST_EVENT = 'stafftrack_check_in_v2_onboarding_shown';

	module.exports = {
		ONBOARDING_COMPONENT_NAME,
		ONBOARDING_TOURIST_EVENT,
	};
});
