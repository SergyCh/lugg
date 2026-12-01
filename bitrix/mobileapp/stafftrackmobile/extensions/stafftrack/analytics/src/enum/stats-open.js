/**
 * @module stafftrack/analytics/src/enum/stats-open
 */
jn.define('stafftrack/analytics/src/enum/stats-open', (require, exports, module) => {
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * @class StatsOpenEnum
	 */
	class StatsOpenEnum extends BaseEnum
	{
		static PERSONAL = new StatsOpenEnum('PERSONAL', 'personal');
		static DEPARTMENT = new StatsOpenEnum('DEPARTMENT', 'department');
		static COLLEAGUE = new StatsOpenEnum('COLLEAGUE', 'colleague');
	}

	module.exports = { StatsOpenEnum };
});
