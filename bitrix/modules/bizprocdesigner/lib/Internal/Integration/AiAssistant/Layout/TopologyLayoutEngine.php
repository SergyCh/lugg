<?php

declare(strict_types=1);

namespace Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Layout;

use Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Entity\AgentBlockCollection;
use Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Entity\AgentConnectionCollection;
use SplQueue;

final class TopologyLayoutEngine
{
	private const START_X = 100;
	private const START_Y = 200;
	private const X_STEP = 400;
	private const Y_CHAIN_STEP = 500;
	private const Y_CHAIN_PADDING = 200;
	private const BRANCH_ROW_OFFSET = 200;

	/**
	 * @return array<string, array{x: int, y: int}>
	 */
	public function compute(
		AgentBlockCollection $blocks,
		AgentConnectionCollection $connections,
	): array
	{
		if (count($blocks) === 0)
		{
			return [];
		}

		[$blockIds, $successors, $predecessors] = $this->buildGraph($blocks, $connections);

		$roots = array_values(array_filter($blockIds, static fn(string $id) => empty($predecessors[$id])));
		if (empty($roots))
		{
			$roots = [$blockIds[0]];
		}

		$positions = [];
		$visited = [];
		$componentBaseY = self::START_Y;
		$maxY = self::START_Y;

		foreach ($roots as $root)
		{
			if (isset($visited[$root]))
			{
				continue;
			}

			$componentPositions = $this->layoutComponent(
				$root,
				$blockIds,
				$successors,
				$predecessors,
				$componentBaseY,
				$visited,
			);

			foreach ($componentPositions as $id => $pos)
			{
				$positions[$id] = $pos;
				if ($pos['y'] > $maxY)
				{
					$maxY = $pos['y'];
				}
			}

			$componentBaseY = max(
				$componentBaseY + self::Y_CHAIN_STEP,
				$maxY + self::Y_CHAIN_PADDING,
			);
		}

		foreach ($blockIds as $id)
		{
			if (isset($visited[$id]))
			{
				continue;
			}

			$positions[$id] = ['x' => self::START_X, 'y' => $componentBaseY];
			$visited[$id] = true;
			$maxY = max($maxY, $componentBaseY);
			$componentBaseY = max(
				$componentBaseY + self::Y_CHAIN_STEP,
				$maxY + self::Y_CHAIN_PADDING,
			);
		}

		return $positions;
	}

	/**
	 * @return array{0: list<string>, 1: array<string, list<string>>, 2: array<string, list<string>>}
	 */
	private function buildGraph(
		AgentBlockCollection $blocks,
		AgentConnectionCollection $connections,
	): array
	{
		$blockIds = [];
		$successors = [];
		$predecessors = [];

		foreach ($blocks as $block)
		{
			$blockIds[] = $block->id;
			$successors[$block->id] = [];
			$predecessors[$block->id] = [];
		}

		foreach ($connections as $connection)
		{
			$src = $connection->sourceBlockId;
			$dst = $connection->destinationBlockId;

			if (!array_key_exists($src, $successors) || !array_key_exists($dst, $predecessors))
			{
				continue;
			}

			$successors[$src][] = $dst;
			$predecessors[$dst][] = $src;
		}

		return [$blockIds, $successors, $predecessors];
	}

	/**
	 * @param list<string> $blockIds
	 * @param array<string, list<string>> $successors
	 * @param array<string, list<string>> $predecessors
	 * @param array<string, true> $visited
	 * @return array<string, array{x: int, y: int}>
	 */
	private function layoutComponent(
		string $root,
		array $blockIds,
		array $successors,
		array $predecessors,
		int $baseY,
		array &$visited,
	): array
	{
		$reachable = $this->findReachable($root, $successors, $visited);
		$pendingCount = $this->buildPendingCount($reachable, $predecessors);

		$placedDepth = [];
		$placedRow = [];
		$positions = [];

		/** @var SplQueue<array{0: string, 1: int, 2: int}> $queue */
		$queue = new SplQueue();
		$queue->enqueue([$root, 0, 0]);

		while (!$queue->isEmpty())
		{
			[$blockId, $depth, $row] = $queue->dequeue();

			if (isset($visited[$blockId]))
			{
				continue;
			}

			$visited[$blockId] = true;
			$placedDepth[$blockId] = $depth;
			$placedRow[$blockId] = $row;
			$positions[$blockId] = [
				'x' => self::START_X + $depth * self::X_STEP,
				'y' => $baseY + $row * self::BRANCH_ROW_OFFSET,
			];

			foreach ($successors[$blockId] as $childIndex => $childId)
			{
				if (isset($visited[$childId]) || !isset($reachable[$childId]))
				{
					continue;
				}

				$pendingCount[$childId]--;

				if ($pendingCount[$childId] !== 0)
				{
					continue;
				}

				if (count($predecessors[$childId]) > 1)
				{
					$queue->enqueue($this->resolveMergeNode(
						$childId,
						$blockIds,
						$predecessors[$childId],
						$placedDepth,
						$placedRow,
					));
				}
				else
				{
					$queue->enqueue([$childId, $depth + 1, $row + $childIndex]);
				}
			}
		}

		return $positions;
	}

	/**
	 * @param array<string, list<string>> $successors
	 * @param array<string, true> $visited
	 * @return array<string, true>
	 */
	private function findReachable(string $root, array $successors, array $visited): array
	{
		$reachable = [];
		$queue = [$root];

		while (!empty($queue))
		{
			$current = array_shift($queue);

			if (isset($reachable[$current]))
			{
				continue;
			}

			$reachable[$current] = true;

			foreach ($successors[$current] as $child)
			{
				if (!isset($reachable[$child]) && !isset($visited[$child]))
				{
					$queue[] = $child;
				}
			}
		}

		return $reachable;
	}

	/**
	 * @param array<string, true> $reachable
	 * @param array<string, list<string>> $predecessors
	 * @return array<string, int>
	 */
	private function buildPendingCount(array $reachable, array $predecessors): array
	{
		$pendingCount = [];

		foreach (array_keys($reachable) as $id)
		{
			$count = 0;
			foreach ($predecessors[$id] as $pred)
			{
				if (isset($reachable[$pred]))
				{
					$count++;
				}
			}
			$pendingCount[$id] = $count;
		}

		return $pendingCount;
	}

	/**
	 * @param list<string> $blockIds
	 * @param list<string> $nodePredecessors
	 * @param array<string, int> $placedDepth
	 * @param array<string, int> $placedRow
	 * @return array{0: string, 1: int, 2: int}
	 */
	private function resolveMergeNode(
		string $childId,
		array $blockIds,
		array $nodePredecessors,
		array $placedDepth,
		array $placedRow,
	): array
	{
		$predSet = array_flip($nodePredecessors);
		$maxDepth = 0;
		$firstRow = 0;
		$firstFound = false;

		foreach ($blockIds as $id)
		{
			if (!isset($predSet[$id]) || !isset($placedDepth[$id]))
			{
				continue;
			}

			if ($placedDepth[$id] > $maxDepth)
			{
				$maxDepth = $placedDepth[$id];
			}

			if (!$firstFound)
			{
				$firstRow = $placedRow[$id];
				$firstFound = true;
			}
		}

		return [$childId, $maxDepth + 1, $firstRow];
	}
}
