/**
 * @module stafftrack/analytics/src/enum/image-bool
 */
jn.define('stafftrack/analytics/src/enum/image-bool', (require, exports, module) => {
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * @class ImageBoolEnum
	 */
	class ImageBoolEnum extends BaseEnum
	{
		static IMAGE_Y = new ImageBoolEnum('IMAGE_Y', 'image_Y');
		static IMAGE_N = new ImageBoolEnum('IMAGE_N', 'image_N');
	}

	module.exports = { ImageBoolEnum };
});
