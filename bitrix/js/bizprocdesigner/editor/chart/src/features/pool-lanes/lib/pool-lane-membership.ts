/**
 * Which lane an activity lands in, and the lane lists a move of it rewrites.
 *
 * The lane is decided by the centre of the activity: the last pool in block order that contains it
 * and has lanes, then the lane by the reconciled heights, the service zones going to the outer lanes.
 * Nothing here reads the store or the DOM.
 */

import { Type } from 'main.core';

import { BLOCK_TYPES, isBackdropBlockType } from '../../../shared/constants';
import { CHROME_TOP } from '../constants';
import { laneCount, laneHeights } from './pool-geometry';

/**
 * @typedef {{ blockId: BlockId, laneId: string, index: number }} LaneTarget
 * @typedef {{ x: number, y: number, width: number, height: number }} ActivityRect
 */

/**
 * @param {Block} block
 * @returns {boolean}
 */
export function isLaneActivity(block)
{
	return !isBackdropBlockType(block.type);
}

/**
 * @param {Block} block
 * @returns {boolean}
 */
function isPool(block)
{
	return block.type === BLOCK_TYPES.POOL;
}

/**
 * @param {Block} pool
 * @param {number} x
 * @param {number} y
 * @returns {boolean}
 */
function containsPoint(pool, x, y)
{
	return x >= pool.position.x
		&& x <= pool.position.x + pool.dimensions.width
		&& y >= pool.position.y
		&& y <= pool.position.y + pool.dimensions.height
	;
}

/**
 * A point on a boundary between two lanes belongs to the lower one.
 *
 * @param {Block} pool
 * @param {number} y
 * @returns {number}
 */
function laneIndexAt(pool, y)
{
	const heights = laneHeights(pool);
	let laneBottom = pool.position.y + CHROME_TOP;

	for (const [index, height] of heights.entries())
	{
		laneBottom += height;
		if (y < laneBottom)
		{
			return index;
		}
	}

	return heights.length - 1;
}

/**
 * @param {Block} pool
 * @param {number} index
 * @returns {LaneTarget}
 */
function laneTarget(pool, index)
{
	return { blockId: pool.id, laneId: pool.node.poolLanes[index].id, index };
}

/**
 * @param {Array<Block>} blocks
 * @param {ActivityRect} rect
 * @returns {LaneTarget | null}
 */
export function laneTargetAt(blocks, rect)
{
	const x = rect.x + (rect.width / 2);
	const y = rect.y + (rect.height / 2);

	for (let index = blocks.length - 1; index >= 0; index--)
	{
		const block = blocks[index];
		if (isPool(block) && laneCount(block) > 0 && containsPoint(block, x, y))
		{
			return laneTarget(block, laneIndexAt(block, y));
		}
	}

	return null;
}

/**
 * @param {PoolLaneModel} lane
 * @returns {Array<BlockId> | null}
 */
function listedIds(lane)
{
	return Array.isArray(lane.activityIds) ? lane.activityIds : null;
}

/**
 * The ids of a lane, an empty list for a lane without one, or null for a list of a malformed shape: such
 * a list is neither read as a record nor rewritten.
 *
 * @param {PoolLaneModel} lane
 * @returns {Array<BlockId> | null}
 */
function wellFormedIds(lane)
{
	if (lane.activityIds === undefined)
	{
		return [];
	}

	if (!Array.isArray(lane.activityIds) || lane.activityIds.some((id) => !Type.isStringFilled(id)))
	{
		return null;
	}

	return lane.activityIds;
}

/**
 * @param {Block} block
 * @returns {ActivityRect}
 */
function rectOf(block)
{
	return { ...block.position, ...block.dimensions };
}

/**
 * The lane the activity is listed in within the pool, or null when it is not listed there.
 *
 * Listed means: a well-formed list of the pool holds the id, the block is an activity and its centre
 * stands in this pool. The record belongs to the lane of the centre when that lane lists it, otherwise
 * to the first listing lane. `blocks` carry the pool, its geometry decides the centre.
 *
 * @param {Block} pool
 * @param {Array<Block>} blocks
 * @param {Block} activity
 * @returns {number | null}
 */
export function listedLaneIndex(pool, blocks, activity)
{
	if (activity.id === pool.id || !isLaneActivity(activity))
	{
		return null;
	}

	const listing = (pool.node?.poolLanes ?? []).map((lane) => wellFormedIds(lane)?.includes(activity.id) === true);
	if (!listing.includes(true))
	{
		return null;
	}

	const target = laneTargetAt(blocks, rectOf(activity));
	if (target?.blockId !== pool.id)
	{
		return null;
	}

	return listing[target.index] ? target.index : listing.indexOf(true);
}

/**
 * The lane the activity is listed in by the rule of the composition (`listedLaneIndex`): in the pool its
 * centre stands in, or null when that pool does not list it.
 *
 * @param {Array<Block>} blocks
 * @param {Block} activity
 * @returns {LaneTarget | null}
 */
export function listedLaneAt(blocks, activity)
{
	const centre = laneTargetAt(blocks, rectOf(activity));
	const pool = centre ? blocks.find((block) => block.id === centre.blockId) : null;
	const index = pool ? listedLaneIndex(pool, blocks, activity) : null;

	return index === null ? null : laneTarget(pool, index);
}

/**
 * @param {Array<Block>} blocks
 * @param {BlockId} activityId
 * @returns {LaneTarget | null}
 */
export function listedLaneOf(blocks, activityId)
{
	for (const pool of blocks.filter((block) => isPool(block)))
	{
		const index = (pool.node?.poolLanes ?? []).findIndex((lane) => listedIds(lane)?.includes(activityId));
		if (index !== -1)
		{
			return laneTarget(pool, index);
		}
	}

	return null;
}

/**
 * @param {PoolLaneModel} lane
 * @param {BlockId} activityId
 * @param {boolean} isTarget
 * @returns {PoolLaneModel}
 */
function laneWithMembership(lane, activityId, isTarget)
{
	const ids = wellFormedIds(lane);
	if (ids === null)
	{
		return lane;
	}

	if (isTarget)
	{
		return ids.includes(activityId) ? lane : { ...lane, activityIds: [...ids, activityId] };
	}

	return ids.includes(activityId) ? { ...lane, activityIds: ids.filter((id) => id !== activityId) } : lane;
}

/**
 * @param {Block} pool
 * @param {BlockId} activityId
 * @returns {boolean}
 */
function hasRecordOf(pool, activityId)
{
	return (pool.node?.poolLanes ?? []).some((lane) => wellFormedIds(lane)?.includes(activityId));
}

/**
 * Copies of the pools whose lane lists change when the activity ends up in `target`, or outside any.
 *
 * A list of a malformed shape is never rewritten, so nothing is written into its lane: a record the pool
 * of that lane holds stays where it is, and a record of another pool is struck out.
 *
 * @param {Array<Block>} blocks
 * @param {BlockId} activityId
 * @param {LaneTarget | null} target
 * @returns {Array<Block>}
 */
export function laneMembershipChanges(blocks, activityId, target)
{
	const targetPool = target ? blocks.find((block) => block.id === target.blockId) : null;
	if (targetPool && wellFormedIds(targetPool.node.poolLanes[target.index]) === null)
	{
		const struckOut = laneMembershipChanges(blocks, activityId, null);

		return hasRecordOf(targetPool, activityId)
			? struckOut.filter((pool) => pool.id !== targetPool.id)
			: struckOut
		;
	}

	const changes = [];

	for (const pool of blocks.filter((block) => isPool(block)))
	{
		const lanes = pool.node?.poolLanes ?? [];
		const nextLanes = lanes.map((lane, index) => laneWithMembership(
			lane,
			activityId,
			target?.blockId === pool.id && target.index === index,
		));

		if (nextLanes.some((lane, index) => lane !== lanes[index]))
		{
			changes.push({ ...pool, node: { ...pool.node, poolLanes: nextLanes } });
		}
	}

	return changes;
}

/**
 * @param {?Array<BlockId>} ids
 * @param {Array<BlockId>} nextIds
 * @returns {boolean}
 */
function sameIds(ids, nextIds)
{
	return Array.isArray(ids) && ids.length === nextIds.length && ids.every((id, index) => id === nextIds[index]);
}

/**
 * The pool with the lanes carrying `nextIds`, or the pool itself when no list changes. A malformed list
 * is kept, a lane without a list gets one only when something is written into it.
 *
 * @param {Block} pool
 * @param {Array<Array<BlockId>>} nextIds
 * @returns {Block}
 */
function poolWithLaneIds(pool, nextIds)
{
	const lanes = pool.node.poolLanes;
	const nextLanes = lanes.map((lane, index) => {
		const ids = nextIds[index];
		if (wellFormedIds(lane) === null || (lane.activityIds === undefined && ids.length === 0))
		{
			return lane;
		}

		return sameIds(lane.activityIds, ids) ? lane : { ...lane, activityIds: ids };
	});

	if (nextLanes.every((lane, index) => lane === lanes[index]))
	{
		return pool;
	}

	return { ...pool, node: { ...pool.node, poolLanes: nextLanes } };
}

/**
 * @param {Array<Block>} blocks
 * @param {function(Block): Block} rewrite
 * @returns {Array<Block>}
 */
function withRewrittenPools(blocks, rewrite)
{
	let changed = false;
	const nextBlocks = blocks.map((block) => {
		if (!isPool(block) || laneCount(block) === 0)
		{
			return block;
		}

		const nextBlock = rewrite(block);
		changed = changed || nextBlock !== block;

		return nextBlock;
	});

	return changed ? nextBlocks : blocks;
}

/**
 * Where each id listed in the pool goes: the lane of its centre, or the lane it is listed in when the
 * centre stands in a lane with a malformed list; null for an id that is not listed in the pool.
 *
 * @param {Block} pool
 * @param {Array<Block>} blocks
 * @param {Map<BlockId, Block>} blocksById
 * @returns {Map<BlockId, number | null>}
 */
function reconciledLaneIndexes(pool, blocks, blocksById)
{
	const lanes = pool.node.poolLanes;
	const indexes = new Map();

	for (const id of lanes.flatMap((lane) => wellFormedIds(lane) ?? []))
	{
		if (indexes.has(id))
		{
			continue;
		}

		const activity = blocksById.get(id);
		const listedIndex = activity ? listedLaneIndex(pool, blocks, activity) : null;
		if (listedIndex === null)
		{
			indexes.set(id, null);
			continue;
		}

		const centreIndex = laneTargetAt(blocks, rectOf(activity)).index;
		indexes.set(id, wellFormedIds(lanes[centreIndex]) === null ? listedIndex : centreIndex);
	}

	return indexes;
}

/**
 * Brings the lists of the pools in line with where their listed activities stand: a record moves to the
 * lane of its centre, repeats go, dead ids, blocks that are not activities and activities standing outside
 * the pool are struck out. Nothing gets listed that was not listed in the pool before.
 *
 * @param {Array<Block>} blocks
 * @param {Set<BlockId>} [poolIds] the pools to reconcile, all of them when omitted
 * @returns {Array<Block>} the very same array when no list changes
 */
export function reconcileLaneLists(blocks, poolIds)
{
	const blocksById = new Map(blocks.map((block) => [block.id, block]));

	return withRewrittenPools(blocks, (pool) => {
		if (poolIds && !poolIds.has(pool.id))
		{
			return pool;
		}

		const indexes = reconciledLaneIndexes(pool, blocks, blocksById);
		const nextIds = pool.node.poolLanes.map((lane, index) => {
			const ids = wellFormedIds(lane) ?? [];
			const kept = ids.filter((id) => indexes.get(id) === index);
			const incoming = [...indexes.keys()].filter((id) => indexes.get(id) === index && !ids.includes(id));

			return [...new Set([...kept, ...incoming])];
		});

		return poolWithLaneIds(pool, nextIds);
	});
}

/**
 * Rebuilds the lists of the pools of a fragment: the ids the fragment came with are dropped, and every
 * activity of the fragment standing in one of its pools is listed in the lane of its centre.
 *
 * @param {Array<Block>} blocks the fragment
 * @returns {Array<Block>} the very same array when no list changes
 */
export function fragmentLaneLists(blocks)
{
	return withRewrittenPools(blocks, (pool) => {
		const nextIds = pool.node.poolLanes.map(() => []);

		for (const block of blocks)
		{
			const target = isLaneActivity(block) ? laneTargetAt(blocks, rectOf(block)) : null;
			if (target?.blockId === pool.id)
			{
				nextIds[target.index].push(block.id);
			}
		}

		return poolWithLaneIds(pool, nextIds);
	});
}

/**
 * @typedef {{ activityId: BlockId, before: LaneTarget | null, target: LaneTarget | null }} LaneMove
 * @typedef {{ position: { x: number, y: number }, dimensions: { width: number, height: number } }} GestureStart
 */

/**
 * @param {Block} block
 * @param {GestureStart} start
 * @returns {boolean}
 */
function hasShifted(block, start)
{
	return block.position.x !== start.position?.x
		|| block.position.y !== start.position?.y
		|| block.dimensions.width !== start.dimensions?.width
		|| block.dimensions.height !== start.dimensions?.height
	;
}

/**
 * @param {LaneTarget | null} lane
 * @param {LaneTarget | null} otherLane
 * @returns {boolean}
 */
function isSameLane(lane, otherLane)
{
	return lane?.blockId === otherLane?.blockId && lane?.index === otherLane?.index;
}

/**
 * Where a moved activity of a group goes among the pools that stayed put. Without the right to write the
 * activity only follows its centre within the pool it is listed in.
 *
 * @param {Array<Block>} immobileBlocks
 * @param {Block} activity
 * @param {LaneTarget | null} listed
 * @param {boolean} canWrite
 * @returns {LaneTarget | null}
 */
function groupTargetOf(immobileBlocks, activity, listed, canWrite)
{
	const target = laneTargetAt(immobileBlocks, rectOf(activity));

	return target !== null && (canWrite || listed?.blockId === target.blockId) ? target : null;
}

/**
 * The blocks as the gesture found them: the participants back where they stood when it opened.
 *
 * @param {Array<Block>} blocks
 * @param {Map<BlockId, GestureStart>} before
 * @returns {Array<Block>}
 */
function blocksAtStart(blocks, before)
{
	return blocks.map((block) => {
		const start = before.get(block.id);

		return start ? { ...block, position: { ...start.position }, dimensions: { ...start.dimensions } } : block;
	});
}

/**
 * @param {Array<Block>} blocks
 * @param {Array<Block>} changedPools
 * @returns {Array<Block>}
 */
function withReplacedPools(blocks, changedPools)
{
	const changedById = new Map(changedPools.map((pool) => [pool.id, pool]));

	return blocks.map((block) => changedById.get(block.id) ?? block);
}

/**
 * The lane lists once a gesture is over. Pools of the gesture that moved or changed size are reconciled.
 * With several participants every moved activity that does not ride along with a moved pool listing it
 * is listed by its centre among the pools that stayed put, or struck out when the centre is outside
 * them: a moved pool does not take in what it was dragged over.
 *
 * Without the right to write nothing gets listed anew, only the clean-up is done: a record follows its
 * centre within its pool or is struck out. `moves` hold the records the group write changed, to be
 * announced; the reconciliation and the clean-up without the right to write are not announced.
 *
 * @param {Array<Block>} blocks where the gesture left the participants
 * @param {Map<BlockId, GestureStart>} before the participants as the gesture opened
 * @param {boolean} canWrite
 * @returns {{ blocks: Array<Block>, moves: Array<LaneMove> }} the very same array when no list changes
 */
export function gestureMembershipChanges(blocks, before, canWrite)
{
	const shifted = blocks.filter((block) => before.has(block.id) && hasShifted(block, before.get(block.id)));
	const shiftedPools = shifted.filter((block) => isPool(block));
	const shiftedPoolIds = new Set(shiftedPools.map((pool) => pool.id));
	const moves = [];
	let nextBlocks = blocks;

	if (before.size > 1)
	{
		const immobileBlocks = blocks.filter((block) => !shiftedPoolIds.has(block.id));
		const ridesWithPool = (activity) => shiftedPools.some((pool) => listedLaneIndex(pool, blocks, activity) !== null);
		const startBlocks = blocksAtStart(blocks, before);
		const startById = new Map(startBlocks.map((block) => [block.id, block]));

		for (const activity of shifted.filter((block) => isLaneActivity(block) && !ridesWithPool(block)))
		{
			const listed = listedLaneOf(nextBlocks, activity.id);
			const target = groupTargetOf(immobileBlocks, activity, listed, canWrite);
			const changes = laneMembershipChanges(nextBlocks, activity.id, target);
			if (changes.length === 0)
			{
				continue;
			}

			nextBlocks = withReplacedPools(nextBlocks, changes);
			// A stale record of a pool the activity did not stand in is no lane it was taken out of.
			const listedAtStart = listedLaneAt(startBlocks, startById.get(activity.id));
			const after = listedLaneOf(nextBlocks, activity.id);
			if (canWrite && !isSameLane(listedAtStart, after))
			{
				moves.push({ activityId: activity.id, before: listedAtStart, target: after });
			}
		}
	}

	return {
		blocks: shiftedPoolIds.size > 0 ? reconcileLaneLists(nextBlocks, shiftedPoolIds) : nextBlocks,
		moves,
	};
}

/**
 * The lanes the activities of a group land in, each once, in the order of the rects.
 *
 * @param {Array<Block>} immobilePools the pools that stay put during the gesture
 * @param {Array<ActivityRect>} rects where the activities of the group are
 * @returns {Array<LaneTarget>}
 */
export function groupDropTargets(immobilePools, rects)
{
	const targets = [];

	for (const rect of rects)
	{
		const target = laneTargetAt(immobilePools, rect);
		if (target !== null && !targets.some((known) => isSameLane(known, target)))
		{
			targets.push(target);
		}
	}

	return targets;
}
