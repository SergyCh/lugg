/**
 * @module stafftrack/analytics/src/enum/checkin-sent
 */
jn.define('stafftrack/analytics/src/enum/checkin-sent', (require, exports, module) => {
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * @class CheckinSentEnum
	 */
	class CheckinSentEnum extends BaseEnum
	{
		static DONE = new CheckinSentEnum('DONE', 'done');
		static CANCELLED = new CheckinSentEnum('CANCELLED', 'cancelled');
	}

	module.exports = { CheckinSentEnum };
});
