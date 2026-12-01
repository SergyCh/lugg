/**
 * @module stafftrack/check-in-v3/analytics/src/enum/checkin-sent-type
 */
jn.define('stafftrack/check-in-v3/analytics/src/enum/checkin-sent-type', (require, exports, module) => {
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * @class CheckinSentTypeEnum
	 */
	class CheckinSentTypeEnum extends BaseEnum
	{
		static MANUAL = new CheckinSentTypeEnum('MANUAL', 'manual');
		static AUTO = new CheckinSentTypeEnum('AUTO', 'auto');
	}

	module.exports = { CheckinSentTypeEnum };
});
