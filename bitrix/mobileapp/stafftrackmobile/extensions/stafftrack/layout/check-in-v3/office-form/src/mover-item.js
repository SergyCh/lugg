/**
 * @module stafftrack/layout/check-in-v3/office-form/src/mover-item
 */
jn.define('stafftrack/layout/check-in-v3/office-form/src/mover-item', (require, exports, module) => {
	const { Color, Component, Indent } = require('tokens');
	const { Avatar, AvatarEntityType } = require('ui-system/blocks/avatar');
	const { Checkbox } = require('ui-system/form/checkbox');
	const { Text2, Text5 } = require('ui-system/typography/text');
	const { Ellipsize } = require('utils/enums/style');

	const MOVER_ITEM_TYPE = 'stafftrack-office-mover';
	const TEST_ID_PREFIX = 'office-form-movers-sheet-item';
	const AVATAR_SIZE = 40;

	/**
	 * A row of the movers sheet; the mark is drawn from the row data only, so a tap is handed to the
	 * form and the row changes once the sheet updates its data. It is a plain component, as the rows
	 * of `SimpleList` are: the list draws its rows again whenever it is drawn, and a row that skips
	 * that drawing is left with no height in the native list.
	 *
	 * @extends {LayoutComponent<MoverItemProps>}
	 */
	class MoverItem extends LayoutComponent
	{
		render()
		{
			/** @type {MoverRow} */
			const mover = this.props.item;
			const testId = `${TEST_ID_PREFIX}-${mover.id}`;

			return View(
				{
					testId,
					ref: this.props.forwardRef,
					onClick: () => this.props.params?.onToggle?.(mover.id),
					style: {
						flexDirection: 'row',
						alignItems: 'center',
						paddingLeft: Component.paddingLr.toNumber(),
					},
				},
				Avatar({
					testId: `${testId}-avatar`,
					uri: mover.avatar ?? undefined,
					name: mover.name,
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
							text: mover.name,
							color: Color.base1,
							numberOfLines: 1,
							ellipsize: Ellipsize.END.toString(),
						}),
						Text5({
							testId: `${testId}-office`,
							text: mover.fromOfficeTitle,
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
						checked: !mover.isExcluded,
						useState: false,
					}),
				),
			);
		}
	}

	module.exports = { MoverItem, MOVER_ITEM_TYPE };
});
