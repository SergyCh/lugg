/**
 * @module stafftrack/check-in-v3/check-in-push
 */
jn.define('stafftrack/check-in-v3/check-in-push', (require, exports, module) => {
	const { PullCommand } = require('stafftrack/check-in-v3/enums');

	const isBatchCommand = (command) => command === PullCommand.CHECK_IN_BATCH_ADD.getValue();

	/**
	 * Normalizes a check-in pull event into the shape every surface of check-in v3 reads it in:
	 * CHECK_IN_ADD carries one manual point, CHECK_IN_BATCH_ADD the points of an auto batch. A push that
	 * states a local day is dropped unless it is the day the caller shows - the outbox of auto points
	 * survives an offline night, so a batch sent in the morning may count yesterday, never today.
	 *
	 * @param {string} command
	 * @param {object} params push payload
	 * @param {?string} [viewedLocalDate] local day the caller shows, 'YYYY-MM-DD'
	 * @return {?{ userId: number, cnt: (number|undefined), lastMarker: ?object, isTechnical: boolean, points: Array<{lat: number, lon: number, time: number}>, user: ?object, localDate: ?string }}
	 */
	const selectCheckInPush = (command, params, viewedLocalDate = null) => {
		const isBatch = isBatchCommand(command);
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
	 * The same push as the live map reads it, with a batch of the current user dropped: own auto points
	 * already reach the map through the check-in slice, and handling the push as well would render them
	 * twice. The rule is the map's alone - a surface with no slice behind it, the timeline sheet, reads
	 * selectCheckInPush instead, or it would lose the user's own stays.
	 *
	 * @param {string} command
	 * @param {object} params push payload
	 * @param {number|string} selfUserId
	 * @param {?string} [viewedLocalDate] local day the map shows, 'YYYY-MM-DD'
	 * @return {?{ userId: number, cnt: (number|undefined), lastMarker: ?object, isTechnical: boolean, points: Array<{lat: number, lon: number, time: number}>, user: ?object, localDate: ?string }}
	 */
	const selectMapPush = (command, params, selfUserId, viewedLocalDate = null) => {
		const push = selectCheckInPush(command, params, viewedLocalDate);
		if (!push || (isBatchCommand(command) && push.userId === Number(selfUserId)))
		{
			return null;
		}

		return push;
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
		selectCheckInPush,
		selectMapPush,
	};
});
