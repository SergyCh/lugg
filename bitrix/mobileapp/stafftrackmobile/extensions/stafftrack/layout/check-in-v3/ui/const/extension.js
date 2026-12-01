/**
 * @module stafftrack/layout/check-in-v3/ui/const
 */
jn.define('stafftrack/layout/check-in-v3/ui/const', (require, exports, module) => {
	const { Color } = require('tokens');

	// Design tokens rather than literals, so the timeline markers and rail follow the app theme -
	// and stay in step with the map, which is handed the same tokens (layout/ui/map passes them into
	// the WebView). Hex strings because the rail gradient interpolates between two of them.
	// Captured once at load: the app restarts when the theme is switched.
	const CheckInColor = Object.freeze({
		BLUE: Color.accentMainPrimary.toHex(),
		GREEN: Color.accentMainSuccess.toHex(),
		GREY: Color.base3.toHex(),
		// The glyph on a disc of the day's end: white in every theme, as the map's --ci-glyph is (layout/ui/map
		// sends it as checkInGlyph), so the tick keeps its accent on the green disc of the dark theme too.
		GLYPH: Color.baseWhiteFixed.toHex(),
	});

	// The two ENDS of the day - start and finish - are drawn at this size.
	const MARKER_SIZE = 28;

	// A check-in of the day, drawn at the map's own numbers rather than scaled to MARKER_SIZE: the map's
	// dot is 14 of fill and an automatic one has an 8 hole punched in it (location checkin-tokens
	// CI_DOT_FILL / CI_DOT_AUTO_HOLE). Same drawing at the same size on both surfaces is the point - the
	// list and the map are looking at the same events, and a check-in that reads one way on one of them and
	// another way on the other makes the reader do the translating. The ring the map leaves around its dot
	// is NOT copied: it exists to separate a blue dot from the blue line under it, and here there is no
	// line - the rail is what the dot sits on, and it goes behind.
	const CHECK_IN_DOT_SIZE = 14;
	const CHECK_IN_DOT_HOLE_SIZE = 8;
	const RAIL_WIDTH = 3;
	const RAIL_DASH_SEGMENT = 5;
	const RAIL_DASH_GAP = 4;

	// Width of the column the rail and its dots live in, and the y of a dot's centre inside a row.
	// Shared rather than per-file: the loading skeleton and the loaded list both place content to the
	// right of this column, and when each kept its own copy the two disagreed (60 against 34), so
	// every card jumped sideways the moment the data arrived.
	const RAIL_COL_WIDTH = 34;
	const DOT_CENTER_Y = 22;

	module.exports = {
		CheckInColor,
		MARKER_SIZE,
		CHECK_IN_DOT_SIZE,
		CHECK_IN_DOT_HOLE_SIZE,
		RAIL_WIDTH,
		RAIL_DASH_SEGMENT,
		RAIL_DASH_GAP,
		RAIL_COL_WIDTH,
		DOT_CENTER_Y,
	};
});
