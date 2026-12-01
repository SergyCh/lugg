/**
 * @module stafftrack/layout/check-in-v3/office-detail/src/working-hours
 */
jn.define('stafftrack/layout/check-in-v3/office-detail/src/working-hours', (require, exports, module) => {
	const { Type } = require('type');
	const { Moment } = require('utils/date/moment');
	const { shortTime } = require('utils/date/formats');

	const TIME_OF_DAY_PATTERN = /^(\d{1,2}):(\d{2})$/;
	const MINUTES_IN_HOUR = 60;

	const WorkingHoursKind = Object.freeze({
		open: 'open',
		closed: 'closed',
		allDay: 'allDay',
	});

	/**
	 * @param {string} value
	 * @return {?{ hours: number, minutes: number }}
	 */
	function parseTime(value)
	{
		if (!Type.isStringFilled(value))
		{
			return null;
		}

		const match = TIME_OF_DAY_PATTERN.exec(value.trim());
		if (!match)
		{
			return null;
		}

		const hours = Number(match[1]);
		const minutes = Number(match[2]);
		if (hours > 23 || minutes > 59)
		{
			return null;
		}

		return { hours, minutes };
	}

	/**
	 * @param {string} value
	 * @return {?number}
	 */
	function parseTimeOfDay(value)
	{
		const time = parseTime(value);

		return time ? time.hours * MINUTES_IN_HOUR + time.minutes : null;
	}

	/**
	 * @param {Date} [date]
	 * @return {number}
	 */
	function getDayMinutes(date = new Date())
	{
		return date.getHours() * MINUTES_IN_HOUR + date.getMinutes();
	}

	/**
	 * @param {?{ from: string, to: string }} workingHours
	 * @param {number} nowMinutes
	 * @return {?{ kind: string, from: string, to: string, isOvernight: boolean, endsTomorrow: boolean }}
	 */
	function getWorkingHoursStatus(workingHours, nowMinutes)
	{
		const fromMinutes = parseTimeOfDay(workingHours?.from);
		const toMinutes = parseTimeOfDay(workingHours?.to);
		if (fromMinutes === null || toMinutes === null)
		{
			return null;
		}

		const kind = getKind(fromMinutes, toMinutes, nowMinutes);
		const isOvernight = toMinutes < fromMinutes;

		return {
			kind,
			from: workingHours.from,
			to: workingHours.to,
			isOvernight,
			// the device time is between the start and the midnight, so the end comes the next day
			endsTomorrow: kind === WorkingHoursKind.open && isOvernight && nowMinutes >= fromMinutes,
		};
	}

	function getKind(fromMinutes, toMinutes, nowMinutes)
	{
		if (fromMinutes === toMinutes)
		{
			return WorkingHoursKind.allDay;
		}

		const isOpen = fromMinutes < toMinutes
			? fromMinutes <= nowMinutes && nowMinutes < toMinutes
			: nowMinutes >= fromMinutes || nowMinutes < toMinutes;

		return isOpen ? WorkingHoursKind.open : WorkingHoursKind.closed;
	}

	/**
	 * @param {string} value
	 * @return {string}
	 */
	function formatTimeOfDay(value)
	{
		const time = parseTime(value);
		if (!time)
		{
			return value;
		}

		const date = new Date();
		date.setHours(time.hours, time.minutes, 0, 0);

		return new Moment(date).format(shortTime);
	}

	module.exports = {
		WorkingHoursKind,
		parseTimeOfDay,
		getDayMinutes,
		getWorkingHoursStatus,
		formatTimeOfDay,
	};
});
