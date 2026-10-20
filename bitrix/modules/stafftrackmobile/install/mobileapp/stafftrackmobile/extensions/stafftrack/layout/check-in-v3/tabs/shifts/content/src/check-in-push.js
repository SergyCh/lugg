/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/check-in-push
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/check-in-push', (require, exports, module) => {
	const { PullCommand } = require('stafftrack/check-in-v3/enums');

	/**
	 * Normalizes a check-in pull event into the single shape the live map reacts to.
	 *
	 * Two commands feed the map. A manual check-in arrives as CHECK_IN_ADD with one track point;
	 * auto check-ins are written only in batches and arrive as CHECK_IN_BATCH_ADD with the points of
	 * the whole batch. Both carry the same stats delta (userId, cnt, lastMarker, isTechnical), so the
	 * map handles them identically once the track points are read as a list.
	 *
	 * A batch of the current user is dropped: own auto points already reach the map through the
	 * check-in slice (the sender upserts the server response), and handling the push too would render
	 * them twice.
	 *
	 * A delta that states a local day (the batch path does) is dropped unless it is the day the map
	 * shows: the outbox of auto points survives an offline night, so a batch sent in the morning can
	 * still count yesterday and must not move today's marker or counter. A push without a local day -
	 * a manual check-in, which is written the moment it is sent - keeps reaching the map as before.
	 *
	 * @param {string} command
	 * @param {object} params push payload
	 * @param {number|string} selfUserId
	 * @param {?string} [viewedLocalDate] local day the map shows, 'YYYY-MM-DD'
	 * @return {?{ userId: number, cnt: number, lastMarker: ?object, isTechnical: boolean, points: Array<{lat: number, lon: number, time: number}>, user: ?object, localDate: ?string }}
	 */
	const selectMapPush = (command, params, selfUserId, viewedLocalDate = null) => {
		const isBatch = command === PullCommand.CHECK_IN_BATCH_ADD.getValue();
		if (command !== PullCommand.CHECK_IN_ADD.getValue() && !isBatch)
		{
			return null;
		}

		if (!params || typeof params !== 'object' || Array.isArray(params))
		{
			return null;
		}

		const userId = Number(params.userId);
		if (!Number.isFinite(userId) || userId <= 0)
		{
			return null;
		}

		if (isBatch && userId === Number(selfUserId))
		{
			return null;
		}

		const localDate = typeof params.localDate === 'string' ? params.localDate : null;
		if (localDate !== null && viewedLocalDate && localDate !== viewedLocalDate)
		{
			return null;
		}

		return {
			userId,
			cnt: params.cnt,
			lastMarker: params.lastMarker ?? null,
			isTechnical: params.isTechnical === true,
			points: selectTrackPoints(isBatch ? params.points : params.point),
			user: params.user ?? null,
			localDate,
		};
	};

	/**
	 * @param {object|Array<object>|undefined} raw a single point (add) or the points of a batch
	 * @return {Array<{lat: number, lon: number, time: number}>}
	 */
	const selectTrackPoints = (raw) => {
		if (!raw)
		{
			return [];
		}

		const list = Array.isArray(raw) ? raw : [raw];

		return list.filter((point) => point && Number.isFinite(point.lat) && Number.isFinite(point.lon));
	};

	module.exports = {
		selectMapPush,
	};
});
