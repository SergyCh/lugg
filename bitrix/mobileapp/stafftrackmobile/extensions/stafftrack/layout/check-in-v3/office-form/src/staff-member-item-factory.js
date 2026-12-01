/**
 * @module stafftrack/layout/check-in-v3/office-form/src/staff-member-item-factory
 */
jn.define('stafftrack/layout/check-in-v3/office-form/src/staff-member-item-factory', (require, exports, module) => {
	const { ListItemsFactory } = require('layout/ui/simple-list/items');
	const {
		StaffMemberItem,
		STAFF_MEMBER_ITEM_TYPE,
	} = require('stafftrack/layout/check-in-v3/office-form/src/staff-member-item');

	class StaffMemberItemFactory extends ListItemsFactory
	{
		static create(type, props)
		{
			if (type === STAFF_MEMBER_ITEM_TYPE)
			{
				return new StaffMemberItem(props);
			}

			return super.create(type, props);
		}
	}

	module.exports = { StaffMemberItemFactory, STAFF_MEMBER_ITEM_TYPE };
});
