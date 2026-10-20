/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/api
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/api', (require, exports, module) => {
	const { RunActionExecutor } = require('rest/run-action-executor');

	function getMapData(timestamp = 0)
	{
		return new Promise((resolve) => {
			void new RunActionExecutor('stafftrackmobile.v2.CheckIn.getMapData', { timestamp })
				.setHandler((response) => {
					if (response?.status !== 'success' || !response.data)
					{
						resolve(null);

						return;
					}

					resolve({
						checkIns: response.data.checkIns || [],
						stats: response.data.stats || {},
						manualStats: response.data.manualStats || {},
						users: response.data.users || [],
						hasSubordinates: response.data.hasSubordinates || false,
						isWesternPortal: response.data.isWesternPortal || false,
						checkInRolloutEnabled: response.data.checkInRolloutEnabled || {},
					});
				})
				.call()
				// a network failure rejects the call without ever reaching the handler
				.catch(() => resolve(null))
			;
		});
	}

	function getEmployeeRoute(userId, timestamp)
	{
		return new Promise((resolve) => {
			void new RunActionExecutor(
				'stafftrackmobile.v2.CheckIn.getEmployeeRoute',
				{ userId, timestamp },
			)
				.setHandler((response) => {
					if (response?.status !== 'success' || !response.data)
					{
						resolve(null);

						return;
					}

					resolve({
						track: response.data.track || [],
						markers: response.data.markers || [],
						isDayClosed: response.data.isDayClosed === true,
						stats: response.data.stats || {},
						manualStats: response.data.manualStats || {},
						checkInRolloutEnabled: response.data.checkInRolloutEnabled === true,
					});
				})
				.call()
				// a network failure rejects the call without ever reaching the handler
				.catch(() => resolve(null))
			;
		});
	}

	module.exports = { getMapData, getEmployeeRoute };
});
