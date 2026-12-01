/**
 * @module stafftrack/layout/check-in-v3/office-detail/src/search-results-view
 */
jn.define('stafftrack/layout/check-in-v3/office-detail/src/search-results-view', (require, exports, module) => {
	const { PureComponent } = require('layout/pure-component');
	const { Box } = require('ui-system/layout/box');
	const { H3 } = require('ui-system/typography/heading');
	const { Text4 } = require('ui-system/typography/text');
	const { Color, Component, Indent } = require('tokens');
	const { Loc } = require('loc');
	const { createTestIdGenerator } = require('utils/test');
	const { EmployeeList } = require('stafftrack/layout/check-in-v3/office-detail/src/employee-list');

	const withEmployeeCaption = (item) => {
		if (item.type !== 'employee')
		{
			return item;
		}

		return {
			...item,
			secondaryText: item.office?.title ?? Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_SEARCH_RESULTS_NO_OFFICE'),
		};
	};

	class SearchResultsView extends PureComponent
	{
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({ prefix: 'office-search-results' });
		}

		render()
		{
			const { items, onItemClick } = this.props;

			return Box(
				{
					testId: this.getTestId(),
				},
				View(
					{
						style: {
							paddingHorizontal: Component.paddingLr.toNumber(),
							paddingTop: Indent.XL.toNumber(),
							paddingBottom: Indent.M.toNumber(),
						},
					},
					H3({
						testId: this.getTestId('title'),
						text: Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_SEARCH_RESULTS_TITLE'),
					}),
					Text4({
						testId: this.getTestId('subtitle'),
						text: Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_SEARCH_RESULTS_SUBTITLE'),
						color: Color.base3,
						style: {
							marginTop: Indent.XS.toNumber(),
						},
					}),
				),
				new EmployeeList({
					testId: this.getTestId('list'),
					items: items.map((item) => withEmployeeCaption(item)),
					showPresence: false,
					onItemClick,
				}),
			);
		}
	}

	module.exports = { SearchResultsView, withEmployeeCaption };
});
