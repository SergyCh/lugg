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
	// 1  STACK_RADIUS_METERS         30     route-stacker.stackRoutePoints;                same place - stack within one route
	//                                       route-assets (finish stack <-> its projection)
	// 2  FINISH_GROUP_RADIUS_METERS  30     finish-group.groupFinishes; content/extension  same place - cross-employee finishes
	// 3  SHARED_DISTANCE_METERS      25     route-fanout.isEdgeShared                      same place - shared run (25 < STACK 30)
	// 4  MIN_SHARED_RUN_METERS       40     route-fanout.applyRunLengthFilter              short leg - min length of a shared run
	// 5  ROUTE_ARROW_MIN_LEG_METERS  -      RETIRED - no consumer, not exported            short leg - the 30 m a leg had to run
	//                                                                                      before it carried a direction arrow
	//                                                                                      of its own
	// 6  COINCIDE_METERS             60     significant-events (endpoint <-> event);       coincidence - START/END merge (60 for
	//                                       content/extension (live pos <-> route point)   endpoints vs 30 mid-route)
	// 7  BEARING_LOOKBACK_METERS     -      RETIRED - no consumer, not exported            approach arc - the 25 m a direction
	//                                                                                      arrow's bearing used to sample back
	// 8  STAY_VERDICT                25/10  significant-events.nextStayVerdict;            same place - three-state
	//    out  > max(25, 3 x acc),           content/extension (holds the state: live       verdict on whether the
	//    on 3 accepted fixes running;       tail, marker substitution);                    employee still stands on the
	//    back <= max(10, exit acc)          check-in-v3/timeline (the live row)            stop the base point marks
	// 9  STACK_SPLIT_PX              26     stack-zoom.stackRadiusMeters / zoomToSeparate  same place - ON SCREEN: how close two
	//                                                                                      check-in discs may come before they
	//                                                                                      read as one place
	// 10 ENDPOINT_SPLIT_PX           44     stack-zoom.endpointRadiusMeters /          same place - ON SCREEN: #9 for
	//                                       zoomToSeparate({ splitPx }); picked by      a group holding an end of the
	//                                       route-stacker and route-assets             day, whose disc is the wider box
	//
	// #9 is the only threshold measured in screen pixels rather than on the ground, and it is what makes
	// #1 zoom-aware: a stack is "one place" while its members are within STACK_SPLIT_PX of each other on
	// screen, never wider than the STACK_RADIUS_METERS ceiling. 26 = the check-in disc box (14 fill + 4
	// kant either side = 22) plus 4px of daylight, so two separated discs never touch.
	//
	// #10 is #9's own rule applied to the other disc the map draws. A group is taken apart at the zoom
	// where its members stop covering each other, so the number has to be the box of the markers that
	// will actually stand there: an end of the day is drawn as the endpoint disc (CI_ENDPOINT_FILL 32 +
	// CI_KANT 4 either side = 40), not as a check-in's 22, and asked to separate at 26 it comes apart
	// still overlapping - which is the same unreadable pair the group existed to prevent, one pinch
	// later. 44 = 40 plus the same 4px of daylight #9 leaves, for the same reason and by the same
	// arithmetic; the two move together if the kant ever changes. map-thresholds.test.js derives #10 from
	// the engine's own token source rather than restating 44, so a change to the disc geometry lands as a
	// failure and not as a silently wrong screen threshold.
	//
	// The ends are centre-anchored, so the box is the whole clearance: unlike the employee avatar, which
	// hangs above its point, two endpoint discs 40px apart touch exactly.
	//
	// #5 and #7 are retired rather than deleted, so a number keeps naming the same thing wherever cited.
	// A direction arrow takes its bearing from the drawn edge it stands on, whatever its length (the walk
	// of route-heading reads it off the edge it stops on). Two averaging rules answered there before -
	// this look-back, and a backoff onto the nearest run of at least #5 - and both are gone for one
	// reason: the drawn line already runs through the median of its window and the vertices of significant
	// points are held out of that smoothing, so there is no noise left on it to average. Smoothing also
	// SHORTENS the edges, which is how the backoff came to answer for arrivals it was never meant for -
	// from a run behind the corner, tens of degrees off the line the arrow stands on. #5 went the same way
	// once the arrows stopped being one per leg: nothing asks any more whether a leg is long enough to
	// carry one.
	//
	// #6 COINCIDE_METERS and #8 STAY_VERDICT are deliberately NOT exported here and stay in
	// stafftrack/check-in-v3/significant-events/extension.js. Moving them into content would make
	// significant-events import from content and create a content <-> significant-events extension cycle
	// (content/deps.php already depends on significant-events). Each has exactly one definition there, so
	// there is no duplicate to unify - this registry only cross-references them.
	//
	// INFORMATIVE, and the other half of #6: whether the two ends of the route MERGE is not a matter of
	// distance alone. SIGNIFICANT_SILENCE_SEC of that same module refuses the merge across a silence the
	// timeline would have to name - one row can name one silence, and at the head the edge of the day
	// overwrites whatever the merged row was carrying. It is a length and not a radius, so it is no part of
	// this contract and its value is deliberately not copied here; it is cited because #6 no longer decides
	// the merge by itself. Its consumers are significant-events (the merge) and
	// stafftrack/check-in-v3/timeline/src/gap-duration (the label), which reads it from significant-events for
	// the same no-cycle reason the numbers above stay where they are.
	//
	// #8 no longer mirrors stillRadiusMeters of check-in-v3/auto-check-in/geo-state-machine, and the
	// divergence is deliberate. Only the exit floor still equals the STAY_STILL_RADIUS_METERS the tracker
	// starts at: the factor is 3 against the tracker's 2, the tracker's ceiling of 60 is gone, and the
	// verdict is held over fixes instead of being read afresh from each. All three came out of measurement
	// on the virtual stand, and a rule re-synchronised with the tracker by hand puts the false exits back
	// without changing what a behaviour check reads: those ask the exports themselves for the thresholds.
	// Two suites stand against that hand. The four numbers of #8 are snapshotted beside this registry, in
	// content/tests/unit/map-thresholds.test.js, as literals against what significant-events exports; and
	// significant-events.test.js loads the tracker to read them against its constants - the floor equal to
	// STAY_STILL_RADIUS_METERS, the factor and the ceiling past the tracker's on purpose. No surface
	// imports the tracker: it is the write path, and no surface drawing a day carries it in its bundle -
	// only that test loads it.
	//
	// INFORMATIVE (not part of this contract, not imported): the server-side radii
	// MERGE_RADIUS_METERS = 30 / STOP_RADIUS_METERS = 50 live in stafftrack/lib and are owned there.
	//
	// INFORMATIVE, and what stands in place of #5: whether a direction arrow FITS on the straight stretch
	// it stands beside is decided by the map engine, not here, and carries no number in this module. An
	// arrow is a fixed pixel length, so it outgrows its stretch purely by the zoom the day is looked at;
	// route-heading only measures the room (straightMercatorMeters on each candidate) and the heading
	// layer of location.osm.check-in-maplibre holds the thresholds, one per zoom, as an icon-opacity
	// step. #5 asked about the ground - whether the employee moved between two events at all - so the
	// two never answered each other.

	const STACK_RADIUS_METERS = 30;
	const FINISH_GROUP_RADIUS_METERS = 30;
	const SHARED_DISTANCE_METERS = 25;
	const MIN_SHARED_RUN_METERS = 40;
	const STACK_SPLIT_PX = 26;
	const ENDPOINT_SPLIT_PX = 44;

	module.exports = {
		STACK_RADIUS_METERS,
		FINISH_GROUP_RADIUS_METERS,
		SHARED_DISTANCE_METERS,
		MIN_SHARED_RUN_METERS,
		STACK_SPLIT_PX,
		ENDPOINT_SPLIT_PX,
	};
});
