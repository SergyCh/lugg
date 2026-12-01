/**
 * @module stafftrack/check-in-v3/analytics/src/enum/access-fail-reason
 */
jn.define('stafftrack/check-in-v3/analytics/src/enum/access-fail-reason', (require, exports, module) => {
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * @class AccessFailReasonEnum
	 */
	class AccessFailReasonEnum extends BaseEnum
	{
		static FAIL_DENIED = new AccessFailReasonEnum('FAIL_DENIED', 'fail_denied');
		static FAIL_SETTINGS = new AccessFailReasonEnum('FAIL_SETTINGS', 'fail_settings');
		static FAIL_UNAVAILABLE = new AccessFailReasonEnum('FAIL_UNAVAILABLE', 'fail_unavailable');
		// The attempt broke off instead of answering: a native promise rejected somewhere along
		// the way. No answer of the request is ever reported under this reason - the write of the
		// marker has no channel of an error of its own, so an unsuccessful sync with the server
		// is indistinguishable from a successful one for the caller.
		static FAIL_NETWORK = new AccessFailReasonEnum('FAIL_NETWORK', 'fail_network');
	}

	module.exports = { AccessFailReasonEnum };
});
