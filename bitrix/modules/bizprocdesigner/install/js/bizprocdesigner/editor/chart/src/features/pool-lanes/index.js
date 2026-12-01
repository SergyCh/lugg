/** Public entry of the pool lanes feature. */

export {
	CHROME_BOTTOM,
	CHROME_TOP,
	LANE_HIGHLIGHT_DURATION,
	LANE_MIN,
	MAX_POOL_LANES,
	POOL_MIN_HEIGHT,
} from './constants';
export {
	insertLineY,
	laneCount,
	laneHeights,
	lanesWithHeights,
	minPoolHeight,
	newLaneHeight,
	poolHeightAfterInsert,
} from './lib/pool-geometry';
export { poolComposition } from './lib/pool-composition.ts';
export { fragmentLaneLists, laneTargetAt, reconcileLaneLists } from './lib/pool-lane-membership.ts';
export { canEditPoolLanes } from './model/can-edit-pool-lanes';
export { useLaneHighlight } from './model/use-lane-highlight';
export { useLaneDropTarget, useLaneMembership } from './model/use-lane-membership.ts';
export { useLaneResize } from './model/use-lane-resize';
export { usePoolLanes } from './model/use-pool-lanes';
export { PoolLaneResizeHandle } from './ui/lane-resize-handle/lane-resize-handle';
