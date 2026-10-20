<?php

declare(strict_types=1);

namespace Bitrix\Crm\V2\Infrastructure\Rest\Documentation\Method;

use Bitrix\Crm\V2\Infrastructure\Rest\CustomController\Item\Item;
use Bitrix\Crm\V2\Infrastructure\Rest\Dto\Item\ItemDtoGenerator;
use Bitrix\Crm\V2\Internal\Integration\Rest\File\RestIntegrationFactory;
use Bitrix\Crm\V2\Internal\Service\Item\CustomFieldRegistry;
use Bitrix\Crm\V2\Public\EntityType;
use Bitrix\Rest\V3\Documentation\DocumentationManager;
use Bitrix\Rest\V3\Realisation\Dto\FileDto;
use Bitrix\Rest\V3\Realisation\Dto\UploadFileDto;
use Bitrix\Rest\V3\Dto\Generator;
use Bitrix\Rest\V3\Schema\MethodDescription;
use ReflectionClass;
use ReflectionMethod;

final class ItemWriteMethodSchemaBuilder
{
	public function __construct(
		private readonly string $language,
		private readonly ?RestIntegrationFactory $restIntegrationFactory = null,
		private readonly ?CustomFieldRegistry $customFieldRegistry = null,
	)
	{
	}

	public function build(string $actionUri, EntityType $entityType, string $operation): array
	{
		$methodDescription = new MethodDescription(
			module: 'crm',
			controllerFqcn: Item::class,
			method: $operation,
			dtoFqcn: Generator::generateByDto((new ItemDtoGenerator())->generate($entityType->getId())),
			scopes: [],
			actionUri: $actionUri,
		);
		$controller = new ReflectionClass($methodDescription->controllerFqcn);
		$method = $controller->getMethod($methodDescription->method . 'Action');
		$returnType = $method->getReturnType()?->getName();

		$documentationManager = new DocumentationManager($this->language);
		$getMethodData = new ReflectionMethod($documentationManager, 'getMethodData');
		$documentation = $getMethodData->invoke(
			$documentationManager,
			$method,
			$returnType,
			$methodDescription,
		);

		$fileDescriptors = array_filter(
			($this->customFieldRegistry ?? CustomFieldRegistry::getInstance())
				->getEntityDescriptorsMap($entityType),
			static fn($descriptor): bool => $descriptor->type === 'file',
		);
		if ($fileDescriptors === [])
		{
			return $documentation;
		}

		($this->restIntegrationFactory ?? new RestIntegrationFactory())->requireFileContract();
		$fileSchema = $this->buildFileInputSchema();
		$fields =& $documentation['requestBody']['content']['application/json']['schema']
			['properties']['fields']['properties'];
		foreach ($fileDescriptors as $descriptor)
		{
			if (!$descriptor->isMultiple)
			{
				$fields[$descriptor->name] = $fileSchema + ['nullable' => !$descriptor->isRequired];
				continue;
			}

			$itemSchema = $fileSchema;
			if ($operation === 'update')
			{
				$itemSchema = [
					'oneOf' => [
						['type' => 'integer', 'format' => 'int64', 'minimum' => 1],
						$fileSchema,
					],
				];
			}
			$fields[$descriptor->name] = [
				'type' => 'array',
				'items' => $itemSchema,
			];
			if ($descriptor->isRequired)
			{
				$fields[$descriptor->name]['minItems'] = 1;
			}
		}

		return $documentation;
	}

	private function buildFileInputSchema(): array
	{
		$fileDto = FileDto::create();
		$uploadDto = UploadFileDto::create();
		$fileFields = $fileDto->getFields();
		$uploadFields = $uploadDto->getFields();

		return [
			'type' => 'object',
			'additionalProperties' => false,
			'properties' => [
				'upload' => [
					'type' => 'object',
					'additionalProperties' => false,
					'properties' => [
						'name' => ['type' => $uploadFields['name']->getPropertyType()],
						'data' => ['type' => $uploadFields['data']->getPropertyType()],
					],
					'required' => ['name', 'data'],
				],
			],
			'required' => [$fileFields['upload']->getPropertyName()],
		];
	}
}
