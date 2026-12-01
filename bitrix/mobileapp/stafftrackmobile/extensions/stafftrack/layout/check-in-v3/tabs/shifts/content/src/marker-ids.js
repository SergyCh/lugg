/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/marker-ids
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/marker-ids', (require, exports, module) => {
	// Marker id format is an invariant: the map engine and push handlers rely on the prefixes.
	const getEmployeeMarkerId = (employeeId) => `employee-${employeeId}`;

	const getCheckInMarkerId = (employeeId, checkInId, isAutocheckIn) => {
		const prefix = isAutocheckIn ? 'auto-check-in' : 'check-in';

		return `${prefix}-${employeeId}-${checkInId}`;
	};

	const isEmployeeMarker = (markerId) => markerId && markerId.startsWith('employee-');

	// A check-in marker id is `${prefix}-${employeeId}-${checkInId}`; the checkInId itself may carry
	// dashes (a `track-N` route endpoint), so both ids are read off the fixed prefix and the numeric
	// employee id rather than by segment position, which would otherwise mistake `track` for the id.
	const CHECK_IN_MARKER_PREFIX = /^(?:auto-)?check-in-/;

	const getEmployeeIdFromCheckInMarker = (markerId) => {
		if (!markerId)
		{
			return Number.NaN;
		}

		return parseInt(markerId.replace(CHECK_IN_MARKER_PREFIX, ''), 10);
	};

	// Recovers the checkInId part of a check-in marker id. It matches the significant-event id used to
	// key eventCoordsById/eventMarkerById, so a tapped marker resolves back to its event coordinates.
	const getCheckInIdFromMarker = (markerId) => {
		if (!markerId)
		{
			return null;
		}

		const withoutPrefix = markerId.replace(CHECK_IN_MARKER_PREFIX, '');
		const separatorIndex = withoutPrefix.indexOf('-');

		return separatorIndex === -1 ? null : withoutPrefix.slice(separatorIndex + 1);
	};

	// The checkInId the held-back finish disc of a closed day is minted with (route-assets,
	// pushCollapseStandInFinish). It names no row of the day on purpose - that disc is not an event of the
	// route, only what the map is left with once the day's figures come off - so it is declared here,
	// beside the readers of the other ids, rather than written out at each end: it is what keeps the disc
	// from colliding with the group it stands on, which holds the real id.
	const COLLAPSE_PIN_CHECK_IN_ID = 'collapse-pin';

	module.exports = {
		getEmployeeMarkerId,
		getCheckInMarkerId,
		isEmployeeMarker,
		getEmployeeIdFromCheckInMarker,
		getCheckInIdFromMarker,
		COLLAPSE_PIN_CHECK_IN_ID,
	};
});
