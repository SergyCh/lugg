/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-stacker
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-stacker', (require, exports, module) => {
	const { distanceMeters } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-segmenter');
	const { RoutePointKind } = require('stafftrack/check-in-v3/significant-events');
	// STACK_RADIUS_METERS (TPL-02 #1) is defined in the map-thresholds contract module; re-exported below
	// so importers keep resolving it from route-stacker.
	const { STACK_RADIUS_METERS } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/map-thresholds');

	const DiscKind = Object.freeze({
		MANUAL: 'manual',
		AUTO: 'auto',
		GREEN: 'green',
		CHECKER: 'checker',
	});

	const pointCoords = (point) => [point.lat, point.lng];

	const hasFiniteCoords = (point) => Number.isFinite(point.lat) && Number.isFinite(point.lng);

	// An open day ends on the employee's finish avatar (a live position), drawn as its own marker by
	// route-assets and never folded into an intra-route stack: it must stay
	// standalone so it can join the cross-employee finish grouping, and so the xN badge never counts a
	// point that would carry no disc. A closed day ends on the chessboard checker, which does stack.
	const isOpenDayFinish = (point) => point.kind === RoutePointKind.END && point.isDayClosed !== true;

	// Which end of the day a point is, so that the group swallowing it can say so. The cluster is drawn
	// as one disc with a count, and a count cannot say that the day begins or ends inside it: a day that
	// came back to the place it started from puts BOTH of its ends in one group, and the map then named
	// neither. Two predicates rather than one, because a group holds either end alone just as often - a
	// check-in standing where the day began, or one standing where it ended.
	// Only a CLOSED day has a finish to declare; an open one ends on the avatar, which never stacks.
	const isDayStart = (point) => point.kind === RoutePointKind.START;
	const isClosedDayFinish = (point) => point.kind === RoutePointKind.END && point.isDayClosed === true;

	const discOf = (point) => {
		if (point.isNumbered)
		{
			return { kind: DiscKind.MANUAL, num: point.num };
		}

		if (point.isAutoStay)
		{
			return { kind: DiscKind.AUTO };
		}

		if (point.kind === RoutePointKind.END && point.isDayClosed === true && hasFiniteCoords(point))
		{
			return { kind: DiscKind.CHECKER };
		}

		return null;
	};

	const buildDiscs = (points) => {
		const top = points[points.length - 1];
		const hasStart = points.some(isDayStart);
		const middle = points
			.slice(0, -1)
			.filter((point) => point.kind !== RoutePointKind.START)
			.reverse()
			.map(discOf);

		const discs = [discOf(top), ...middle];
		if (hasStart)
		{
			discs.push({ kind: DiscKind.GREEN });
		}

		return discs.filter(Boolean);
	};

	/**
	 * @param {Array<object>} routePoints
	 * @param {{
	 *   radiusMeters?: number,
	 *   endpointRadiusMeters?: number,
	 *   onGapWeighed?: function(number, boolean, boolean): void,
	 * }} [options] the radius "one place"
	 *   means for this camera. The default is the geographic ceiling, which is what every zoomed-out view
	 *   uses and what the stacker did before it took a camera into account at all; stack-zoom narrows it
	 *   as the map is pushed in, so a group whose members are far enough apart on screen stops being a
	 *   group. endpointRadiusMeters is the same radius for a group holding an end of the day, which is
	 *   drawn as the wider endpoint disc - omit it and the ends group on the check-in radius like
	 *   anything else.
	 *
	 *   onGapWeighed is told every gap this grouping was decided by, as it is weighed: the metres, whether
	 *   it went against the endpoint radius rather than the check-in one, and which way it fell. Those
	 *   gaps are the whole of what the camera can change here - move the radius across one of them and the
	 *   day groups differently, move it anywhere else and this very grouping comes out again - so a caller
	 *   that knows how the two radii follow the camera (route-assets does; the stacker is handed two
	 *   numbers and knows nothing of zooms) can turn them into the band of radii its render holds for.
	 *   Reported positionally and with no object per call: it is one call per distance the grouping
	 *   already measures, and a day is walked group by group.
	 * @returns {Array<{ point?: object, stack?: object }>}
	 */
	const stackRoutePoints = (routePoints, {
		radiusMeters = STACK_RADIUS_METERS,
		endpointRadiusMeters = null,
		onGapWeighed = null,
	} = {}) => {
		const points = Array.isArray(routePoints) ? routePoints : [];
		const radius = Number.isFinite(radiusMeters) && radiusMeters > 0 ? radiusMeters : STACK_RADIUS_METERS;
		// A group that holds an end of the day is drawn as the endpoint disc, which is wider than a
		// check-in's, so it stays one place on screen further out than a plain group does. Absent or
		// narrower than the check-in radius, it falls back to it: the ends then group exactly as any
		// other point, which is the behaviour every caller had before this radius existed.
		const endpointRadius = Number.isFinite(endpointRadiusMeters) && endpointRadiusMeters > radius
			? endpointRadiusMeters
			: radius;
		const noteGap = typeof onGapWeighed === 'function' ? onGapWeighed : null;
		const groups = [];

		points.forEach((point) => {
			// The open-day finish avatar never stacks: it leaves as its own standalone point,
			// neither joining another group nor drawing others into itself.
			if (isOpenDayFinish(point))
			{
				groups.push({
					points: [point],
					standalone: true,
					holdsDayEnd: false,
					sumLat: point.lat,
					sumLng: point.lng,
					centroid: pointCoords(point),
				});

				return;
			}

			// Group by the running CENTROID, not a fixed first anchor. The GPS scatter of one physical
			// spot (samples within the radius of their common centre) folds into one stack even when the
			// first sample sits off to one edge. The centroid is a stable centre and does not creep, so a
			// chain of distinct stops down a street keeps forming separate groups instead of collapsing
			// transitively into a single giant stack.
			//
			// Either side of the pairing can widen the radius, and both are the same question asked from
			// opposite ends: an end of the day looking for company, and a group that already holds one
			// being approached. Whichever it is, the disc that will stand there is the endpoint's.
			const pointHoldsDayEnd = isDayStart(point) || isClosedDayFinish(point);
			const group = groups.find((candidate) => {
				// A standalone group neither joins nor takes in at any radius, so no gap to it is weighed
				// at all - there is no camera that would change what it is.
				if (candidate.standalone)
				{
					return false;
				}

				const endpoint = pointHoldsDayEnd || candidate.holdsDayEnd;
				const gap = distanceMeters(candidate.centroid, pointCoords(point));
				const grouped = gap <= (endpoint ? endpointRadius : radius);
				if (noteGap)
				{
					noteGap(gap, endpoint, grouped);
				}

				return grouped;
			});

			if (group)
			{
				group.holdsDayEnd = group.holdsDayEnd || pointHoldsDayEnd;
				group.points.push(point);
				group.sumLat += point.lat;
				group.sumLng += point.lng;
				group.centroid = [group.sumLat / group.points.length, group.sumLng / group.points.length];
			}
			else
			{
				groups.push({
					points: [point],
					holdsDayEnd: pointHoldsDayEnd,
					sumLat: point.lat,
					sumLng: point.lng,
					centroid: pointCoords(point),
				});
			}
		});

		return groups.map((group) => {
			if (group.points.length === 1)
			{
				return { point: group.points[0] };
			}

			// The xN badge counts the stack's significant points, and every counted point carries its
			// own disc. Counting the discs - not the raw group size - keeps the two in lockstep:
			// the only disc-less terminal point, the open-day finish, is excluded from stacking upstream,
			// so a stacked member never lacks a visual.
			const discs = buildDiscs(group.points);

			return {
				stack: {
					count: discs.length,
					coords: group.centroid,
					// The ends of the day this group has swallowed, declared for the icon - see
					// isDayStart / isClosedDayFinish above.
					hasDayStart: group.points.some(isDayStart),
					hasDayFinish: group.points.some(isClosedDayFinish),
					discs,
					points: group.points,
				},
			};
		});
	};

	module.exports = {
		stackRoutePoints,
		DiscKind,
		STACK_RADIUS_METERS,
	};
});
