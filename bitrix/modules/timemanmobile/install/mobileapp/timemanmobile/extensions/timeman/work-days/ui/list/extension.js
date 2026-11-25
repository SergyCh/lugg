/**
 * @module timeman/work-days/ui/list
 */
jn.define('timeman/work-days/ui/list', (require, exports, module) => {
	const { PureComponent } = require('layout/pure-component');
	const { Indent, Corner, Color } = require('tokens');
	const { Moment } = require('utils/date');
	const { WorkDayItem } = require('timeman/work-days/ui/list/item');
	const { WorkDaysEmptyState } = require('timeman/work-days/ui/list/empty-state');
	const { BlinkView } = require('animation/components/blink-view');
	const { createTestIdGenerator } = require('utils/test');

	const BLINK_DELAY = 600;

	class WorkDaysList extends PureComponent
	{
		/**
		 * @param {WorkDaysListProps} props
		 */
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({ prefix: 'work-days-list', context: this });
			this.blinkRefs = new Map();
			this.itemOffsets = new Map();
			this.currentScrollOffset = 0;
		}

		componentWillReceiveProps(nextProps)
		{
			if (nextProps.timestamp !== this.props.timestamp && this.scrollViewRef)
			{
				this.itemOffsets.clear();
				this.scrollViewRef.scrollTo({ y: 0, animated: false });
			}
		}

		render()
		{
			const days = this.#buildMonthDays();

			return View(
				{
					style: {
						flex: 1,
					},
				},
				days.length === 0
					? new WorkDaysEmptyState({
						testId: this.getTestId('empty-state'),
					})
					: ScrollView(
						{
							testId: this.getTestId('list'),
							style: {
								flex: 1,
								marginTop: Indent.XL2.toNumber(),

								borderTopLeftRadius: Corner.XL.toNumber(),
								borderTopRightRadius: Corner.XL.toNumber(),
							},
							ref: this.#bindRef,
							onScroll: ({ contentOffset }) => {
								this.currentScrollOffset = contentOffset.y;
							},
						},
						View(
							{
								style: {
									paddingTop: Indent.S.toNumber(),
									backgroundColor: Color.bgContentPrimary.toHex(),
									borderRadius: Corner.XL.toNumber(),
								},
							},
							...days.map((day, index) => this.#renderItem(day, index, days.length)),
						),
					),
			);
		}

		#bindRef = (ref) => {
			this.scrollViewRef = ref;
		};

		#renderItem(day, index, total)
		{
			const dayNumber = new Moment(day.timestamp).format('D');

			return View(
				{
					key: day.id,
					onLayout: ({ y }) => {
						this.itemOffsets.set(dayNumber, y);
					},
				},
				new BlinkView({
					ref: (ref) => this.blinkRefs.set(dayNumber, ref),
					highlightColor: Color.accentSoftOrange3.toHex(),
					slot: () => new WorkDayItem({
						key: day.id,
						item: day,
						showBorder: index !== total - 1,
						typeId: day.typeId,
						userId: this.props.userId,
						parentWidget: this.props.layout,
					}),
				}),
			);
		}

		scrollToDate(timestamp)
		{
			const dayNumber = new Moment(timestamp).format('D');
			const blinkRef = this.blinkRefs.get(dayNumber);
			const y = this.itemOffsets.get(dayNumber);

			if (!blinkRef || !this.scrollViewRef || y === undefined)
			{
				return;
			}

			this.scrollViewRef.scrollTo({ y, animated: true });
			setTimeout(() => {
				blinkRef.blink();
			}, BLINK_DELAY);
		}

		#buildMonthDays()
		{
			const { dayMap } = this.props;
			const days = [];

			dayMap.forEach(({ dayType, records, reports }, dateKey) => {
				if (!dayType)
				{
					return;
				}

				days.push({
					id: dateKey,
					timestamp: new Date(dateKey).getTime(),
					dayColor: dayType?.color || null,
					records,
					reports,
					typeId: dayType?.id || null,
				});
			});

			return days;
		}
	}

	module.exports = { WorkDaysList };
});
