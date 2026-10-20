/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/marker-type
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/marker-type', (require, exports, module) => {
	// TODO::refactoring after CheckInEnum appeared in default
	const MarkerType = Object.freeze({
		CHECK_IN: 'checkin',
		AUTO_CHECK_IN: 'autocheckin',
		CURRENT_LOCATION: 'currentlocation',
		// Significant events (stage 3, prototype). Values must match the engine types
		// (location/check-in/src/marker-type.js).
		NUM_PIN: 'numpin', // blue dot on the line + numbered circle above it (manual/merged)
		AUTO_DOT: 'autodot', // white ring-dot on the line (STAY)
		START_POINT: 'startpoint', // green dot - trajectory start
		EMPLOYEE_AVATAR: 'employeeavatar', // trajectory end: blue dot on the line + employee avatar
		FINISH_POINT: 'finishpoint',
		STACK: 'stack',
		FINISH_GROUP: 'finishgroup', // finish avatars of 2+ open days within radius, laid out as one icon
	});

	module.exports = { MarkerType };
});
