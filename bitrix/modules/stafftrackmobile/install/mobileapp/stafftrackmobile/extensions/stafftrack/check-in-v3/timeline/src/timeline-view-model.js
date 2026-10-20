/**
 * @module stafftrack/check-in-v3/timeline/src/timeline-view-model
 */
jn.define('stafftrack/check-in-v3/timeline/src/timeline-view-model', (require, exports, module) => {
	const { formatTimeOffset } = require('stafftrack/check-in-v3/timeline/src/time-helper');
	const { RoutePointKind } = require('stafftrack/check-in-v3/significant-events');

	// The timeline shares the start/event/end taxonomy of the route model.
	const RowKind = RoutePointKind;

	/**
	 * Maps the shared route-point model (significant-events.buildRoutePoints) to timeline row
	 * descriptors. The start/event/end framing and the endpoint merge already happened upstream;
	 * this only adds UI-specific fields (block id, formatted duration label).
	 *
	 * @param {Array<Object>} routePoints Output of buildRoutePoints.
	 * @returns {Array<Object>}
	 */
	const buildTimelineRows = (routePoints = []) => routePoints.map((point) => {
		const durationSec = point.durationSec ?? 0;

		return {
			kind: point.kind,
			id: String(point.id),
			blockId: `ci-tl-${point.id}`,
			num: point.num,
			isNumbered: point.isNumbered === true,
			isAutoStay: point.isAutoStay === true,
			dashedRailBefore: point.gapBefore === true,
			isFirst: point.isFirst === true,
			isLast: point.isLast === true,
			timeLabel: point.timeLabel || '',
			durationLabel: durationSec > 0 ? formatTimeOffset(Math.floor(durationSec / 60)) : null,
			address: point.address || '',
			note: point.note || '',
			files: Array.isArray(point.files) ? point.files : null,
			lat: point.lat,
			lng: point.lng,
			avatarUrl: point.avatarUrl ?? null,
			name: point.name ?? '',
			employeeId: point.employeeId ?? null,
			isDayClosed: point.isDayClosed === true,
			isSynthetic: point.isSynthetic === true,
			awaitingAddress: point.awaitingAddress === true,
		};
	});

	module.exports = { buildTimelineRows, RowKind };
});
