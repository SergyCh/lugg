/* eslint-disable */
this.BX = this.BX || {};
this.BX.Stafftrack = this.BX.Stafftrack || {};
(function (exports, main_date, main_core) {
	'use strict';

	const MIN_ZONE_OFFSET_SECONDS = -12 * 3600;
	const MAX_ZONE_OFFSET_SECONDS = 14 * 3600;
	const MILLISECONDS_IN_DAY = 24 * 3600 * 1000;
	const CLOCK_REFERENCE_DAY_MS = Date.UTC(2001, 0, 15);
	const CLOCK_DAYS_TRIED = 4;
	const TIME_FORMAT_KEY = 'SHORT_TIME_FORMAT';
	const DATE_FORMAT_KEY = 'DAY_MONTH_FORMAT';
	function wallClockOf(timestampSec, offsetSec) {
		return new Date((timestampSec + offsetSec) * 1000);
	}
	function localMomentShowing(hours, minutes) {
		let fallback = null;
		for (let shift = 0; shift < CLOCK_DAYS_TRIED; shift++) {
			const day = new Date(CLOCK_REFERENCE_DAY_MS + shift * MILLISECONDS_IN_DAY);
			const moment = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes, 0, 0);
			if (moment.getHours() === hours && moment.getMinutes() === minutes) {
				return moment;
			}
			fallback = fallback ?? moment;
		}
		return fallback;
	}
	function dayMomentInZone(timestampSec, offsetSec) {
		if (!Number.isFinite(offsetSec)) {
			return new Date(timestampSec * 1000);
		}
		const wall = wallClockOf(timestampSec, offsetSec);
		return new Date(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate(), 12, 0, 0, 0);
	}
	function print(moment, formatKey) {
		return main_date.DateTimeFormat.format(main_date.DateTimeFormat.getFormat(formatKey), moment.getTime() / 1000);
	}
	function zoneOffsetOfCheckIn(checkIn) {
		const time = checkIn?.time;
		const dateCreate = checkIn?.dateCreate;
		if (!Number.isFinite(time) || !main_core.Type.isStringFilled(dateCreate)) {
			return null;
		}
		const wallMs = Date.parse(`${dateCreate.replace(' ', 'T')}Z`);
		if (Number.isNaN(wallMs)) {
			return null;
		}
		const offset = Math.round(wallMs / 1000) - time;
		return offset >= MIN_ZONE_OFFSET_SECONDS && offset <= MAX_ZONE_OFFSET_SECONDS ? offset : null;
	}
	function formatTimeInZone(timestampSec, offsetSec) {
		if (!Number.isFinite(timestampSec)) {
			return '';
		}
		if (!Number.isFinite(offsetSec)) {
			return print(new Date(timestampSec * 1000), TIME_FORMAT_KEY);
		}
		const wall = wallClockOf(timestampSec, offsetSec);
		return print(localMomentShowing(wall.getUTCHours(), wall.getUTCMinutes()), TIME_FORMAT_KEY);
	}
	function formatDateInZone(timestampSec, offsetSec) {
		if (!Number.isFinite(timestampSec)) {
			return '';
		}
		return print(dayMomentInZone(timestampSec, offsetSec ?? null), DATE_FORMAT_KEY);
	}

	exports.formatDateInZone = formatDateInZone;
	exports.formatTimeInZone = formatTimeInZone;
	exports.zoneOffsetOfCheckIn = zoneOffsetOfCheckIn;

})(this.BX.Stafftrack.ZoneTime = this.BX.Stafftrack.ZoneTime || {}, BX.Main, BX);
//# sourceMappingURL=zone-time.bundle.js.map
