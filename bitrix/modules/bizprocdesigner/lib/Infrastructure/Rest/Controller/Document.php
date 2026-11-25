<?php

declare(strict_types=1);

namespace Bitrix\BizprocDesigner\Infrastructure\Rest\Controller;

use Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Service\DocumentFieldService;
use Bitrix\Main\Config\Configuration;
use Bitrix\Rest\V3\Exception\EntityNotFoundException;
use Bitrix\Rest\V3\Interaction\Response\ArrayResponse;

/**
 * REST V3 controller for bizprocdesigner document operations.
 *
 * bizprocdesigner.document.fields - returns document fields for the given workflow template.
 */
final class Document extends AbstractAgentRestController
{
	/**
	 * Returns document fields for the given workflow template.
	 * When search is provided and semantic search is configured, performs a semantic search.
	 *
	 * @restMethod bizprocdesigner.document.fields
	 * @throws EntityNotFoundException
	 */
	public function fieldsAction(int $templateId, string $search = ''): ArrayResponse
	{
		$identifier = $this->resolveAndAuthorize($templateId);
		$service = new DocumentFieldService();

		$semanticSearchUrl = Configuration::getValue('semantic_search')['url'] ?? null;

		if ($search !== '' && !empty($semanticSearchUrl))
		{
			$fields = $service->getFields($identifier->documentDescription, $search);
		}
		else
		{
			$fields = $service->getDocumentFieldsCollection($identifier->documentDescription);
		}

		return new ArrayResponse(['fields' => $fields ? $fields->toArray() : []]);
	}
}
