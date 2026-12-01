/**
 * What a pool actually holds, lane by lane: the activities listed in it and the ones standing in it.
 * Nothing here writes, reads the store or the DOM.
 */

import { isLaneActivity, laneTargetAt, listedLaneIndex } from './pool-lane-membership.ts';

/**
 * @typedef {{ laneId: string, index: number, listed: Array<BlockId>, standing: Array<BlockId> }} LaneComposition
 */

/**
 * Per lane, in lane order: `listed` - activities listed in the pool and assigned to this lane,
 * `standing` - activities whose centre stands in this lane, listed anywhere or nowhere.
 *
 * @param {Block} pool
 * @param {Array<Block>} blocks
 * @returns {Array<LaneComposition>}
 */
export function poolComposition(pool, blocks)
{
	const composition = (pool.node?.poolLanes ?? []).map((lane, index) => ({
		laneId: lane.id,
		index,
		listed: [],
		standing: [],
	}));

	for (const block of blocks)
	{
		if (block.id === pool.id || !isLaneActivity(block))
		{
			continue;
		}

		const target = laneTargetAt(blocks, { ...block.position, ...block.dimensions });
		if (target?.blockId !== pool.id)
		{
			continue;
		}

		composition[target.index].standing.push(block.id);

		const listedIndex = listedLaneIndex(pool, blocks, block);
		if (listedIndex !== null)
		{
			composition[listedIndex].listed.push(block.id);
		}
	}

	return composition;
}
