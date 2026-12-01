/**
 * @module stafftrack/layout/check-in-v3/office-form/src/staff-member-item
 */
jn.define('stafftrack/layout/check-in-v3/office-form/src/staff-member-item', (require, exports, module) => {
	const { Type } = require('type');
	const { Color, Component, Indent } = require('tokens');
	const { Avatar, AvatarEntityType } = require('ui-system/blocks/avatar');
	const { Checkbox } = require('ui-system/form/checkbox');
	const { Text2, Text5 } = require('ui-system/typography/text');
	const { Ellipsize } = require('utils/enums/style');

	const STAFF_MEMBER_ITEM_TYPE = 'stafftrack-office-staff-member';
	const TEST_ID_PREFIX = 'office-form-staff-sheet-item';
	const AVATAR_SIZE = 40;

	/**
	 * A row of the staff screen: the mark shows who stays, and it is drawn from the row data only, so
	 * a tap is handed to the sheet and the row changes once the sheet updates its data. It is a plain
	 * component, as the rows of `SimpleList` are.
	 *
	 * @extends {LayoutComponent<StaffMemberItemProps>}
	 */
	class StaffMemberItem extends LayoutComponent
	{
		render()
		{
			/** @type {StaffMemberRow} */
			const member = this.props.item;
			const { onToggle, isLocked } = this.props.params ?? {};
			const testId = `${TEST_ID_PREFIX}-${member.id}`;

			return View(
				{
					testId,
					ref: this.props.forwardRef,
					onClick: () => onToggle?.(member.id),
					style: {
						flexDirection: 'row',
						alignItems: 'center',
						paddingLeft: Component.paddingLr.toNumber(),
					},
				},
				Avatar({
					testId: `${testId}-avatar`,
					uri: member.avatar ?? undefined,
					name: member.name,
					entityType: AvatarEntityType.USER,
					size: AVATAR_SIZE,
					withRedux: false,
					style: {
						marginRight: Indent.M.toNumber(),
					},
				}),
				View(
					{
						style: {
							flex: 1,
							flexDirection: 'row',
							alignItems: 'center',
							paddingVertical: Indent.L.toNumber(),
							paddingRight: Component.paddingLr.toNumber(),
							borderBottomWidth: 1,
							borderBottomColor: Color.bgSeparatorSecondary.toHex(),
						},
					},
					View(
						{
							style: {
								flex: 1,
								marginRight: Indent.M.toNumber(),
							},
						},
						Text2({
							testId: `${testId}-name`,
							text: member.name,
							color: Color.base1,
							numberOfLines: 1,
							ellipsize: Ellipsize.END.toString(),
						}),
						Type.isStringFilled(member.workPosition) && Text5({
							testId: `${testId}-position`,
							text: member.workPosition,
							color: Color.base3,
							numberOfLines: 1,
							ellipsize: Ellipsize.END.toString(),
							style: {
								marginTop: Indent.XS2.toNumber(),
							},
						}),
					),
					new Checkbox({
						testId: `${testId}-check`,
						checked: !member.isRemoved,
						disabled: Boolean(isLocked?.()),
						useState: false,
					}),
				),
			);
		}
	}

	module.exports = { StaffMemberItem, STAFF_MEMBER_ITEM_TYPE };
});
