/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/api
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/api', (require, exports, module) => {
	const { RunActionExecutor } = require('rest/run-action-executor');

	function getMapData(timestamp = 0, entities)
	{
		const params = { timestamp };
		if (Array.isArray(entities))
		{
			params.entities = entities;
		}

		return new Promise((resolve) => {
			void new RunActionExecutor('stafftrackmobile.v2.CheckIn.getMapData', params)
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
						isGeoEncryptionAvailable: response.data.isGeoEncryptionAvailable !== false,
						checkInRolloutEnabled: response.data.checkInRolloutEnabled || {},
						subscribedUserIds: response.data.subscribedUserIds || [],
						isCheckInV3StaffSelectorEnabled: response.data.isCheckInV3StaffSelectorEnabled === true,
						isPresenceListEnabled: response.data.isPresenceListEnabled === true,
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
				// this bundle draws the day from `track` and `markers` alone; the flat list the answer
				// carries for the v2 client is the same day a second time and nobody here reads it
				{ userId, timestamp, withFlatList: false },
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
