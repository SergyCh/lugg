/**
 * @module stafftrack/check-in-v3/analytics/src/enum/access-alert-type
 */
jn.define('stafftrack/check-in-v3/analytics/src/enum/access-alert-type', (require, exports, module) => {
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * @class AccessAlertTypeEnum
	 */
	class AccessAlertTypeEnum extends BaseEnum
	{
		static NEED_ACCESS = new AccessAlertTypeEnum('NEED_ACCESS', 'need_access');
		static GRANTED = new AccessAlertTypeEnum('GRANTED', 'granted');
		// the hint by the button of three dots stands on the same field and names the moment it is
		// shown at: right after the drawer of the geo request was declined
		static AFTER_DECLINE = new AccessAlertTypeEnum('AFTER_DECLINE', 'after_decline');
	}

	module.exports = { AccessAlertTypeEnum };
});
