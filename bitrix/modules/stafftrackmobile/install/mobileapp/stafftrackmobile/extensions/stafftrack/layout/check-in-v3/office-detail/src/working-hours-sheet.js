/**
 * @module stafftrack/layout/check-in-v3/office-detail/src/working-hours-sheet
 */
jn.define('stafftrack/layout/check-in-v3/office-detail/src/working-hours-sheet', (require, exports, module) => {
	const { BottomSheet } = require('bottom-sheet');
	const { PureComponent } = require('layout/pure-component');
	const { Text2 } = require('ui-system/typography/text');
	const { Color, Component, Corner, Indent } = require('tokens');
	const { Loc } = require('loc');
	const { createTestIdGenerator } = require('utils/test');
	const {
		WorkingHoursKind,
		formatTimeOfDay,
	} = require('stafftrack/layout/check-in-v3/office-detail/src/working-hours');
	const {
		WorkingHoursLine,
		WorkingHoursLineVariant,
	} = require('stafftrack/layout/check-in-v3/office-detail/src/working-hours-line');

	const SHEET_HEIGHT = 161;

	class WorkingHoursSheetView extends PureComponent
	{
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				prefix: 'working-hours-sheet',
				context: this,
			});
		}

		render()
		{
			const { status } = this.props;

			return View(
				{
					testId: this.getTestId(),
					style: {
						paddingHorizontal: Component.paddingLr.toNumber(),
						paddingTop: Indent.XL3.toNumber(),
					},
				},
				new WorkingHoursLine({
					testId: this.getTestId('working-hours'),
					status,
					variant: WorkingHoursLineVariant.sheet,
				}),
				this.#renderSchedule(),
			);
		}

		#renderSchedule()
		{
			const { status } = this.props;

			if (status.kind === WorkingHoursKind.allDay)
			{
				return null;
			}

			const color = status.kind === WorkingHoursKind.open ? Color.base1 : Color.base2;
			const intervalPhrase = status.isOvernight === true
				? 'M_STAFFTRACK_OFFICE_DETAIL_HOURS_INTERVAL_NEXT_DAY'
				: 'M_STAFFTRACK_OFFICE_DETAIL_HOURS_INTERVAL';

			return View(
				{
					testId: this.getTestId('schedule'),
					style: {
						flexDirection: 'row',
						justifyContent: 'space-between',
						alignItems: 'center',
						marginTop: Indent.XL.toNumber(),
						paddingHorizontal: Indent.XL.toNumber(),
						paddingVertical: Indent.L.toNumber(),
						borderRadius: Corner.L.toNumber(),
						backgroundColor: Color.bgContentSecondary.toHex(),
					},
				},
				Text2({
					testId: this.getTestId('days'),
					text: Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_HOURS_EVERY_DAY'),
					color,
				}),
				Text2({
					testId: this.getTestId('interval'),
					text: Loc.getMessage(intervalPhrase, {
						'#FROM#': formatTimeOfDay(status.from),
						'#TO#': formatTimeOfDay(status.to),
					}),
					color,
					style: {
						marginLeft: Indent.L.toNumber(),
					},
				}),
			);
		}
	}

	/**
	 * @param {{
	 *     status: { kind: string, from: string, to: string, isOvernight?: boolean, endsTomorrow?: boolean },
	 *     parentWidget?: LayoutWidget,
	 * }} options
	 * @return {Promise<?LayoutWidget>}
	 */
	function openWorkingHoursSheet({ status, parentWidget })
	{
		const bottomSheet = new BottomSheet({
			component: new WorkingHoursSheetView({ status }),
		})
			.setTitle(Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_HOURS_TITLE'))
			.setMediumPositionHeight(SHEET_HEIGHT)
			.enableSwipe()
			.disableOnlyMediumPosition();

		if (parentWidget)
		{
			bottomSheet.setParentWidget(parentWidget);
		}

		return bottomSheet.open();
	}

	module.exports = {
		WorkingHoursSheetView,
		openWorkingHoursSheet,
	};
});
