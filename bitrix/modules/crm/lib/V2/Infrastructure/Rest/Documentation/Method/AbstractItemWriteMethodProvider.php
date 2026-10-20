<?php

declare(strict_types=1);

namespace Bitrix\Crm\V2\Infrastructure\Rest\Documentation\Method;

use Bitrix\Crm\V2\Public\EntityType;
use Bitrix\Rest\V3\Documentation\MethodProvider;

abstract class AbstractItemWriteMethodProvider extends MethodProvider
{
	protected const ACTION_URI = '';
	protected const ENTITY_TYPE_ID = 0;
	protected const OPERATION = '';

	private array $documentation;

	public function __construct(string $language)
	{
		parent::__construct($language);
		$this->documentation = (new ItemWriteMethodSchemaBuilder($language))->build(
			static::ACTION_URI,
			EntityType::fromId(static::ENTITY_TYPE_ID),
			static::OPERATION,
		);
	}

	protected function getTags(): array
	{
		return $this->documentation['tags'];
	}

	protected function getRequestBody(): array
	{
		return $this->documentation['requestBody'];
	}

	protected function getResponses(): array
	{
		return $this->documentation['responses'];
	}

	protected function getTitle(): ?string
	{
		return $this->documentation['summary'] ?? null;
	}

	protected function getDescription(): ?string
	{
		return $this->documentation['description'] ?? null;
	}
}
