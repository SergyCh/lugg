/**
 * @module stafftrack/statemanager/redux/slices/check-in/pull
 */
jn.define('stafftrack/statemanager/redux/slices/check-in/pull', (require, exports, module) => {
	const store = require('statemanager/redux/store');
	const { dispatch } = store;
	const { PullCommand, CheckInTypeEnum } = require('stafftrack/check-in-v3/enums');
	const { usersUpserted } = require('statemanager/redux/slices/users');
	const { batchActions } = require('statemanager/redux/batched-actions');
	const { DateHelper } = require('stafftrack/date-helper');

	const mapPushUserToSliceShape = (pushUser) => ({
		id: pushUser.id,
		fullName: pushUser.name,
		name: pushUser.name,
		avatarSize100: pushUser.avatar,
		workPosition: pushUser.workPosition,
	});

	/**
	 * The counter of the day the push states, read off the stats delta it carries.
	 *
	 * The delta holds the count itself (`cnt`), on the scale of the read path - a stay counted once, a
	 * technical point of movement not counted at all - so it is applied as the counter of the day and
	 * not as a step of it. Counting the rows of the push instead can never meet that scale: a stay is
	 * two rows and one count, and whether a LEAVE closes a stay at all is known to the server only.
	 *
	 * The day is the one the delta states. Only the batch states it, and it has to: the queue of auto
	 * points survives an offline night, so a batch sent in the morning can still count yesterday, and
	 * the count of the delta belongs to that day rather than to the day the push arrives on. A manual
	 * add carries no day of its own - it is written the moment it is sent - and is keyed by the day of
	 * its check-in, which the caller passes in.
	 *
	 * @param {object} params push payload
	 * @param {?string} [fallbackDate] local day to key by when the delta states none, 'YYYY-MM-DD'
	 * @return {?{ userId: number, date: string, count: number }}
	 */
	const selectDayCount = (params, fallbackDate = null) => {
		// "Nothing was said about the count" has to read as nothing, not as zero. Number(null), Number('')
		// and Number(undefined) do not agree - the first two are 0 and only the last is NaN - so a push
		// that carries no number would otherwise blank the counter instead of leaving it where it is.
		// The server omits the key on such a push, but the rule belongs here: the contract is "a key that
		// is present is the authoritative count of the day", and a client meeting an older server must
		// hold to it by itself.
		const rawCount = params?.cnt;
		if (rawCount === null || rawCount === undefined || rawCount === '')
		{
			return null;
		}

		const count = Number(rawCount);
		const userId = Number(params?.userId);
		if (!Number.isFinite(count) || count < 0 || !Number.isFinite(userId) || userId <= 0)
		{
			return null;
		}

		const date = typeof params?.localDate === 'string' && params.localDate !== ''
			? params.localDate
			: fallbackDate;

		return date ? { userId, date, count } : null;
	};

	// Whether a record of a push moves the counter by itself, for a push that carries no count to read.
	// Only a manual check-in does: an auto point is technical - a movement point is never counted, and a
	// stay is counted once for its ENTER and LEAVE together, which takes the day state the device has not
	// got. So the stays of such a push wait for the next read of the day rather than being guessed at.
	const isCountedByItself = (checkIn) => Number(checkIn?.entityType) === CheckInTypeEnum.MANUAL.getValue();

	const handlers = {
		[PullCommand.CHECK_IN_ADD.getValue()]: (params) => {
			const checkIn = params?.checkIn;
			if (!checkIn)
			{
				return;
			}

			if (Number(checkIn.userId) === Number(env.userId))
			{
				return;
			}

			const {
				upsertCheckIn,
				setStatByUser,
				incrementStatByUser,
			} = require('stafftrack/statemanager/redux/slices/check-in');
			const actions = [];

			if (params?.user?.id)
			{
				actions.push(usersUpserted([mapPushUserToSliceShape(params.user)]));
			}

			actions.push(upsertCheckIn(checkIn));

			const localDate = DateHelper.getCheckInLocalDate(checkIn);
			const dayCount = selectDayCount(params, localDate);

			if (dayCount && dayCount.userId === Number(checkIn.userId))
			{
				actions.push(setStatByUser(dayCount));
			}
			else if (isCountedByItself(checkIn))
			{
				actions.push(incrementStatByUser({ userId: checkIn.userId, date: localDate }));
			}

			dispatch(batchActions(actions));
		},
		[PullCommand.CHECK_IN_BATCH_ADD.getValue()]: (params) => {
			const checkIns = params?.checkIns;
			if (!Array.isArray(checkIns) || checkIns.length === 0)
			{
				return;
			}

			const {
				upsertCheckIn,
				setStatByUser,
				incrementStatByUser,
			} = require('stafftrack/statemanager/redux/slices/check-in');
			const foreignCheckIns = checkIns.filter(
				(checkIn) => checkIn && Number(checkIn.userId) !== Number(env.userId),
			);

			if (foreignCheckIns.length === 0)
			{
				return;
			}

			const actions = [];
			if (params?.user?.id)
			{
				actions.push(usersUpserted([mapPushUserToSliceShape(params.user)]));
			}

			foreignCheckIns.forEach((checkIn) => actions.push(upsertCheckIn(checkIn)));

			// No fallback day for a batch: it can carry points of more than one day, and the count of the
			// delta belongs to the last of them alone - a day read off the rows would key it to the wrong one.
			const dayCount = selectDayCount(params);
			// The delta states the count of one employee, and the batch is read per employee rather than
			// by its first row: nothing on the client holds a batch to a single sender, and a batch of
			// two would otherwise leave everyone but the first without a count of any kind.
			const countedByDelta = dayCount
				&& foreignCheckIns.some((checkIn) => Number(checkIn.userId) === dayCount.userId)
				? dayCount.userId
				: null;

			if (countedByDelta !== null)
			{
				actions.push(setStatByUser(dayCount));
			}

			foreignCheckIns
				.filter((checkIn) => Number(checkIn.userId) !== countedByDelta && isCountedByItself(checkIn))
				.forEach((checkIn) => actions.push(incrementStatByUser({
					userId: checkIn.userId,
					date: DateHelper.getCheckInLocalDate(checkIn),
				})));

			dispatch(batchActions(actions));
		},
	};

	let listener = null;

	const subscribeToCheckInPullEvents = () => {
		if (listener)
		{
			return;
		}

		listener = (command, params) => {
			const handle = handlers[command];
			if (handle)
			{
				handle(params);
			}
		};

		BX.addCustomEvent('onPullEvent-stafftrack', listener);
	};

	const unsubscribeFromCheckInPullEvents = () => {
		if (!listener)
		{
			return;
		}

		BX.removeCustomEvent('onPullEvent-stafftrack', listener);
		listener = null;
	};

	module.exports = { subscribeToCheckInPullEvents, unsubscribeFromCheckInPullEvents };
});
