/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/open-route-check-ins-count
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/open-route-check-ins-count', (require, exports, module) => {
	const { Type } = require('type');
	const { countSignificantEvents } = require('stafftrack/check-in-v3/significant-events');
	const { isNumericId } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/own-track-projection');
	const {
		ENTITY_TYPE_MANUAL,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/employee-list-model');

	const isCoordinate = (value) => (
		(Type.isNumber(value) || Type.isStringFilled(value)) && Number.isFinite(Number(value))
	);

	const hasStoreCoords = (checkIn) => isCoordinate(checkIn.latitude) && isCoordinate(checkIn.longitude);

	/**
	 * @param {?object} checkIn
	 * @return {boolean}
	 */
	const isPendingOwnManualCheckIn = (checkIn) => (
		Boolean(checkIn)
		&& !isNumericId(checkIn.id)
		&& Number(checkIn.entityType) === ENTITY_TYPE_MANUAL
		&& hasStoreCoords(checkIn)
	);

	const toPendingCount = (value) => {
		const count = Math.trunc(Number(value));

		return Number.isFinite(count) ? Math.max(0, count) : 0;
	};

	/**
	 * @param {?Array<object>} markers
	 * @param {number} pendingOwnManualCount
	 * @return {number}
	 */
	const countOpenRouteCheckIns = (markers, pendingOwnManualCount) => {
		if (!Array.isArray(markers))
		{
			return 0;
		}

		return countSignificantEvents(markers) + toPendingCount(pendingOwnManualCount);
	};

	module.exports = {
		countOpenRouteCheckIns,
		isPendingOwnManualCheckIn,
	};
});
