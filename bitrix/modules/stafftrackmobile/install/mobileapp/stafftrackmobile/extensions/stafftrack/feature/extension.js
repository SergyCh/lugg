/**
 * @module stafftrack/feature
 */
jn.define('stafftrack/feature', (require, exports, module) => {
	const { feature } = require('native/feature');
	const { RunActionExecutor } = require('rest/run-action-executor');

	class Feature
	{
		static isCheckinMapSupported()
		{
			return Boolean(feature?.isFeatureEnabled('jnwebview_bridge_v1'))
					&& Boolean(feature?.isFeatureEnabled('tabswidget_disable_scroll'));
		}

		/**
		 * Rollout of the new check-in generation for the current employee.
		 * Never rejects: a failed request or an unsuccessful response resolves to false.
		 *
		 * @return {Promise<boolean>}
		 */
		static isCheckInRolloutEnabled()
		{
			return new Promise((resolve) => {
				void new RunActionExecutor('stafftrackmobile.v2.Feature.isNewCheckInFeatureEnabled')
					.setHandler((response) => {
						resolve(response?.status === 'success' && response.data?.isCheckInRolloutEnabled === true);
					})
					.call()
					// A request that never reached the server rejects instead of answering, and the
					// handler is not called at all: without this the promise would stay pending and the
					// caller waiting on the rollout would never get its fallback.
					.catch(() => resolve(false))
				;
			});
		}
	}

	module.exports = { Feature };
});
