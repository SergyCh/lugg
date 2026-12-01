/**
 * @module stafftrack/analytics/src/enum/setup-photo
 */
jn.define('stafftrack/analytics/src/enum/setup-photo', (require, exports, module) => {
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * @class SetupPhotoEnum
	 */
	class SetupPhotoEnum extends BaseEnum
	{
		static NEW = new SetupPhotoEnum('NEW', 'new');
		static FROM_GALLERY = new SetupPhotoEnum('FROM_GALLERY', 'from_gallery');
	}

	module.exports = { SetupPhotoEnum };
});
