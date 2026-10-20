/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/map-thresholds
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/map-thresholds', (require, exports, module) => {
	// TPL-02 - map render thresholds of the "same place / short leg / coincidence / approach arc" semantics,
	// gathered in one contract module so a value and its meaning live at a single address. The values are
	// NORMATIVE: a number here is what the map render pipeline draws by. Each source module imports its
	// threshold from here and re-exports it under the historical name, so external importers (the content
	// orchestrator extension.js, the unit tests) keep resolving the same export.
	//
	// #  name-in-code                value  consumer(s)                                    semantics
	// 1  STACK_RADIUS_METERS         30     route-stacker.stackRoutePoints                 same place - stack within one route
	// 2  FINISH_GROUP_RADIUS_METERS  30     finish-group.groupFinishes; content/extension  same place - cross-employee finishes
	// 3  SHARED_DISTANCE_METERS      25     route-fanout.isEdgeShared                      same place - shared run (25 < STACK 30)
	// 4  MIN_SHARED_RUN_METERS       40     route-fanout.applyRunLengthFilter              short leg - min length of a shared run
	// 5  ROUTE_ARROW_MIN_LEG_METERS  30     route-assets -> buildDirectionArrows;          short leg - min leg for a direction arrow
	//                                       route-arrows (DEFAULT_MIN_LEG_METERS default)
	// 6  COINCIDE_METERS             60     significant-events (endpoint <-> event);       coincidence - START/END merge (60 for
	//                                       content/extension (live pos <-> route point)   endpoints vs 30 mid-route)
	// 7  BEARING_LOOKBACK_METERS     25     route-arrows.buildDirectionArrows              approach arc - min arc length a
	//                                                                                      direction arrow's bearing samples back
	//
	// #6 COINCIDE_METERS is deliberately NOT exported here and stays in
	// stafftrack/check-in-v3/significant-events/extension.js. Moving it into content would make
	// significant-events import from content and create a content <-> significant-events extension cycle
	// (content/deps.php already depends on significant-events). It has exactly one definition there, so
	// there is no duplicate to unify - this registry only cross-references it.
	//
	// INFORMATIVE (not part of this contract, not imported): the server-side radii
	// MERGE_RADIUS_METERS = 30 / STOP_RADIUS_METERS = 50 live in stafftrack/lib and are owned there.

	const STACK_RADIUS_METERS = 30;
	const FINISH_GROUP_RADIUS_METERS = 30;
	const SHARED_DISTANCE_METERS = 25;
	const MIN_SHARED_RUN_METERS = 40;
	const ROUTE_ARROW_MIN_LEG_METERS = 30;
	const BEARING_LOOKBACK_METERS = 25;

	module.exports = {
		STACK_RADIUS_METERS,
		FINISH_GROUP_RADIUS_METERS,
		SHARED_DISTANCE_METERS,
		MIN_SHARED_RUN_METERS,
		ROUTE_ARROW_MIN_LEG_METERS,
		BEARING_LOOKBACK_METERS,
	};
});
