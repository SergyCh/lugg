/**
 * @module stafftrack/check-in-v3/onboarding/component-opener
 */
jn.define('stafftrack/check-in-v3/onboarding/component-opener', (require, exports, module) => {
	const { ONBOARDING_COMPONENT_NAME } = require('stafftrack/check-in-v3/onboarding/const');

	/**
	 * @param {object} [params]
	 * @param {OnboardingType} [params.type]
	 * @param {boolean} [params.isPlanningServiceEnabled]
	 * @param {boolean} [params.isWorkReportsEnabled]
	 * @param {boolean} [params.canEnableFeatures]
	 */
	function openOnboardingComponent(params = {})
	{
		PageManager.openComponent('JSStackComponent', {
			componentCode: ONBOARDING_COMPONENT_NAME,
			// eslint-disable-next-line no-undef
			scriptPath: availableComponents[ONBOARDING_COMPONENT_NAME].publicUrl,
			canOpenInDefault: true,
			rootWidget: {
				name: 'layout',
				componentCode: ONBOARDING_COMPONENT_NAME,
				settings: {
					objectName: 'layout',
					modal: true,
					backdrop: {
						disableTopInset: true,
						showOnTop: false,
						mediumPositionHeight: 10,
						forceDismissOnSwipeDown: true,
						horizontalSwipeAllowed: false,
						swipeContentAllowed: true,
						hideNavigationBar: true,
					},
				},
			},
			params,
		});
	}

	module.exports = {
		openOnboardingComponent,
	};
});
