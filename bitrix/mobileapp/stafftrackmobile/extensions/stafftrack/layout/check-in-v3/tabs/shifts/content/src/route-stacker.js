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
		const hasStart = points.some((point) => point.kind === RoutePointKind.START);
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

	const stackRoutePoints = (routePoints) => {
		const points = Array.isArray(routePoints) ? routePoints : [];
		const groups = [];

		points.forEach((point) => {
			// The open-day finish avatar never stacks: it leaves as its own standalone point,
			// neither joining another group nor drawing others into itself.
			if (isOpenDayFinish(point))
			{
				groups.push({
					points: [point],
					standalone: true,
					sumLat: point.lat,
					sumLng: point.lng,
					centroid: pointCoords(point),
				});

				return;
			}

			// Group by the running CENTROID, not a fixed first anchor. The GPS scatter of one physical
			// spot (samples within STACK_RADIUS_METERS of their common centre) folds into one stack even
			// when the first sample sits off to one edge. The centroid is a stable centre and does not
			// creep, so a chain of distinct stops down a street keeps forming separate groups instead of
			// collapsing transitively into a single giant stack.
			const group = groups.find(
				(candidate) => !candidate.standalone
					&& distanceMeters(candidate.centroid, pointCoords(point)) <= STACK_RADIUS_METERS,
			);

			if (group)
			{
				group.points.push(point);
				group.sumLat += point.lat;
				group.sumLng += point.lng;
				group.centroid = [group.sumLat / group.points.length, group.sumLng / group.points.length];
			}
			else
			{
				groups.push({
					points: [point],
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
					isStartFinish: group.points.some((point) => point.kind === RoutePointKind.START)
						&& group.points.some((point) => point.kind === RoutePointKind.END),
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
