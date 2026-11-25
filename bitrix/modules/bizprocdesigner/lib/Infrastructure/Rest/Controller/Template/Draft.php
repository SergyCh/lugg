<?php

declare(strict_types=1);

namespace Bitrix\BizprocDesigner\Infrastructure\Rest\Controller\Template;

use Bitrix\BizprocDesigner\Infrastructure\Rest\Controller\AbstractAgentRestController;
use Bitrix\BizprocDesigner\Infrastructure\Rest\Exception\AgentRestException;
use Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Result\AgentWorkflowValidationResult;
use Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Validator\SaveWorkflowValidator;
use Bitrix\BizprocDesigner\Internal\Service\Container;
use Bitrix\Bizproc\Api\Response\WorkflowTemplateService\SaveTemplateDraftResponse;
use Bitrix\Rest\V3\Interaction\Response\ArrayResponse;

/**
 * REST V3 controller for draft push operations on workflow templates.
 *
 * bizprocdesigner.template.draft.push - validate, persist draft and push it to the open editor.
 */
final class Draft extends AbstractAgentRestController
{
	/**
	 * Validates blocks and connections, saves a draft and pushes it live to the open editor.
	 * The user must click "Save" in the designer to publish.
	 *
	 * @restMethod bizprocdesigner.template.draft.push
	 */
	public function pushAction(int $templateId, array $blocks = [], array $connections = []): ArrayResponse
	{
		$identifier = $this->resolveAndAuthorize($templateId);
		$userId = $this->currentUserId();

		$validateResult = (new SaveWorkflowValidator(
			input: ['blocks' => $blocks, 'connections' => $connections],
			documentType: $identifier->documentDescription,
		))->validate();

		if (!$validateResult instanceof AgentWorkflowValidationResult)
		{
			return new ArrayResponse([
				'saved' => false,
				'errors' => self::mapValidationErrors($validateResult, $blocks),
			]);
		}

		$saveResult = Container::getAgentDraftService()->saveAndPush(
			identifier: $identifier,
			userId: $userId,
			blocks: $validateResult->blocks,
			connections: $validateResult->connections,
		);

		if (!$saveResult->isSuccess())
		{
			$firstErrorCode = ($saveResult->getErrors()[0] ?? null)?->getCode();
			throw new AgentRestException(
				implode('; ', $saveResult->getErrorMessages()),
				$firstErrorCode ? (string)$firstErrorCode : 'INTERNAL_ERROR',
			);
		}

		$draftId = $saveResult instanceof SaveTemplateDraftResponse ? $saveResult->getTemplateDraftId() : null;

		return new ArrayResponse([
			'saved' => true,
			'templateId' => $identifier->templateId,
			'draftId' => $draftId,
		]);
	}

}
