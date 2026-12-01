/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/date-filter
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/date-filter', (require, exports, module) => {
	const { Loc } = require('loc');
	const { PropTypes } = require('utils/validation');
	const { Moment } = require('utils/date');
	const { mediumDate } = require('utils/date/formats');
	const { Icon } = require('ui-system/blocks/icon');
	const { DateHelper } = require('stafftrack/date-helper');

	const MILLISECONDS_IN_SECOND = 1000;
	const AVAILABLE_MONTHS_BACKWARD = 3;

	class DateFilter
	{
		#onSelect = null;
		#onReset = null;
		// null marks the live "today" mode: the selected day is re-derived from the device calendar on
		// every read, so a session held open past midnight keeps meaning the current day. A number is an
		// explicitly picked non-today day and is never re-derived from the clock.
		#selectedTimestamp = null;

		/**
		 * @param {Object} props
		 * @param {boolean} props.isWesternPortal
		 * @param {function} [props.onSelect]
		 * @param {function} [props.onReset]
		 */
		constructor(props)
		{
			PropTypes.validate(DateFilter.propTypes, props, 'DateFilter');

			this.isWesternPortal = props.isWesternPortal;
			this.#onSelect = props.onSelect;
			this.#onReset = props.onReset;
		}

		/**
		 * @return {number} UNIX timestamp in seconds
		 */
		getSelectedTimestamp()
		{
			return this.#selectedTimestamp ?? DateFilter.#getTodayTimestampInSeconds();
		}

		/**
		 * @return {boolean}
		 */
		isActive()
		{
			if (this.#selectedTimestamp === null)
			{
				return false;
			}

			return DateHelper.getLocalDateFromTimestamp(this.#selectedTimestamp)
				!== DateHelper.getLocalDateFromTimestamp(DateFilter.#getTodayTimestampInSeconds());
		}

		/**
		 * @return {boolean}
		 */
		isTodaySelected()
		{
			return !this.isActive();
		}

		/**
		 * @return {string}
		 */
		getFormattedSelectedDate()
		{
			const selectedTimestamp = this.getSelectedTimestamp();
			const selectedDate = new Date(selectedTimestamp * MILLISECONDS_IN_SECOND);
			if (selectedDate.getFullYear() === new Date().getFullYear())
			{
				return DateHelper.formatDayMonth(selectedDate);
			}

			return Moment.createFromTimestamp(selectedTimestamp).format(mediumDate);
		}

		/**
		 * @return {{ testId: string, type: string, callback: function, accent: boolean }}
		 */
		getDateFilterButton()
		{
			return {
				testId: 'shifts-date-filter-button',
				type: Icon.CALENDAR_WITH_SLOTS.getIconName(),
				callback: () => this.openPicker(),
				accent: this.isActive(),
			};
		}

		/**
		 * @param {{ dateCreate: string, userTimezone?: number }} checkIn
		 * @return {boolean}
		 */
		isCheckInMatchDate(checkIn)
		{
			return DateHelper.getCheckInLocalDate(checkIn)
				=== DateHelper.getLocalDateFromTimestamp(this.getSelectedTimestamp());
		}

		openPicker()
		{
			const pickerProps = {
				title: Loc.getMessage('M_STAFFTRACK_CHECK_IN_DATE_PICKER_TITLE'),
				rightButtonName: Loc.getMessage('M_STAFFTRACK_CHECK_IN_DATE_PICKER_BUTTON'),
				type: 'date',
				value: this.getSelectedTimestamp() * MILLISECONDS_IN_SECOND,
				maxDate: DateFilter.#getMaxSelectableDateInMilliseconds(),
			};

			const minSelectableDateInMilliseconds = this.#getMinSelectableDateInMilliseconds();
			if (minSelectableDateInMilliseconds !== null)
			{
				pickerProps.minDate = minSelectableDateInMilliseconds;
			}

			dialogs.showDatePicker(pickerProps, this.#handleDateSelected.bind(this));
		}

		/**
		 * @return {void}
		 */
		reset()
		{
			if (!this.isActive())
			{
				return;
			}

			this.#selectedTimestamp = null;
			this.#onReset?.();
		}

		#handleDateSelected(eventName, pickedTimestampInMilliseconds)
		{
			if (eventName !== 'onPick' || !pickedTimestampInMilliseconds)
			{
				return;
			}

			const pickedTimestamp = Math.floor(pickedTimestampInMilliseconds / MILLISECONDS_IN_SECOND);
			const pickedLocalDate = DateHelper.getLocalDateFromTimestamp(pickedTimestamp);
			if (pickedLocalDate === DateHelper.getLocalDateFromTimestamp(this.getSelectedTimestamp()))
			{
				return;
			}

			// Picking the current calendar day returns to the live "today" mode (null) instead of pinning a
			// fixed timestamp, so the selection keeps following the device clock across midnight.
			const todayLocalDate = DateHelper.getLocalDateFromTimestamp(DateFilter.#getTodayTimestampInSeconds());
			this.#selectedTimestamp = pickedLocalDate === todayLocalDate ? null : pickedTimestamp;
			this.#onSelect?.();
		}

		static #getTodayTimestampInSeconds()
		{
			return Math.floor(Date.now() / MILLISECONDS_IN_SECOND);
		}

		static #getMaxSelectableDateInMilliseconds()
		{
			const tomorrowDate = new Date();
			tomorrowDate.setDate(tomorrowDate.getDate() + 1);

			return tomorrowDate.getTime();
		}

		#getMinSelectableDateInMilliseconds()
		{
			if (!this.isWesternPortal)
			{
				return null;
			}

			const earliestSelectableDate = new Date();
			earliestSelectableDate.setMonth(earliestSelectableDate.getMonth() - AVAILABLE_MONTHS_BACKWARD);

			return earliestSelectableDate.getTime();
		}
	}

	DateFilter.propTypes = {
		isWesternPortal: PropTypes.bool.isRequired,
		onSelect: PropTypes.func,
		onReset: PropTypes.func,
	};

	module.exports = { DateFilter };
});
