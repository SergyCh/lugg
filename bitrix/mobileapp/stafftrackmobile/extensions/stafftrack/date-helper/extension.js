/**
 * @module stafftrack/date-helper
 */
jn.define('stafftrack/date-helper', (require, exports, module) => {
	const { Moment } = require('utils/date');
	const { dayMonth, shortTime, dayShortMonth } = require('utils/date/formats');
	const { capitalize } = require('utils/string');

	// The band a real zone offset lives in: UTC-12 to UTC+14. A pair whose difference falls outside it is
	// not a zone but a disagreement between the two fields, and reading it as a shift would move rows by
	// years instead of hours.
	const MIN_ZONE_OFFSET_SECONDS = -12 * 3600;
	const MAX_ZONE_OFFSET_SECONDS = 14 * 3600;

	const MILLISECONDS_IN_DAY = 24 * 3600 * 1000;
	// An arbitrary day to read a clock on. Which one does not matter: the short-time format carries no
	// date, so only the digits of the reading reach the screen.
	const CLOCK_REFERENCE_DAY_MS = Date.UTC(2001, 0, 15);
	// A spring-forward skips an hour, and no moment on that day reads inside it; four days always hold
	// one that does, because a zone jumps forward once per season, not once per day.
	const CLOCK_DAYS_TRIED = 4;

	// A moment whose LOCAL reading is exactly `hours:minutes`. The formatters of this class print the
	// local reading of a moment they are given, so this is how a clock of another zone is put in front of
	// them. The day is searched, not assumed: on the day the device jumps forward the missing hour exists
	// nowhere, and a Date built inside it silently slides an hour ahead - the very error this avoids.
	const localMomentShowing = (hours, minutes) => {
		let fallback = null;

		for (let shift = 0; shift < CLOCK_DAYS_TRIED; shift++)
		{
			const day = new Date(CLOCK_REFERENCE_DAY_MS + (shift * MILLISECONDS_IN_DAY));
			const moment = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes, 0, 0);

			if (moment.getHours() === hours && moment.getMinutes() === minutes)
			{
				return moment;
			}

			fallback = fallback ?? moment;
		}

		return fallback;
	};

	class DateHelper
	{
		static getCurrentDayCode()
		{
			return this.getDayCode(new Date());
		}

		static getDayCode(date)
		{
			return `${this.addZero(date.getDate())}.${this.getMonthCode(date)}`;
		}

		static getMonthCode(date)
		{
			return `${this.addZero(date.getMonth() + 1)}.${date.getFullYear()}`;
		}

		static getDateCode(date)
		{
			const d = this.addZero(date.getDate());
			const m = this.addZero(date.getMonth() + 1);
			const Y = date.getFullYear();
			const H = this.addZero(date.getHours());
			const i = this.addZero(date.getMinutes());
			const s = this.addZero(date.getSeconds());

			return `${d}.${m}.${Y} ${H}:${i}:${s}`;
		}

		static addZero(date)
		{
			return `0${date}`.slice(-2);
		}

		static getDateFromMonthCode(monthCode)
		{
			const [month, year] = monthCode.split('.').map((code) => parseInt(code, 10));

			return new Date(year, month - 1, 1, 0, 0, 0, 0);
		}

		static getTimestampFromDate(date)
		{
			return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
		}

		static formatDayMonth(date)
		{
			const moment = Moment.createFromTimestamp(date.getTime() / 1000);

			return moment.format(dayMonth());
		}

		static formatMonthCode(monthCode)
		{
			const date = DateHelper.getDateFromMonthCode(monthCode);

			return DateHelper.formatMonthYear(date);
		}

		static formatMonthYear(date)
		{
			const month = DateHelper.getMonthName(date);
			const year = date.getFullYear().toString();

			return `${capitalize(month)} ${year}`;
		}

		static getMonthName(date)
		{
			const moment = Moment.createFromTimestamp(date.getTime() / 1000);

			return moment.format('LLLL');
		}

		static formatTime(date)
		{
			const moment = Moment.createFromTimestamp(date.getTime() / 1000);

			return moment.format(shortTime()).toLocaleUpperCase(env.languageId);
		}

		static formatDate(date)
		{
			const moment = Moment.createFromTimestamp(date.getTime() / 1000);

			return moment.format(dayShortMonth()).toLocaleLowerCase(env.languageId);
		}

		static getTimezoneOffset()
		{
			const date = new Date();

			return date.getTimezoneOffset() * (-60);
		}

		/**
		 * @param {{ dateCreate: string, userTimezone?: number }} checkIn
		 * @return {string}
		 */
		static getCheckInLocalDate(checkIn)
		{
			const utcMs = new Date(checkIn.dateCreate).getTime();
			const shifted = new Date(utcMs + (checkIn.userTimezone || 0) * 1000);

			return `${shifted.getUTCFullYear()}-${this.addZero(shifted.getUTCMonth() + 1)}-${this.addZero(shifted.getUTCDate())}`;
		}

		/**
		 * @param {number} timestampSeconds
		 * @return {string}
		 */
		static getLocalDateFromTimestamp(timestampSeconds)
		{
			const d = new Date(timestampSeconds * 1000);

			return `${d.getFullYear()}-${this.addZero(d.getMonth() + 1)}-${this.addZero(d.getDate())}`;
		}

		/**
		 * @param {string} dateCreate
		 * @return {Date}
		 */
		static parseCheckInDate(dateCreate)
		{
			return new Date(String(dateCreate).replace(' ', 'T'));
		}

		/**
		 * The zone a record was written in, in seconds east of UTC. The server hands no such field over:
		 * it ships `dateCreate` already shifted by USER_TIMEZONE (CheckInNormalizer::formatDateCreate)
		 * next to the plain UTC `time`, so the shift is the difference between the two. Null where the
		 * pair says nothing - the caller then has no anchor and falls back to the zone of the device.
		 *
		 * @param {{ time: number, dateCreate: string }} checkIn
		 * @return {?number}
		 */
		static zoneOffsetOfCheckIn(checkIn)
		{
			const time = checkIn?.time;
			const dateCreate = checkIn?.dateCreate;

			if (!Number.isFinite(time) || typeof dateCreate !== 'string' || dateCreate === '')
			{
				return null;
			}

			// Read as UTC on purpose: the string carries wall-clock digits and no zone of its own, and
			// parsing them as local time would fold the zone of the device into the answer.
			const wallMs = Date.parse(`${dateCreate.replace(' ', 'T')}Z`);
			if (Number.isNaN(wallMs))
			{
				return null;
			}

			const offset = Math.round(wallMs / 1000) - time;

			return offset >= MIN_ZONE_OFFSET_SECONDS && offset <= MAX_ZONE_OFFSET_SECONDS ? offset : null;
		}

		/**
		 * The wall clock of `offsetSeconds` at `timestampSeconds`, as UTC parts of the shifted moment.
		 * Read as UTC on purpose: the zone of the device must not touch the answer.
		 *
		 * @param {number} timestampSeconds
		 * @param {number} offsetSeconds
		 * @return {Date}
		 */
		static #wallClockOf(timestampSeconds, offsetSeconds)
		{
			return new Date((timestampSeconds + offsetSeconds) * 1000);
		}

		/**
		 * The time of `timestampSeconds` as the clock of `offsetSeconds` shows it. Without an offset the
		 * reading stays the one of the device, and an unusable time gives an empty string.
		 *
		 * @param {number} timestampSeconds
		 * @param {?number} offsetSeconds
		 * @return {string}
		 */
		static formatTimeInZone(timestampSeconds, offsetSeconds)
		{
			if (!Number.isFinite(timestampSeconds))
			{
				return '';
			}

			if (!Number.isFinite(offsetSeconds))
			{
				return this.formatTime(new Date(timestampSeconds * 1000));
			}

			const wall = this.#wallClockOf(timestampSeconds, offsetSeconds);

			return this.formatTime(localMomentShowing(wall.getUTCHours(), wall.getUTCMinutes()));
		}

		/**
		 * A moment standing on the DAY the clock of `offsetSeconds` is on at `timestampSeconds`, for the
		 * date formatters. It is midday of that date on the device calendar: a date format prints no time,
		 * and midday is never the hour a zone skips or repeats, so the day never slides. Without an offset
		 * the moment itself; null where there is no time to place.
		 *
		 * @param {number} timestampSeconds
		 * @param {?number} offsetSeconds
		 * @return {?Date}
		 */
		static dayMomentInZone(timestampSeconds, offsetSeconds)
		{
			if (!Number.isFinite(timestampSeconds))
			{
				return null;
			}

			if (!Number.isFinite(offsetSeconds))
			{
				return new Date(timestampSeconds * 1000);
			}

			const wall = this.#wallClockOf(timestampSeconds, offsetSeconds);

			return new Date(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate(), 12, 0, 0, 0);
		}
	}

	module.exports = { DateHelper };
});
