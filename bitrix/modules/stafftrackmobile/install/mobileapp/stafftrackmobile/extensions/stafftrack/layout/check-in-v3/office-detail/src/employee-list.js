/**
 * @module stafftrack/layout/check-in-v3/office-detail/src/employee-list
 */
jn.define('stafftrack/layout/check-in-v3/office-detail/src/employee-list', (require, exports, module) => {
	const { PureComponent } = require('layout/pure-component');
	const { Avatar, AvatarEntityType } = require('ui-system/blocks/avatar');
	const { ChipStatus, ChipStatusMode } = require('ui-system/blocks/chips/chip-status');
	const { IconView, Icon } = require('ui-system/blocks/icon');
	const { makeLibraryImagePath } = require('asset-manager');
	const { Text2, Text3, Text5 } = require('ui-system/typography/text');
	const { Circle, Line } = require('utils/skeleton');
	const { H3 } = require('ui-system/typography/heading');
	const { Color, Component, Indent } = require('tokens');
	const { Ellipsize } = require('utils/enums/style');
	const { Loc } = require('loc');
	const { createTestIdGenerator } = require('utils/test');
	const { getPresenceChip } = require('stafftrack/layout/check-in-v3/office-detail/src/presence-chip');

	const AVATAR_SIZE = 40;
	const OFFICE_ICON_SIZE = 24;
	const EMPTY_ILLUSTRATION_SIZE = 96;
	const HEADER_ITEM_TYPE = 'header';
	const LOAD_MORE_SHIMMER_ROWS = 3;
	const SHIMMER_NAME_WIDTH = 160;
	const SHIMMER_NAME_HEIGHT = 14;

	const RowLeading = {
		AVATAR: 'avatar',
		OFFICE_ICON: 'office-icon',
	};

	/**
	 * @param {{ type: 'office', office: object } | { type: 'employee', employee: object, secondaryText?: string }} item
	 * @param {{ showPresence?: boolean, onItemClick?: function }} props
	 * @return {{ leading: string, title: string, secondaryText: string, showPresence: boolean, isClickable: boolean }}
	 */
	function getRowModel(item, { showPresence = true, onItemClick } = {})
	{
		const isClickable = typeof onItemClick === 'function';

		if (item.type === 'office')
		{
			return {
				leading: RowLeading.OFFICE_ICON,
				title: item.office.title ?? '',
				secondaryText: item.office.address?.value ?? '',
				showPresence: false,
				isClickable,
			};
		}

		return {
			leading: RowLeading.AVATAR,
			title: item.employee.name ?? '',
			secondaryText: item.secondaryText ?? item.employee.workPosition ?? '',
			showPresence: showPresence !== false,
			isClickable,
		};
	}

	const getItemKey = (item) => (item.type === 'office' ? `office-${item.office.id}` : `employee-${item.employee.id}`);

	const renderShimmerRow = () => View(
		{
			style: {
				flexDirection: 'row',
				alignItems: 'center',
				paddingHorizontal: Component.paddingLr.toNumber(),
				paddingVertical: Indent.XL2.toNumber(),
			},
		},
		View(
			{
				style: {
					marginRight: Indent.M.toNumber(),
				},
			},
			Circle(AVATAR_SIZE),
		),
		Line(SHIMMER_NAME_WIDTH, SHIMMER_NAME_HEIGHT),
	);

	/**
	 * The rows of employees or offices. `renderHeader({ testId })` draws what scrolls above the rows as the first row
	 * of the list; the `testId` it gets names the part of it that heads the rows. The list draws that row anew once
	 * `headerKey` changes.
	 */
	class EmployeeList extends PureComponent
	{
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				prefix: 'employees',
				context: this,
			});
		}

		get #items()
		{
			const { items, employees } = this.props;

			return items ?? employees.map((employee) => ({ type: 'employee', employee }));
		}

		render()
		{
			const items = this.#items;

			if (items.length === 0)
			{
				return this.#renderEmptyState();
			}

			const { onLoadMore } = this.props;

			return ListView({
				testId: this.getTestId('list'),
				style: {
					flex: 1,
				},
				data: [
					{
						items: [
							...this.#getHeaderItems(),
							...items.map((item) => ({
								key: getItemKey(item),
								type: item.type,
								data: item,
							})),
						],
					},
				],
				renderItem: this.#renderItem,
				onLoadMore: typeof onLoadMore === 'function' ? onLoadMore : null,
				renderLoadMore: this.#renderLoadMore,
			});
		}

		#getHeaderItems()
		{
			if (typeof this.props.renderHeader !== 'function')
			{
				return [];
			}

			return [{
				key: HEADER_ITEM_TYPE,
				type: HEADER_ITEM_TYPE,
				data: { headerKey: this.props.headerKey },
			}];
		}

		#renderLoadMore = () => View(
			{
				testId: this.getTestId('load-more'),
			},
			...Array.from({ length: LOAD_MORE_SHIMMER_ROWS }, () => renderShimmerRow()),
		);

		#renderEmptyState()
		{
			return View(
				{
					testId: this.getTestId('empty'),
					style: {
						flexGrow: 1,
						justifyContent: 'center',
						alignItems: 'center',
						paddingHorizontal: Component.paddingLrMore.toNumber(),
						paddingVertical: Indent.XL3.toNumber(),
					},
				},
				Image({
					style: {
						width: EMPTY_ILLUSTRATION_SIZE,
						height: EMPTY_ILLUSTRATION_SIZE,
					},
					uri: makeLibraryImagePath('company-team.webp', 'graphic'),
				}),
				H3({
					testId: this.getTestId('empty-title'),
					text: Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_EMPLOYEES_EMPTY_TITLE'),
					accent: true,
					color: Color.base1,
					style: {
						marginTop: Indent.XL3.toNumber(),
						textAlign: 'center',
					},
				}),
				Text3({
					testId: this.getTestId('empty-description'),
					text: Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_EMPLOYEES_EMPTY_DESCRIPTION'),
					color: Color.base2,
					style: {
						marginTop: Indent.L.toNumber(),
						textAlign: 'center',
					},
				}),
			);
		}

		#renderItem = (listItem) => {
			if (listItem?.type === HEADER_ITEM_TYPE)
			{
				return this.props.renderHeader({ testId: this.getTestId('header') });
			}

			const item = listItem?.data;

			if (!item)
			{
				return null;
			}

			const { onItemClick } = this.props;
			const model = getRowModel(item, this.props);
			const testId = this.getTestId(item.type === 'office' ? `office-${item.office.id}` : `item-${item.employee.id}`);

			return View(
				{
					testId,
					style: {
						flexDirection: 'row',
						alignItems: 'center',
						paddingHorizontal: Component.paddingLr.toNumber(),
					},
					onClick: model.isClickable ? () => onItemClick(item) : undefined,
				},
				model.leading === RowLeading.OFFICE_ICON
					? this.#renderOfficeIcon(testId)
					: this.#renderAvatar(item.employee, testId),
				View(
					{
						style: {
							flex: 1,
							flexDirection: 'row',
							alignItems: 'center',
							paddingVertical: Indent.XL2.toNumber(),
							borderBottomWidth: 1,
							borderBottomColor: Color.bgSeparatorSecondary.toHex(),
						},
					},
					this.#renderText(model, testId),
					model.showPresence ? this.#renderPresence(item.employee, testId) : null,
				),
			);
		};

		#renderAvatar(employee, testId)
		{
			return Avatar({
				testId: `${testId}-avatar`,
				uri: employee.avatar || undefined,
				name: employee.name,
				entityType: AvatarEntityType.USER,
				size: AVATAR_SIZE,
				withRedux: false,
				style: {
					marginRight: Indent.M.toNumber(),
				},
			});
		}

		#renderOfficeIcon(testId)
		{
			return View(
				{
					testId: `${testId}-icon`,
					style: {
						width: AVATAR_SIZE,
						height: AVATAR_SIZE,
						alignItems: 'center',
						justifyContent: 'center',
						marginRight: Indent.M.toNumber(),
					},
				},
				IconView({
					icon: Icon.COMPANY,
					color: Color.base3,
					size: OFFICE_ICON_SIZE,
				}),
			);
		}

		#renderText({ title, secondaryText }, testId)
		{
			return View(
				{
					style: {
						flex: 1,
						justifyContent: 'center',
					},
				},
				Text2({
					testId: `${testId}-name`,
					text: title,
					color: Color.base1,
					numberOfLines: 1,
					ellipsize: Ellipsize.END.toString(),
				}),
				secondaryText
					? Text5({
						testId: `${testId}-position`,
						text: secondaryText,
						color: Color.base3,
						numberOfLines: 1,
						ellipsize: Ellipsize.END.toString(),
						style: {
							marginTop: Indent.XS2.toNumber(),
						},
					})
					: null,
			);
		}

		#renderPresence(employee, testId)
		{
			const chip = getPresenceChip(employee.presence);

			if (!chip)
			{
				return null;
			}

			return ChipStatus({
				testId: `${testId}-presence`,
				text: chip.text,
				design: chip.design,
				mode: ChipStatusMode.SOLID,
				compact: true,
				style: {
					marginLeft: Indent.M.toNumber(),
				},
			});
		}
	}

	EmployeeList.defaultProps = {
		employees: [],
		showPresence: true,
	};

	module.exports = { EmployeeList, getRowModel };
});
