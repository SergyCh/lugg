/**
 * @module stafftrack/check-in-v3/onboarding/api
 */
jn.define('stafftrack/check-in-v3/onboarding/api', (require, exports, module) => {
	const { RunActionExecutor } = require('rest/run-action-executor');
	const { ONBOARDING_TYPE } = require('stafftrack/check-in-v3/onboarding/const');

	const SHOULD_SHOW_CACHE_TTL = 7 * 24 * 60 * 60;

	/**
	 * @param {boolean} [useCache=true]
	 * @returns {Promise<boolean>}
	 */
	function shouldShowOnboarding(useCache = true)
	{
		return new Promise((resolve, reject) => {
			const handle = (response) => {
				if (response?.status === 'success' && typeof response.data === 'boolean')
				{
					resolve(response.data);

					return;
				}

				reject(new Error('shouldShowOnboarding: unexpected response'));
			};

			new RunActionExecutor('stafftrackmobile.v2.CheckIn.Onboarding.shouldShow')
				.setCacheId(`stafftrack.checkInOnboarding.shouldShow.2_${currentDomain}_${env.userId}`)
				.setCacheTtl(SHOULD_SHOW_CACHE_TTL)
				.setSkipRequestIfCacheExists()
				.setCacheHandler(handle)
				.setHandler(handle)
				.call(useCache)
				.catch(reject);
		});
	}

	/**
	 * @returns {Promise<{ isAutoCheckInEnabledInSettings: boolean, isCheckInRequiredOnWorkDayStart: boolean } | null>}
	 */
	function enableCheckIn()
	{
		return new Promise((resolve, reject) => {
			new RunActionExecutor('stafftrackmobile.v2.CheckIn.Onboarding.enableFeatures')
				.setHandler((response) => {
					const data = response?.status === 'success' ? response.data : null;
					if (!data)
					{
						resolve(null);

						return;
					}

					resolve({
						isAutoCheckInEnabledInSettings: data.isAutoCheckInEnabledInSettings === true,
						isCheckInRequiredOnWorkDayStart: data.isCheckInRequiredOnWorkDayStart === true,
					});
				})
				.call()
				.catch(reject);
		});
	}

	/**
	 * @returns {Promise<{
	 * type: OnboardingType,
	 * isPlanningServiceEnabled: boolean,
	 * isWorkReportsEnabled: boolean,
	 * canEnableFeatures: boolean,
	 * employeeAhaResumeIndex: number,
	 * isGeoFeaturesAvailableByRegion: boolean,
	 * }>}
	 */
	function loadOnboardingConfig()
	{
		return new Promise((resolve, reject) => {
			new RunActionExecutor('stafftrackmobile.v2.CheckIn.Onboarding.getConfig')
				.setHandler((response) => {
					const data = response?.status === 'success' ? response.data : null;
					if (data && typeof data === 'object')
					{
						resolve({
							type: data.type === ONBOARDING_TYPE.EMPLOYEE ? ONBOARDING_TYPE.EMPLOYEE : ONBOARDING_TYPE.MANAGER,
							isPlanningServiceEnabled: data.isPlanningServiceEnabled === true,
							isWorkReportsEnabled: data.isWorkReportsEnabled === true,
							canEnableFeatures: data.canEnableFeatures === true,
							employeeAhaResumeIndex: Number(data.employeeAhaResumeIndex) || 0,
							isGeoFeaturesAvailableByRegion: data.isGeoFeaturesAvailableByRegion === true,
						});

						return;
					}

					reject(new Error('loadOnboardingConfig: unexpected response'));
				})
				.call()
				.catch(reject);
		});
	}

	/**
	 * @param {'onboarding'|'aha'} stage
	 * @param {number} [step]
	 * @returns {Promise<boolean>}
	 */
	function markEmployeeState(stage, step)
	{
		const params = step === undefined ? { stage } : { stage, step };

		return new Promise((resolve) => {
			void new RunActionExecutor('stafftrackmobile.v2.CheckIn.Onboarding.markEmployeeState', params)
				.setHandler((response) => {
					resolve(response?.status === 'success' && response.data?.success === true);
				})
				.call();
		});
	}

	module.exports = {
		shouldShowOnboarding,
		enableCheckIn,
		loadOnboardingConfig,
		markEmployeeState,
	};
});
