<?php

declare(strict_types=1);

namespace Bitrix\BizprocDesigner\Infrastructure\Rest\Controller;

use Bitrix\BizprocDesigner\Infrastructure\Rest\Controller\ActionFilter\AiAvailabilityFilter;
use Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Entity\WorkflowTemplateIdentifier;
use Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Service\AgentTokenGuard;
use Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Service\DocumentAccessService;
use Bitrix\BizprocDesigner\Internal\Service\Container;
use Bitrix\Main\Engine\CurrentUser;
use Bitrix\Main\Result;
use Bitrix\Rest\V3\Controller\RestController;
use Bitrix\Rest\V3\DefaultLanguage;
use Bitrix\Rest\V3\Exception\AccessDeniedException;
use Bitrix\Rest\V3\Exception\EntityNotFoundException;
use Bitrix\Rest\V3\Schema\Scope;

abstract class AbstractAgentRestController extends RestController
{
	protected function init(): void
	{
		parent::init();

		if (!isset($this->responseLanguage))
		{
			$this->setResponseLanguage(DefaultLanguage::get());
		}
		if (!isset($this->processedScope))
		{
			$this->setProcessedScope(new Scope('bizprocdesigner'));
		}
	}

	protected function getDefaultPreFilters(): array
	{
		return [
			...parent::getDefaultPreFilters(),
			new AiAvailabilityFilter(),
		];
	}

	/**
	 * Validates the authorizing token binding first, then resolves the template identifier and
	 * checks document access for the current user.
	 *
	 * The token binding is verified before any lookup so that a template the token is not bound to —
	 * whether it exists or not — is refused identically with AccessDenied. Otherwise a missing
	 * template would answer 404 and an existing but unbound one 403, and that difference would let a
	 * caller probe for the existence of foreign templates.
	 *
	 * @throws AccessDeniedException
	 * @throws EntityNotFoundException
	 */
	protected function resolveAndAuthorize(int $templateId): WorkflowTemplateIdentifier
	{
		$this->assertTokenValidForTemplate($templateId);

		$userId = (int)CurrentUser::get()->getId();

		$identifier = Container::getAgentWorkflowResolverService()->resolveByTemplateId($templateId, $userId);
		if ($identifier === null)
		{
			throw new EntityNotFoundException($templateId);
		}

		if (!(new DocumentAccessService())->canCreate($userId, $identifier->documentDescription))
		{
			throw new AccessDeniedException();
		}

		return $identifier;
	}

	/**
	 * Fresh, non-cacheable re-validation of the authorizing token against the requested template.
	 *
	 * The rest auth chain caches token validity for up to a day, so a revoked or expired token can
	 * pass the transport auth and still reach this controller. The refusal is therefore raised here
	 * (not as a 401 from rest): the token is re-read and checked on every call. This also closes a
	 * templateId query tampering by comparing the requested template against the token binding.
	 *
	 * @throws AccessDeniedException
	 */
	protected function assertTokenValidForTemplate(int $templateId): void
	{
		$passwordId = $this->getServer()?->getPasswordId();
		if (!(new AgentTokenGuard())->isValidForTemplate($passwordId, $templateId))
		{
			throw new AccessDeniedException();
		}
	}

	protected function currentUserId(): int
	{
		return (int)CurrentUser::get()->getId();
	}

	protected static function mapValidationErrors(Result $result, array $blocks): array
	{
		$errors = [];

		foreach ($result->getErrors() as $error)
		{
			$message = $error->getMessage();

			$blockId = null;
			if (preg_match('/^blocks\.(\d+)/', $message, $matches))
			{
				$block = $blocks[$matches[1]] ?? null;
				$id = is_array($block) ? ($block['id'] ?? null) : null;
				$blockId = is_scalar($id) ? (string)$id : null;
			}

			$errors[] = [
				'code' => $error->getCode() ? (string)$error->getCode() : null,
				'message' => $message,
				'blockId' => $blockId,
			];
		}

		return $errors;
	}
}
