<?php

declare(strict_types=1);

namespace Bitrix\BizprocDesigner\Infrastructure\Rest\Controller;

use Bitrix\BizprocDesigner\Internal\Entity\DocumentDescription;
use Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Result\AgentWorkflowValidationResult;
use Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Service\AgentTokenGuard;
use Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Service\DocumentAccessService;
use Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Validator\SaveWorkflowValidator;
use Bitrix\BizprocDesigner\Internal\Service\Container;
use Bitrix\Bizproc\Api\Enum\Template\WorkflowTemplateType;
use Bitrix\Bizproc\Workflow\Template\Entity\WorkflowTemplateTable;
use Bitrix\Bizproc\Workflow\Template\WorkflowTemplateDraftTable;
use Bitrix\Rest\V3\Exception\AccessDeniedException;
use Bitrix\Rest\V3\Exception\EntityNotFoundException;
use Bitrix\Rest\V3\Interaction\Response\ArrayResponse;

/**
 * REST V3 controller for bizprocdesigner workflow templates.
 *
 * bizprocdesigner.template.list     - list accessible templates.
 * bizprocdesigner.template.get      - get the current graph of a specific template.
 * bizprocdesigner.template.validate - validate blocks and connections without saving.
 */
final class Template extends AbstractAgentRestController
{
	/**
	 * Returns accessible workflow templates for the current user.
	 *
	 * The agent token is bound to exactly one template, so the listing is scoped to that template:
	 * the invariant "one token per template" applies to the listing too. This action does not go
	 * through resolveAndAuthorize (it has no templateId), so the token binding is read here.
	 *
	 * @restMethod bizprocdesigner.template.list
	 * @throws AccessDeniedException
	 */
	public function listAction(string $moduleId = '', string $entity = ''): ArrayResponse
	{
		$userId = $this->currentUserId();

		$boundTemplateId = (new AgentTokenGuard())->getBoundTemplateId($this->getServer()?->getPasswordId());
		if ($boundTemplateId === null)
		{
			throw new AccessDeniedException();
		}

		$query = WorkflowTemplateTable::query()
			->whereNull('SYSTEM_CODE')
			->where('TYPE', WorkflowTemplateType::Nodes->value)
			->where('ID', $boundTemplateId)
			->setSelect(['ID', 'NAME', 'MODULE_ID', 'ENTITY', 'DOCUMENT_TYPE', 'MODIFIED'])
			->setOrder(['MODIFIED' => 'DESC'])
			->setLimit(50)
		;

		if ($moduleId !== '')
		{
			$query->where('MODULE_ID', $moduleId);
		}

		if ($entity !== '')
		{
			$query->where('ENTITY', $entity);
		}

		$accessService = new DocumentAccessService();
		$accessByDocumentType = [];
		$accessibleRows = [];
		foreach ($query->fetchAll() as $row)
		{
			$documentType = (string)$row['DOCUMENT_TYPE'];
			$accessKey = $row['MODULE_ID'] . '@' . $row['ENTITY'] . '@' . $documentType;
			if (!isset($accessByDocumentType[$accessKey]))
			{
				$accessByDocumentType[$accessKey] = $accessService->canCreate(
					$userId,
					new DocumentDescription(
						module: (string)$row['MODULE_ID'],
						entityType: (string)$row['ENTITY'],
						documentType: $documentType,
					),
				);
			}

			if ($accessByDocumentType[$accessKey])
			{
				$accessibleRows[] = $row;
			}
		}

		$templateIdsWithDraft = [];

		if ($accessibleRows !== [])
		{
			$draftRows = WorkflowTemplateDraftTable::query()
				->whereIn('TEMPLATE_ID', array_map(static fn(array $row): int => (int)$row['ID'], $accessibleRows))
				->where('USER_ID', $userId)
				->setSelect(['TEMPLATE_ID'])
				->fetchAll()
			;
			foreach ($draftRows as $draftRow)
			{
				$templateIdsWithDraft[(int)$draftRow['TEMPLATE_ID']] = true;
			}
		}

		$items = [];

		foreach ($accessibleRows as $row)
		{
			$templateId = (int)$row['ID'];
			$items[] = [
				'id' => $templateId,
				'name' => (string)$row['NAME'],
				'moduleId' => (string)$row['MODULE_ID'],
				'entity' => (string)$row['ENTITY'],
				'documentType' => (string)$row['DOCUMENT_TYPE'],
				'modified' => \CRestUtil::convertDateTime($row['MODIFIED']),
				'hasDraft' => isset($templateIdsWithDraft[$templateId]),
			];
		}

		return new ArrayResponse(['templates' => $items]);
	}

	/**
	 * Returns the current workflow graph (blocks and connections) for the given template.
	 *
	 * @restMethod bizprocdesigner.template.get
	 * @throws EntityNotFoundException
	 */
	public function getAction(int $templateId): ArrayResponse
	{
		$identifier = $this->resolveAndAuthorize($templateId);

		$agentTemplate = Container::getAgentWorkflowResolverService()->getAgentTemplate($identifier);
		if ($agentTemplate === null)
		{
			throw new EntityNotFoundException($templateId);
		}

		return new ArrayResponse([
			'templateId' => $identifier->templateId,
			'draftId' => $identifier->draftId,
			'documentType' => [
				'module' => $identifier->documentDescription->module,
				'entity' => $identifier->documentDescription->entityType,
				'documentType' => $identifier->documentDescription->documentType,
			],
			'template' => $agentTemplate->toArray(),
		]);
	}

	/**
	 * Validates the given blocks and connections without persisting anything.
	 *
	 * @restMethod bizprocdesigner.template.validate
	 * @throws EntityNotFoundException
	 */
	public function validateAction(int $templateId, array $blocks = [], array $connections = []): ArrayResponse
	{
		$identifier = $this->resolveAndAuthorize($templateId);

		$validateResult = (new SaveWorkflowValidator(
			input: ['blocks' => $blocks, 'connections' => $connections],
			documentType: $identifier->documentDescription,
		))->validate();

		if ($validateResult instanceof AgentWorkflowValidationResult)
		{
			return new ArrayResponse(['valid' => true, 'errors' => []]);
		}

		return new ArrayResponse([
			'valid' => false,
			'errors' => self::mapValidationErrors($validateResult, $blocks),
		]);
	}

}
