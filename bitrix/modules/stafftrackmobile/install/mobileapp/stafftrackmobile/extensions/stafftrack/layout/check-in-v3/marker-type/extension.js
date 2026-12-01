/**
 * @module stafftrack/layout/check-in-v3/marker-type
 */
jn.define('stafftrack/layout/check-in-v3/marker-type', (require, exports, module) => {
	// TODO::refactoring after CheckInEnum appeared in default
	const MarkerType = Object.freeze({
		CHECK_IN: 'checkin',
		AUTO_CHECK_IN: 'autocheckin',
		CURRENT_LOCATION: 'currentlocation',
		// Significant events (stage 3, prototype). Values must match the engine types
		// (location/check-in/src/marker-type.js).
		NUM_PIN: 'numpin', // filled dot on the line (manual/merged)
		AUTO_DOT: 'autodot', // the same dot with a hole punched in it (STAY)
		START_POINT: 'startpoint', // green dot - trajectory start
		EMPLOYEE_AVATAR: 'employeeavatar', // trajectory end: the employee's pin, with their check-in count
		FINISH_POINT: 'finishpoint',
		STACK: 'stack',
		FINISH_GROUP: 'finishgroup', // finish avatars of 2+ open days within radius, laid out as one icon
		OFFICE: 'office',
		ROUTE_END: 'routeend', // the dot the route's line ends on, drawn as a plain check-in dot
	});

	module.exports = { MarkerType };
});
