/**
 * @module stafftrack/check-in-v3/onboarding/ui-manager
 */
jn.define('stafftrack/check-in-v3/onboarding/ui-manager', (require, exports, module) => {
	const { Tourist } = require('tourist');
	const { BackgroundUIManager } = require('background/ui-manager');
	const {
		ONBOARDING_COMPONENT_NAME,
		ONBOARDING_TOURIST_EVENT,
		EMPLOYEE_ONBOARDING_TOURIST_EVENT,
		ONBOARDING_TYPE,
		OnboardingRunResult,
	} = require('stafftrack/check-in-v3/onboarding/const');
	const { shouldShowOnboarding, loadOnboardingConfig } = require('stafftrack/check-in-v3/onboarding/api');
	const { preloadOnboardingAssets } = require('stafftrack/check-in-v3/onboarding/utils');
	const { openOnboardingComponent } = require('stafftrack/check-in-v3/onboarding/component-opener');

	const ONBOARDING_PRIORITY = 10005;

	class OnboardingUIManager
	{
		/**
		 * @public
		 * @param {object} [params]
		 */
		static openComponent(params = {})
		{
			openOnboardingComponent(params);
		}

		/**
		 * @public
		 * @param {object} [params]
		 */
		static openComponentInBackground(params = {})
		{
			BackgroundUIManager.openComponent(
				ONBOARDING_COMPONENT_NAME,
				() => OnboardingUIManager.openComponent(params),
				ONBOARDING_PRIORITY,
				undefined,
				{ enqueueIfBusy: true },
			);
		}

		/**
		 * @public
		 * @return {boolean}
		 */
		static canOpenComponentInBackground()
		{
			return BackgroundUIManager.canOpenComponentInBackground();
		}

		/**
		 * @public
		 * @return {Promise<OnboardingRunResultValue>}
		 */
		static async openInBackgroundIfNeeded()
		{
			await Tourist.ready();

			const isOnboardingRemembered = !Tourist.firstTime(ONBOARDING_TOURIST_EVENT);
			const isEmployeeOnboardingRemembered = !Tourist.firstTime(EMPLOYEE_ONBOARDING_TOURIST_EVENT);
			const canUseShouldShowCache = isOnboardingRemembered && !isEmployeeOnboardingRemembered;

			let shouldShow = false;
			try
			{
				shouldShow = await shouldShowOnboarding(canUseShouldShowCache);
			}
			catch (error)
			{
				console.error('OnboardingUIManager.openIfNeeded:', error);

				return OnboardingRunResult.UNKNOWN;
			}

			// a server "no" is not remembered: the marker is written by the tour component on an actual show
			if (!shouldShow)
			{
				return OnboardingRunResult.NOT_NEEDED;
			}

			let config = null;
			try
			{
				config = await loadOnboardingConfig();
			}
			catch (error)
			{
				console.error('OnboardingUIManager.openIfNeeded: loadOnboardingConfig failed', error);

				return OnboardingRunResult.UNKNOWN;
			}

			const isEmployee = config.type === ONBOARDING_TYPE.EMPLOYEE;

			if (isEmployee && isEmployeeOnboardingRemembered)
			{
				await Tourist.forget(EMPLOYEE_ONBOARDING_TOURIST_EVENT);
			}

			if (!isEmployee && isOnboardingRemembered)
			{
				return OnboardingRunResult.NOT_NEEDED;
			}

			void preloadOnboardingAssets();
			OnboardingUIManager.openComponentInBackground({
				type: config.type,
				isPlanningServiceEnabled: config.isPlanningServiceEnabled,
				isWorkReportsEnabled: config.isWorkReportsEnabled,
				canEnableFeatures: config.canEnableFeatures,
			});

			return OnboardingRunResult.QUEUED;
		}
	}

	module.exports = {
		OnboardingUIManager,
	};
});
