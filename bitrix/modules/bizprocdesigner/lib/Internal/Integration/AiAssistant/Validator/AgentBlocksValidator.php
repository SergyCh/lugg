<?php

namespace Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Validator;

use Bitrix\BizprocDesigner\Internal\Entity\DocumentDescription;
use Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Cache\BlockDescriptionCache;
use Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Entity\AgentBlockCollection;
use Bitrix\Main\Error;
use Bitrix\Main\Result;

final class AgentBlocksValidator
{
	/**
	 * Server-side DoS guard: the largest number of blocks the topology/layout engine will process in a
	 * single save. Layout is polynomial in the block count (see TopologyLayoutEngine), so an unbounded
	 * array from an authenticated client is a resource-exhaustion vector. This constant is the single
	 * source of truth for the bound the Marta tool schema also advertises via maxItems
	 * ({@see \Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Tool\SaveWorkflowTool::getInputSchema()}):
	 * enforced here so both the REST and the Marta path are guarded, not only the schema-validated Marta
	 * path. Generous upper bound that never clips a legitimate workflow, not a business limit.
	 */
	public const MAX_BLOCKS = 256;

	private readonly AgentBlockValidator $blockValidator;

	private AgentBlockCollection $validBlocks;

	/**
	 * @var list<string>
	 */
	private array $blockIds = [];

	/**
	 * @var array<string, array{input: list<string>, output: list<string>, dynamic?: bool}>
	 *      Known ports per block id. Complex nodes carry `dynamic: true` - their port set is projected
	 *      exhaustively from their own rules, so an unknown port is an error even when a direction is
	 *      empty (no "unknown ports -> skip check" bypass in the connections validator).
	 */
	private array $blockPortsMap = [];

	/**
	 * @var array<string, list<string>> loop-back input port ids per block id (loop nodes only)
	 */
	private array $blockLoopbackInputPortsMap = [];

	public function __construct(
		?AgentBlockValidator $blockValidator = null,
	)
	{
		$this->validBlocks = new AgentBlockCollection();
		$this->blockValidator = $blockValidator ?? new AgentBlockValidator(new BlockDescriptionCache());
	}

	public function validate(mixed $blocks, DocumentDescription $documentType, string $path = ''): Result
	{
		$this->blockIds = [];
		$this->blockPortsMap = [];
		$this->blockLoopbackInputPortsMap = [];
		$this->validBlocks = new AgentBlockCollection();

		if (!is_array($blocks))
		{
			return (new Result())->addError(new Error('blocks should be array'));
		}

		if (empty($blocks))
		{
			return (new Result())->addError(new Error('blocks should be not empty array'));
		}

		if (count($blocks) > self::MAX_BLOCKS)
		{
			return (new Result())->addError(
				new Error('blocks should contain at most ' . self::MAX_BLOCKS . ' items'),
			);
		}

		$result = new Result();
		foreach ($blocks as $key => $block)
		{
			$blockValidateResult = $this->blockValidator->validate(
				block: $block,
				documentType: $documentType,
				blackListIds: $this->blockIds,
				path: "{$path}.{$key}",
			);
			$result->addErrors($blockValidateResult->getErrors());
			if ($blockValidateResult->isSuccess())
			{
				$validBlock = $this->blockValidator->getValidBlock();
				$this->validBlocks->add($validBlock);

				$blockDetail = $this->blockValidator->getValidBlockDetail();
				if ($validBlock !== null && $blockDetail !== null)
				{
					if ($validBlock->rules !== null)
					{
						// Complex node: ports are projected from the block's own rules (dynamic), not from
						// the static catalog topology. Marked `dynamic` so the connections validator does not
						// fall back to its "unknown ports -> skip check" bypass and let the agent reference a
						// non-existent dynamic port. Complex nodes have no loop-back inputs.
						$this->blockPortsMap[$validBlock->id] = [
							'input' => $validBlock->rules->getInputPortIds(),
							'output' => $validBlock->rules->getOutputPortIds(),
							'dynamic' => true,
						];
					}
					else
					{
						$this->blockPortsMap[$validBlock->id] = $blockDetail->getPortIds();

						$loopbackInputPorts = $blockDetail->getLoopbackInputPortIds();
						if (!empty($loopbackInputPorts))
						{
							$this->blockLoopbackInputPortsMap[$validBlock->id] = $loopbackInputPorts;
						}
					}
				}
			}
			if ($this->blockValidator->getId() !== null)
			{
				$this->blockIds[] = $this->blockValidator->getId();
			}
		}

		return $result;
	}

	public function getValidBlocks(): AgentBlockCollection
	{
		return $this->validBlocks;
	}

	/**
	 * @return list<string>
	 */
	public function getBlockIds(): array
	{
		return $this->blockIds;
	}

	/**
	 * @return array<string, array{input: list<string>, output: list<string>, dynamic?: bool}>
	 */
	public function getBlockPortsMap(): array
	{
		return $this->blockPortsMap;
	}

	/**
	 * @return array<string, list<string>> loop-back input port ids per block id (loop nodes only)
	 */
	public function getBlockLoopbackInputPortsMap(): array
	{
		return $this->blockLoopbackInputPortsMap;
	}
}