<?php

namespace Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Entity;

use Bitrix\Main\Type\Contract\Arrayable;

final class AgentBlock implements Arrayable
{
	public function __construct(
		public readonly string $type,
		public readonly string $title,
		public readonly string $id,
		public readonly AgentSettingCollection $settings,
		public readonly ?string $description = null,
		public readonly ?string $presetId = null,
		/** Nested rules projection (DTO-01) for complex nodes; null for simple/operator nodes */
		public readonly ?AgentComplexRules $rules = null,
		/**
		 * Read-only projection of the block's output (return) properties, shape
		 * `[{id, name, type, multiple, default}]`. Emitted only on the reverse path (`template.get`) so the
		 * agent can build `{=<blockId>:<outputProperty>}` references - e.g. a complex sub-action `document`
		 * pointing at a source trigger's `ReturnDocument`. Empty for blocks that expose no outputs.
		 *
		 * Not consumed on the forward path (draft.push): {@see \Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Validator\AgentBlockValidator}
		 * never reads it, so a naive re-send of the reverse output ignores the field.
		 *
		 * @var list<array{id: string, name: string, type: string, multiple: bool, default: mixed}>
		 */
		public readonly array $returnProperties = [],
	) {}

	public function toArray(): array
	{
		$array = [
			'type' => $this->type,
			'title' => $this->title,
			'id' => $this->id,
			'settings' => $this->settings->toArray(),
			'description' => $this->description,
			'presetId' => $this->presetId,
		];

		if ($this->rules !== null)
		{
			$array['rules'] = $this->rules->toArray();
		}

		if ($this->returnProperties !== [])
		{
			$array['returnProperties'] = $this->returnProperties;
		}

		return $array;
	}
}