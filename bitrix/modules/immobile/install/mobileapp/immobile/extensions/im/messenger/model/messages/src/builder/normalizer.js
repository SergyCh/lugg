/**
 * @module im/messenger/model/messages/builder/normalizer
 */

jn.define('im/messenger/model/messages/builder/normalizer', (require, exports, module) => {
	const { Type } = require('type');

	/**
	 * @param {object} builder
	 * @return {BuilderModelState|null}
	 */
	function normalize(builder)
	{
		if (!Type.isPlainObject(builder) || !builder.blocks)
		{
			return null;
		}

		const blocks = normalizeBlocks(builder.blocks);
		if (blocks.length === 0)
		{
			return null;
		}

		const result = { blocks };

		if (Type.isStringFilled(builder.background))
		{
			result.background = builder.background;
		}

		return result;
	}

	/**
	 * @param {object} block
	 * @return {boolean}
	 */
	function isBlockValid(block)
	{
		return Type.isPlainObject(block) && !Type.isNil(block.id);
	}

	/**
	 * @param {Array} blocks
	 * @return {Array<BaseBuilderBlockType>}
	 */
	function normalizeBlocks(blocks)
	{
		if (!Type.isArrayFilled(blocks))
		{
			return [];
		}

		return blocks.filter((block) => isBlockValid(block));
	}

	module.exports = { normalize, isBlockValid };
});
