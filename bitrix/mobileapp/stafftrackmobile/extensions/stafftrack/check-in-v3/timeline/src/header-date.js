/**
 * @module stafftrack/check-in-v3/timeline/src/header-date
 */
jn.define('stafftrack/check-in-v3/timeline/src/header-date', (require, exports, module) => {
	const { DateHelper } = require('stafftrack/date-helper');
	const { dayZoneOffset } = require('stafftrack/check-in-v3/significant-events');

	/**
	 * The moment the day header of the timeline is named by. The header stands above rows printed by the
	 * clock of the employee, so it is read by the same clock: read by the clock of the device it can name
	 * the neighbouring day while every row under it says otherwise.
	 *
	 * The day is taken from the earliest thing the timeline actually shows - the head of the track or the
	 * first marker - and not from the selected timestamp: the selection means "today" as a moment of now,
	 * and shifting that across midnight would name a day the rows have nothing to do with.
	 *
	 * Without an anchor (a day of technical points alone, or a day with nothing in it) the selected day
	 * stands, exactly as before this function existed.
	 *
	 * @param {Array<{ time: number, dateCreate: string }>} markers
	 * @param {Array<{ time: number }>} track
	 * @param {number} selectedTimestampSec
	 * @return {Date}
	 */
	const headerDayMoment = (markers, track, selectedTimestampSec) => {
		const selectedMoment = new Date(selectedTimestampSec * 1000);
		const dayMarkers = Array.isArray(markers) ? markers : [];
		const zoneOffsetSec = dayZoneOffset(dayMarkers);
		if (zoneOffsetSec === null)
		{
			return selectedMoment;
		}

		const dayStartSec = earliestTimeSec(dayMarkers, Array.isArray(track) ? track : []);
		if (dayStartSec === null)
		{
			return selectedMoment;
		}

		return DateHelper.dayMomentInZone(dayStartSec, zoneOffsetSec) ?? selectedMoment;
	};

	// Walked, not spread: a day of continuous tracking holds thousands of points, and both building an
	// array of them and handing them to Math.min as arguments would pay for the whole track on every
	// render of the sheet.
	const earliestTimeSec = (markers, track) => {
		let earliest = null;

		for (const list of [track, markers])
		{
			for (const item of list)
			{
				const time = item?.time;
				if (Number.isFinite(time) && (earliest === null || time < earliest))
				{
					earliest = time;
				}
			}
		}

		return earliest;
	};

	module.exports = { headerDayMoment };
});
