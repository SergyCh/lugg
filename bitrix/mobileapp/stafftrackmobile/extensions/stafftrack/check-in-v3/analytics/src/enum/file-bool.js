/**
 * @module stafftrack/check-in-v3/analytics/src/enum/file-bool
 */
jn.define('stafftrack/check-in-v3/analytics/src/enum/file-bool', (require, exports, module) => {
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * @class FileBoolEnum
	 */
	class FileBoolEnum extends BaseEnum
	{
		static FILE_Y = new FileBoolEnum('FILE_Y', 'file_Y');
		static FILE_N = new FileBoolEnum('FILE_N', 'file_N');
	}

	module.exports = { FileBoolEnum };
});
