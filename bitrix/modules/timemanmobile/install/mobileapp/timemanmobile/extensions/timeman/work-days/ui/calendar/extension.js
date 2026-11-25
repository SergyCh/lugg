/**
 * @module timeman/work-days/ui/calendar
 */
jn.define('timeman/work-days/ui/calendar', (require, exports, module) => {
	const { PureComponent } = require('layout/pure-component');
	const { Color } = require('tokens');
	const { Moment } = require('utils/date');
	const { transparent } = require('utils/color');

	const FADE_OPACITY = 0.5;

	const isAndroid = Application.getPlatform() === 'android';

	class WorkDayCalendar extends PureComponent
	{
		/**
		 * @param {WorkDayCalendarProps} props
		 */
		constructor(props)
		{
			super(props);

			this.calendarRef = null;
			this.timezoneOffset = isAndroid ? 0 : new Date().getTimezoneOffset() * 60 * 1000;
			this.isMonthSwitching = false;
		}

		componentDidMount()
		{
			this.updateCheckedDates();
		}

		componentWillReceiveProps(nextProps)
		{
			if (this.calendarRef && nextProps.timestamp !== this.props.timestamp)
			{
				this.#suppressDateSelection();

				const date = Math.round((nextProps.timestamp - this.timezoneOffset) / 1000);
				this.calendarRef.setDate(date, true);
			}

			this.updateCheckedDates(nextProps);
		}

		render()
		{
			const { timestamp } = this.props;
			const { todaySlotColor, todaySlotTextColor } = this.state;

			return CalendarView({
				style: {
					backgroundColor: Color.bgNavigation.toHex(),
				},
				initialDate: Math.round((timestamp - this.timezoneOffset) / 1000),
				firstWeekday: 2,
				onDateSelected: this.#onDateSelected,
				onMonthSwitched: this.#onMonthSwitched,
				ref: this.#bindCalendarRef,
				showWeekNumbers: true,
				textStyle: {
					selected: {
						textColor: isAndroid && Color.baseWhiteFixed.toHex(),
						backgroundColor: Color.techOverlay.toHex(),
					},
					currentWeekNumber: {
						textColor: Color.accentMainPrimary.toHex(),
					},
					today: {
						textColor: todaySlotTextColor || Color.base1.toHex(),
						backgroundColor: todaySlotColor,
					},
					todaySelected: {
						textColor: isAndroid && Color.baseWhiteFixed.toHex(),
						backgroundColor: Color.techOverlay.toHex(),
					},
				},
			});
		}

		#bindCalendarRef = (ref) => {
			this.calendarRef = ref;
			this.updateCheckedDates();
		};

		#onDateSelected = (timestamp) => {
			if (this.isMonthSwitching)
			{
				return;
			}

			const { onDateSelected } = this.props;

			if (onDateSelected)
			{
				onDateSelected(timestamp * 1000);
			}
		};

		#suppressDateSelection()
		{
			this.isMonthSwitching = true;
			setTimeout(() => {
				this.isMonthSwitching = false;
			}, 300);
		}

		#onMonthSwitched = (timestamp) => {
			this.#suppressDateSelection();

			const { onMonthSwitched } = this.props;

			if (onMonthSwitched)
			{
				onMonthSwitched(timestamp * 1000);
			}
		};

		updateCheckedDates(props = this.props)
		{
			if (!this.calendarRef)
			{
				return;
			}

			const todayKey = new Moment().date.toDateString();
			let todaySlotColor = null;
			let todaySlotTextColor = null;

			const currentMonthDate = new Moment(props.timestamp).startOfMonth.date;
			const currentMonth = currentMonthDate.getMonth();
			const currentYear = currentMonthDate.getFullYear();
			const currentMonthPrefix = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;

			const { dayMap } = props;
			const slotDates = [];

			let currentSlot = null;

			dayMap.forEach(({ dayType }, dateKey) => {
				const date = new Date(dateKey);
				const ts = Math.round((date.getTime() - this.timezoneOffset) / 1000);

				if (!dayType)
				{
					currentSlot = null;

					return;
				}

				const isCurrentMonth = dateKey.slice(0, 7) === currentMonthPrefix;
				const slotColor = isCurrentMonth ? dayType.color : transparent(dayType.color, FADE_OPACITY);
				const slotTextColor = isCurrentMonth ? dayType.textColor : transparent(dayType.textColor, FADE_OPACITY);

				if (currentSlot && currentSlot.color === slotColor)
				{
					currentSlot.endTimestamp = ts;
				}
				else
				{
					currentSlot = { timestamp: ts, color: slotColor, textColor: slotTextColor };
					slotDates.push(currentSlot);
				}

				if (date.toDateString() === todayKey)
				{
					todaySlotColor = slotColor;
					todaySlotTextColor = slotTextColor;
				}
			});

			this.state.slotDates = slotDates;
			this.state.todaySlotColor = todaySlotColor;
			this.state.todaySlotTextColor = todaySlotTextColor;

			this.calendarRef.setSlotDates(slotDates);
		}
	}

	module.exports = { WorkDayCalendar };
});
