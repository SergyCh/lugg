/**
 * @module stafftrack/in-app-url/routes
 */
jn.define('stafftrack/in-app-url/routes', (require, exports, module) => {
	const { openPortalPage } = require('in-app-url/portal-page');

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

		inAppUrl
			.addRoute('/stafftrack/offices/\\?office_id=:officeId')
			.handler(async ({ officeId }, { url, context }) => {
				// no loader: a tap on it cancels the load, and the cancelled load would end on the portal page
				const { Entry } = await requireLazy('stafftrack:entry', false) ?? {};

				// the same link is the web card of the office for those who have no offices tab
				if (!Entry || !(await Entry.canOpenOfficesTab()))
				{
					openPortalPage(url, context);

					return;
				}

				Entry.openOffice({ officeId: Number(officeId) });
			})
			.name('stafftrack:office');
	};
});
