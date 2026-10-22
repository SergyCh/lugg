/**
 * @module stafftrack/check-in-v3/timeline/src/finish-predicate
 */
jn.define('stafftrack/check-in-v3/timeline/src/finish-predicate', (require, exports, module) => {
	const { RoutePointKind } = require('stafftrack/check-in-v3/significant-events');

	/**
	 * The chequered finish dot means "day closed": an END row draws it only when the day is closed,
	 * mirroring the map (route-assets renders FINISH_POINT only for a closed day). An open-day END is
	 * still an ongoing route, so it renders as an ordinary point instead.
	 *
	 * @param {{ kind?: string, isDayClosed?: boolean }} row timeline row descriptor
	 * @returns {boolean}
	 */
	const isFinishRow = (row) => row?.kind === RoutePointKind.END && row?.isDayClosed === true;

	module.exports = { isFinishRow };
});
