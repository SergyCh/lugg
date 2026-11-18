<?php

namespace Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Validator;

use Bitrix\BizprocDesigner\Internal\Entity\AgentPortDefault;
use Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Entity\AgentConnection;
use Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Entity\AgentConnectionCollection;
use Bitrix\Main\Error;
use Bitrix\Main\Result;

final class AgentConnectionsValidator
{
	/**
	 * Server-side DoS guard: the largest number of connections processed in a single save. Connection
	 * count drives the same polynomial layout work as blocks, so it is bounded server-side too. Kept at
	 * twice the block bound to allow branching/loops on a maximal graph without clipping. This constant is
	 * the single source of truth for the maxItems the Marta tool schema also advertises
	 * ({@see \Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Tool\SaveWorkflowTool::getInputSchema()}):
	 * enforced here so the REST path is guarded as well, not only the schema-validated Marta path.
	 */
	public const MAX_CONNECTIONS = 512;

	private AgentConnectionCollection $validConnections;

	public function __construct()
	{
		$this->validConnections = new AgentConnectionCollection();
	}

	/**
	 * @param array<string, array{input?: list<string>, output?: list<string>, dynamic?: bool}> $blockPortsMap
	 *        known ports per block id; used to validate that a connection references an existing port.
	 *        Empty map (or an unknown block / empty direction) disables the existence check for that port,
	 *        UNLESS the block is marked `dynamic` (complex node): its port set is projected exhaustively
	 *        from its own rules, so an empty direction means the port does not exist and is an error.
	 * @param array<string, list<string>> $blockLoopbackInputPortsMap
	 *        loop-back input port ids per loop block id (e.g. ForEach:i1). A loop node listed here must
	 *        have its body closed back into a loop-back port; an unclosed loop is a diagnosable error.
	 *        Only loop nodes with a loop-back *input* are listed (ForEach); While has none and is absent
	 *        here by design - see {@see self::validateLoopClosure()}.
	 */
	public function validate(
		mixed $connections,
		array $blockIds = [],
		string $path = '',
		array $blockPortsMap = [],
		array $blockLoopbackInputPortsMap = [],
	): Result
	{
		$this->validConnections = new AgentConnectionCollection();

		if (!is_array($connections))
		{
			return (new Result())->addError(new Error("{$path} should be array"));
		}

		if (count($connections) > self::MAX_CONNECTIONS)
		{
			return (new Result())->addError(
				new Error("{$path} should contain at most " . self::MAX_CONNECTIONS . ' items'),
			);
		}

		if (empty($connections) && count($blockIds) > 1)
		{
			return (new Result())->addError(new Error("{$path} should be not empty array"));
		}

		$result = new Result();
		foreach ($connections as $key => $connection)
		{
			$connectionValidateResult = $this->validateConnection(
				connection: $connection,
				path: "{$path}.{$key}",
				blockIds: $blockIds,
				blockPortsMap: $blockPortsMap,
			);
			$result->addErrors($connectionValidateResult->getErrors());
		}

		$result->addErrors(
			$this->validateLoopClosure(
				connections: $connections,
				blockLoopbackInputPortsMap: $blockLoopbackInputPortsMap,
				path: $path,
			)->getErrors(),
		);

		return $result;
	}

	/**
	 * Validates that every loop node closes its body back into a loop-back input port.
	 *
	 * A loop node with a dedicated loop-back input (ForEach:i1, title "->>") must have the tail of its
	 * loop body return into that input; the ordinary entry input (i0) is not a valid body return. If such
	 * a loop node has a loop-back port but no connection targets it, the loop is left open and the topology
	 * is silently lost downstream - so it is reported as an error rather than accepted.
	 *
	 * Intentional asymmetry: this check is input-based, so it only covers loop nodes that expose a
	 * loop-back *input* - i.e. ForEach. While has no separate loop-back input: its loop-back is expressed
	 * on the output side (o0, title "->>") and the body closes back into the ordinary entry input i0.
	 * For While, {@see BlockTypeDetail::getLoopbackInputPortIds()} returns [], so $blockLoopbackInputPortsMap
	 * carries no entry for it and this validation does not apply. This is a deliberate limitation of the
	 * input-based guard, not a topology defect: the While topology is correct and the converter still wires
	 * its explicit ports; an unclosed While simply passes without a diagnostic. Output-loop-back (While)
	 * validation is intentionally not implemented here.
	 *
	 * @param array<string, list<string>> $blockLoopbackInputPortsMap
	 */
	private function validateLoopClosure(
		array $connections,
		array $blockLoopbackInputPortsMap,
		string $path,
	): Result
	{
		$result = new Result();
		if (empty($blockLoopbackInputPortsMap))
		{
			return $result;
		}

		$closedPortsByBlock = [];
		foreach ($connections as $connection)
		{
			if (!is_array($connection))
			{
				continue;
			}

			$targetBlockId = $connection['destinationBlockId'] ?? null;
			$targetPortId = $connection['targetPortId'] ?? null;
			if (!is_string($targetBlockId) || !is_string($targetPortId))
			{
				continue;
			}

			$closedPortsByBlock[$targetBlockId][$targetPortId] = true;
		}

		foreach ($blockLoopbackInputPortsMap as $blockId => $loopbackPorts)
		{
			$isClosed = false;
			foreach ($loopbackPorts as $loopbackPort)
			{
				if (isset($closedPortsByBlock[$blockId][$loopbackPort]))
				{
					$isClosed = true;
					break;
				}
			}

			if (!$isClosed)
			{
				$result->addError(new Error(
					"{$path} loop block '{$blockId}' body is not closed back into its loop-back port ("
					. implode(', ', $loopbackPorts)
					. ')',
				));
			}
		}

		return $result;
	}

	private function validateConnection(
		mixed $connection,
		string $path,
		array $blockIds,
		array $blockPortsMap,
	): Result
	{
		if (!is_array($connection))
		{
			return (new Result())->addError(new Error("$path should be object"));
		}

		$result = new Result();

		$destinationBlockId = $connection['destinationBlockId'] ?? null;
		$destinationValidateResult = $this->validateConnectionBlockId(
			id: $destinationBlockId,
			path: "{$path}.destinationBlockId",
			blockIds: $blockIds,
		);
		$result->addErrors($destinationValidateResult->getErrors());

		$sourceBlockId = $connection['sourceBlockId'] ?? null;
		$sourceValidateResult = $this->validateConnectionBlockId(
			id: $sourceBlockId,
			path: "{$path}.sourceBlockId",
			blockIds: $blockIds,
		);
		$result->addErrors($sourceValidateResult->getErrors());

		$sourcePortId = $connection['sourcePortId'] ?? null;
		$result->addErrors(
			$this->validateConnectionPort(
				portId: $sourcePortId,
				blockId: $sourceBlockId,
				direction: 'output',
				path: "{$path}.sourcePortId",
				blockPortsMap: $blockPortsMap,
			)->getErrors(),
		);

		$targetPortId = $connection['targetPortId'] ?? null;
		$result->addErrors(
			$this->validateConnectionPort(
				portId: $targetPortId,
				blockId: $destinationBlockId,
				direction: 'input',
				path: "{$path}.targetPortId",
				blockPortsMap: $blockPortsMap,
			)->getErrors(),
		);

		if ($result->isSuccess())
		{
			$this->validConnections->add(
				new AgentConnection(
					destinationBlockId: $destinationBlockId,
					sourceBlockId: $sourceBlockId,
					sourcePortId: $sourcePortId,
					targetPortId: $targetPortId,
				),
			);
		}

		return $result;
	}

	/**
	 * Ports are optional. When present, a port id must be a non-empty string and, if the ports of the
	 * referenced block are known, must exist in the corresponding direction. A missing port defaults
	 * to o0/i0 downstream and is not an error - except for a complex (dynamic) node, whose exhaustive
	 * port set is projected from its own rules: if the default port is absent there, the portless link
	 * would materialize onto a non-existent port and is rejected.
	 */
	private function validateConnectionPort(
		mixed $portId,
		mixed $blockId,
		string $direction,
		string $path,
		array $blockPortsMap,
	): Result
	{
		if ($portId === null)
		{
			// A missing port defaults to o0/i0 downstream. For a complex node the port set is dynamic and
			// exhaustive (projected from its rules), so an absent default port means the portless link would
			// silently materialize onto a non-existent port - a dangling connection. Fail-closed here; every
			// other block keeps the backward-compatible pass-through for portless links.
			if (is_string($blockId) && $blockId !== '' && !empty($blockPortsMap[$blockId]['dynamic']))
			{
				$defaultPortId = $direction === 'output'
					? AgentPortDefault::SOURCE_PORT_ID
					: AgentPortDefault::TARGET_PORT_ID;

				if (!in_array($defaultPortId, $blockPortsMap[$blockId][$direction] ?? [], true))
				{
					return (new Result())->addError(new Error(
						"{$path} omits the port and defaults to '{$defaultPortId}', which does not exist on the complex node",
					));
				}
			}

			return new Result();
		}

		if (!is_string($portId) || $portId === '')
		{
			return (new Result())->addError(new Error("$path should be not empty string"));
		}

		if (!is_string($blockId) || $blockId === '')
		{
			return new Result();
		}

		$knownPorts = $blockPortsMap[$blockId][$direction] ?? [];
		if (empty($knownPorts))
		{
			// Complex nodes expose a dynamic, exhaustive port set derived from their own rules: an empty
			// direction means the node has no such port, so a referenced port cannot exist. For every other
			// block an empty/unknown map keeps the backward-compatible bypass (static topology unknown).
			if (!empty($blockPortsMap[$blockId]['dynamic']))
			{
				return (new Result())->addError(new Error("$path references a port that does not exist on the block"));
			}

			return new Result();
		}

		if (!in_array($portId, $knownPorts, true))
		{
			return (new Result())->addError(new Error("$path references a port that does not exist on the block"));
		}

		return new Result();
	}

	private function validateConnectionBlockId(mixed $id, string $path, array $blockIds): Result
	{
		if (!is_string($id) || $id === '')
		{
			return (new Result())->addError(new Error("$path should be not empty string"));
		}

		if (!in_array($id, $blockIds, true))
		{
			return (new Result())->addError(new Error("$path is incorrect block id"));
		}

		return new Result();
	}

	public function getValidConnections(): AgentConnectionCollection
	{
		return $this->validConnections;
	}
}
