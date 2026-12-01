/**
 * @module stafftrack/analytics/src/enum/geo-bool
 */
jn.define('stafftrack/analytics/src/enum/geo-bool', (require, exports, module) => {
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * @class GeoBoolEnum
	 */
	class GeoBoolEnum extends BaseEnum
	{
		static GEO_Y = new GeoBoolEnum('GEO_Y', 'geo_Y');
		static GEO_N = new GeoBoolEnum('GEO_N', 'geo_N');
	}

	module.exports = { GeoBoolEnum };
});
