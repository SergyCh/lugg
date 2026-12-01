/**
 * @module stafftrack/check-in-v3/timeline/src/dot-variant
 */
jn.define('stafftrack/check-in-v3/timeline/src/dot-variant', (require, exports, module) => {
	const { RoutePointKind } = require('stafftrack/check-in-v3/significant-events');
	const { MarkerVariant } = require('stafftrack/layout/check-in-v3/ui/marker');
	const { isFinishRow } = require('stafftrack/check-in-v3/timeline/src/finish-predicate');

	/**
	 * Which dot the rail column of a row carries. The order carries the meaning: the finish disc is
	 * a closed day only (an open-day END is an ongoing route and falls through to an ordinary point, as
	 * on the map), and the live row is asked about before numbers and stops - it says where the employee
	 * is now, and an unnumbered one would otherwise read as just another auto stay.
	 *
	 * @param {{ kind?: string, isDayClosed?: boolean, isNumbered?: boolean, num?: ?number }} row
	 * @returns {string} one of MarkerVariant
	 */
	const resolveDotVariant = (row) => {
		if (isFinishRow(row))
		{
			return MarkerVariant.FINISH;
		}

		if (row?.kind === RoutePointKind.LIVE)
		{
			return MarkerVariant.LIVE;
		}

		if (row?.kind === RoutePointKind.START)
		{
			return MarkerVariant.START;
		}

		// A check-in the employee made: the map's filled dot. It used to be a numbered disc, and the
		// number is what the design retired - the drawing and the question it answers are the same.
		if (row?.isNumbered === true && row?.num !== null && row?.num !== undefined)
		{
			return MarkerVariant.MANUAL;
		}

		return MarkerVariant.AUTO;
	};

	module.exports = { resolveDotVariant };
});
