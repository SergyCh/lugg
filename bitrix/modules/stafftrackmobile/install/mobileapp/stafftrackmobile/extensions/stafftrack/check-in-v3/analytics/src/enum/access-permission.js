/**
 * @module stafftrack/check-in-v3/analytics/src/enum/access-permission
 */
jn.define('stafftrack/check-in-v3/analytics/src/enum/access-permission', (require, exports, module) => {
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * State of the system permission taken before the position was asked for: it tells apart an
	 * employee who only lacked the marker from one the phone had to ask.
	 *
	 * @class AccessPermissionEnum
	 */
	class AccessPermissionEnum extends BaseEnum
	{
		static PERM_Y = new AccessPermissionEnum('PERM_Y', 'perm_y');
		static PERM_N = new AccessPermissionEnum('PERM_N', 'perm_n');
	}

	module.exports = { AccessPermissionEnum };
});
