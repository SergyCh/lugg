/**
 * @module timeman/work-reports/enum/src/mark
 */
jn.define('timeman/work-reports/enum/src/mark', (require, exports, module) => {
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * @template TMarkEnum
	 * @extends {BaseEnum<MarkEnum>}
	 */
	class MarkEnum extends BaseEnum
	{
		static POSITIVE = new MarkEnum('POSITIVE', 'G');

		static NEGATIVE = new MarkEnum('NEGATIVE', 'B');

		static NEUTRAL = new MarkEnum('NEUTRAL', 'N');

		static UNCONFIRMED = new MarkEnum('UNCONFIRMED', 'X');

		/**
		 * @param {unknown} value
		 * @returns {boolean}
		 */
		static isLiked(value)
		{
			return value === this.POSITIVE.getValue();
		}

		/**
		 * @param {boolean} isLiked
		 * @returns {string}
		 */
		static toLikeValue(isLiked)
		{
			return isLiked ? this.POSITIVE.getValue() : this.NEUTRAL.getValue();
		}
	}

	module.exports = { MarkEnum };
});
