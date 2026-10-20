/**
 * @module stafftrack/in-app-url/routes
 */
jn.define('stafftrack/in-app-url/routes', (require, exports, module) => {
	/**
	 * @param {InAppUrl} inAppUrl
	 */
	module.exports = (inAppUrl) => {
		inAppUrl
			.addRoute('/check-in/statistics/:userId/:hash/\\?month=:month\\.:year')
			.handler(async ({ userId, hash, month, year }, { context }) => {
				const monthCode = `${month}.${year}`;
				const { canOpenInDefault, deeplink, presentation } = context ?? {};

				const { Entry } = await requireLazy('stafftrack:entry');

				void Entry.openUserStatistics({
					userId,
					hash,
					monthCode,
					canOpenInDefault: canOpenInDefault ?? Boolean(deeplink),
					presentation,
				});
			})
			.name('stafftrack:user-statistics');
	};
});
