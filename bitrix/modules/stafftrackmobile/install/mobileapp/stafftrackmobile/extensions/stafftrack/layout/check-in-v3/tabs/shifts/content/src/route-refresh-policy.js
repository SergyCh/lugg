/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-refresh-policy
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-refresh-policy', (require, exports, module) => {
	// entityType of a manually made check-in. Copied rather than imported to keep this leaf free of
	// dependencies; held to its source by a guard in route-refresh-policy.test.js.
	const ENTITY_TYPE_MANUAL = 1;

	// Marker events under the names the sender writes into `description`. The client-side half of
	// producesMarker(): the server also asks whether the day holds an open ENTER before it counts a
	// LEAVE, and the device cannot know that - so a LEAVE counts here, at the cost of one extra refresh.
	const MARKER_EVENTS = new Set(['ENTER', 'LEAVE']);

	/**
	 * Whether a record just added to the slice changes the geometry the server builds, which comes down to
	 * the markers of the day: a technical point of movement is drawn from the queue and is already on
	 * screen, so it has nothing to gain from the day being read back.
	 * @param {?object} checkIn - a record of the check-in slice
	 * @returns {boolean}
	 */
	const changesServerGeometry = (checkIn) => {
		if (!checkIn)
		{
			return false;
		}

		// The type is asked first, and it has to be: `description` of a manual check-in is whatever the
		// employee typed into the form, so one that reads MOVING_POINT is a manual check-in all the same.
		if (Number(checkIn.entityType) === ENTITY_TYPE_MANUAL)
		{
			return true;
		}

		return MARKER_EVENTS.has(checkIn.description);
	};

	/**
	 * Whether a batch of records added to the slice is worth reading the route back from the server.
	 * Anything else the batch brings is answered by rebuilding the projection off what is already here.
	 * @param {Array<object>} addedCheckIns - the records of one change of the slice
	 * @returns {boolean}
	 */
	const needsRouteRefresh = (addedCheckIns) => (
		Array.isArray(addedCheckIns) && addedCheckIns.some((checkIn) => changesServerGeometry(checkIn))
	);

	// The state of the working day as the subscription publishes it. Nothing is known of it before the
	// first delivery, and nothing at all is known of it on a portal without the working day itself.
	const isKnownWorkdayState = (state) => state !== null && state !== undefined;

	/**
	 * Whether a change of the state of the working day is worth reading the route back from the server: the
	 * finish of the route is drawn off the server's own verdict on the day being over, and the state
	 * travels over pull, not as a check-in, so the change itself is what asks for it. Own today route
	 * only, and only a real move between two known states - the subscription republishes what it holds.
	 *
	 * @param {{ previousState: ?string, nextState: ?string, isOwnTodayRoute: boolean }} context
	 * @returns {boolean}
	 */
	const workdayChangeNeedsRouteRefresh = ({ previousState, nextState, isOwnTodayRoute }) => (
		isOwnTodayRoute === true
		&& isKnownWorkdayState(previousState)
		&& isKnownWorkdayState(nextState)
		&& nextState !== previousState
	);

	module.exports = {
		needsRouteRefresh,
		workdayChangeNeedsRouteRefresh,
	};
});
