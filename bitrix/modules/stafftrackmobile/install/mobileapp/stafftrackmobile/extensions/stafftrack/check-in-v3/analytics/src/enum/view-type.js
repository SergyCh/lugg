/**
 * @module stafftrack/check-in-v3/analytics/src/enum/view-type
 */
jn.define('stafftrack/check-in-v3/analytics/src/enum/view-type', (require, exports, module) => {
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * @class ViewTypeEnum
	 */
	class ViewTypeEnum extends BaseEnum
	{
		static SELF = new ViewTypeEnum('SELF', 'viewType_self');
		static EMPLOYEE = new ViewTypeEnum('EMPLOYEE', 'viewType_employee');
	}

	module.exports = { ViewTypeEnum };
});
