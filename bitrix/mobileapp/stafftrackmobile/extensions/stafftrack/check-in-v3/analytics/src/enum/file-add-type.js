/**
 * @module stafftrack/check-in-v3/analytics/src/enum/file-add-type
 */
jn.define('stafftrack/check-in-v3/analytics/src/enum/file-add-type', (require, exports, module) => {
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * @class FileAddTypeEnum
	 */
	class FileAddTypeEnum extends BaseEnum
	{
		static MY_FILES = new FileAddTypeEnum('MY_FILES', 'my_files');
		static GALLERY = new FileAddTypeEnum('GALLERY', 'gallery');
		static BITRIX24_DISK = new FileAddTypeEnum('BITRIX24_DISK', 'bitrix24_disk');
	}

	module.exports = { FileAddTypeEnum };
});
