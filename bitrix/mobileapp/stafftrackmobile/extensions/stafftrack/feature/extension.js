/**
 * @module stafftrack/feature
 */
jn.define('stafftrack/feature', (require, exports, module) => {
	const { feature } = require('native/feature');
	const { RolloutVerdict, readCheckInFeatureState, toRolloutVerdict } = require('stafftrack/check-in-rollout');

	class Feature
	{
		static isCheckinMapSupported()
		{
			return Boolean(feature?.isFeatureEnabled('jnwebview_bridge_v1'))
					&& Boolean(feature?.isFeatureEnabled('tabswidget_disable_scroll'));
		}

		/**
		 * Rollout of the new check-in generation for the current employee: the answer of the server, the
		 * one it gave last, or unknown when there is neither. Never rejects.
		 *
		 * @return {Promise<'enabled'|'disabled'|'unknown'>}
		 */
		static async getCheckInRolloutVerdict()
		{
			const { state } = await readCheckInFeatureState();

			return toRolloutVerdict(state);
		}

		/**
		 * Never rejects: an unknown rollout resolves to false.
		 *
		 * @return {Promise<boolean>}
		 */
		static async isCheckInRolloutEnabled()
		{
			return (await Feature.getCheckInRolloutVerdict()) === RolloutVerdict.ENABLED;
		}
	}

	module.exports = { Feature };
});
