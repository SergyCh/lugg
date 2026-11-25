<?php

declare(strict_types=1);

namespace Bitrix\BizprocDesigner\Infrastructure\Rest\Controller;

use Bitrix\BizprocDesigner\Infrastructure\Rest\Exception\AgentRestException;
use Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Result\BlockDescriptionResult;
use Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Result\BlockSettingsResult;
use Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Service\AgentBlockCatalogService;
use Bitrix\Main\LoaderException;
use Bitrix\Rest\V3\Exception\EntityNotFoundException;
use Bitrix\Rest\V3\Interaction\Response\ArrayResponse;

/**
 * REST V3 controller for the bizprocdesigner block catalog.
 *
 * bizprocdesigner.catalog.list - returns block types or settings for a specific block.
 */
final class Catalog extends AbstractAgentRestController
{
	/**
	 * Returns available block types for the given workflow template.
	 * When blockType is provided, returns the settings schema for that specific block.
	 *
	 * @restMethod bizprocdesigner.catalog.list
	 * @throws EntityNotFoundException
	 * @throws AgentRestException
	 * @throws LoaderException
	 */
	public function listAction(int $templateId, string $blockType = '', string $presetId = ''): ArrayResponse
	{
		$identifier = $this->resolveAndAuthorize($templateId);
		$service = new AgentBlockCatalogService();

		if ($blockType !== '')
		{
			$settingsResult = $service->getBlockSettings($identifier->documentDescription, $blockType, $presetId);

			if (!$settingsResult instanceof BlockSettingsResult)
			{
				throw new AgentRestException(
					implode('; ', $settingsResult->getErrorMessages()),
					'VALIDATION_FAILED',
				);
			}

			return new ArrayResponse([
				'blockType' => $blockType,
				'settings' => $settingsResult->blockDetail->toArray(),
			]);
		}

		$result = $service->getBlocksWithDescription($identifier->documentDescription);

		if (!$result instanceof BlockDescriptionResult)
		{
			throw new AgentRestException(implode('; ', $result->getErrorMessages()), 'INTERNAL_ERROR');
		}

		return new ArrayResponse(['blocks' => $result->blocks->toArray()]);
	}
}
