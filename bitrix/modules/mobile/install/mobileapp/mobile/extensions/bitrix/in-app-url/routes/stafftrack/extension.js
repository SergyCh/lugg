/**
 * @module in-app-url/routes/stafftrack
 */
jn.define('in-app-url/routes/stafftrack', (require, exports, module) => {
	const { isModuleInstalled } = require('module');
	const { requireLazy } = require('require-lazy');

	let checkInOpeningPromise = null;

	module.exports = function(inAppUrl) {
		inAppUrl.register('/check-in', () => {
			if (!isModuleInstalled('stafftrack'))
			{
				return null;
			}

			if (checkInOpeningPromise)
			{
				return checkInOpeningPromise;
			}

			checkInOpeningPromise = requireLazy('stafftrack:entry')
				.then(({ Entry }) => Entry.openCheckIn({}))
				.finally(() => {
					checkInOpeningPromise = null;
				});

			return checkInOpeningPromise;
		}).name('stafftrack:check-in');
	};
});
