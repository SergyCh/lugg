/**
 * @module stafftrack/layout/check-in-v3/office-form/src/mover-item-factory
 */
jn.define('stafftrack/layout/check-in-v3/office-form/src/mover-item-factory', (require, exports, module) => {
	const { ListItemsFactory } = require('layout/ui/simple-list/items');
	const { MoverItem, MOVER_ITEM_TYPE } = require('stafftrack/layout/check-in-v3/office-form/src/mover-item');

	class MoverItemFactory extends ListItemsFactory
	{
		static create(type, props)
		{
			if (type === MOVER_ITEM_TYPE)
			{
				return new MoverItem(props);
			}

			return super.create(type, props);
		}
	}

	module.exports = { MoverItemFactory, MOVER_ITEM_TYPE };
});
