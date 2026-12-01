/**
 * @module stafftrack/check-in-v3/auto-check-in/const
 */
jn.define('stafftrack/check-in-v3/auto-check-in/const', (require, exports, module) => {
	const SHARED_STORAGE_KEY = `auto-check-in_${currentDomain}_${env.userId}`;

	// The queue is named after its own generation. The previous one reads the same container and
	// holds three points against three thousand, so a rollout switched back off - the standard way back -
	// would hand it this queue and return at most three of the points to it on the first failure.
	// The name lives here and not with the sender because the two ends of the queue sit in different
	// JS contexts: the tracker writes it, the map reads it, and a copy of the name in either of them
	// would point one of the two at a record nobody else keeps.
	const OUTBOX_KEY = 'auto_check_in_pending_v3';

	// A queue that does not drain keeps the route on the device for as long as the app lives, and a
	// point that old is of no use to the route being drawn now. The age is measured by the creation
	// time of the point and against a rolling window rather than against the calendar day: a point
	// made at 23:59 is worth exactly as much a minute later as it was a minute earlier. The same
	// number bounds the window the map projects the queue over, and two numbers obliged to agree
	// drift apart on the first edit of one of them - silently, until a day boundary shows it.
	const MAX_POINT_AGE_SEC = 86_400;

	// The grid the coordinates of a sent point are placed on - and a value the backend has to be told
	// about by hand before it changes. The tolerance the server compares coordinates by is derived from
	// this very step: no coarser than a tenth of it, that is 1e-6 at five decimals. The granularity
	// itself never reaches the server, so no test of its own can catch the change - moving to six
	// decimals means lowering that tolerance to 1e-7, and nothing but this notice says so.
	const SEND_COORD_PRECISION = 5;

	/**
	 * @param {number} value
	 * @returns {number} the value placed on the grid of the sent coordinates
	 */
	function roundSentCoord(value)
	{
		const factor = 10 ** SEND_COORD_PRECISION;

		return Math.round(value * factor) / factor;
	}

	module.exports = { SHARED_STORAGE_KEY, OUTBOX_KEY, MAX_POINT_AGE_SEC, SEND_COORD_PRECISION, roundSentCoord };
});
