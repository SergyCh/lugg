/**
 * @module stafftrack/layout/check-in-v3/ui/const
 */
jn.define('stafftrack/layout/check-in-v3/ui/const', (require, exports, module) => {
	const CheckInColor = Object.freeze({
		BLUE: '#0075FF',
		GREEN: '#34C759',
		GREY: '#97A2B2',
	});

	const MARKER_SIZE = 28;
	const RAIL_WIDTH = 2;
	const RAIL_DASH_SEGMENT = 5;
	const RAIL_DASH_GAP = 4;

	module.exports = {
		CheckInColor,
		MARKER_SIZE,
		RAIL_WIDTH,
		RAIL_DASH_SEGMENT,
		RAIL_DASH_GAP,
	};
});
