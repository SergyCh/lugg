<?php

declare(strict_types=1);

namespace Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Service;

use Bitrix\Rest\Internal\Entity\IncomingWebhook\IncomingWebhook;
use Bitrix\Rest\Internal\Entity\IncomingWebhook\WebhookType;
use Bitrix\Rest\Internal\Repository\IncomingWebhookRepository;

/**
 * Fresh, non-cacheable status check of the authorizing agent webhook token on every REST call.
 *
 * The rest auth chain caches token validity for up to a day, so a revoked or expired token can
 * still reach the controller. This guard re-reads the token directly from the rest Internal
 * repository (the only source that carries external attributes) and re-validates it against the
 * (owner, template) binding on each invocation, bypassing that cache.
 *
 * This is the single place in bizprocdesigner that reads the rest Internal webhook slice.
 */
final class AgentTokenGuard
{
	private const ATTR_OWNER = 'bizprocdesigner';
	private const ATTR_TEMPLATE_ID = 'template_id';
	private const ATTR_EXPIRE_AT = 'expire_at';

	private readonly IncomingWebhookRepository $repository;

	public function __construct(?IncomingWebhookRepository $repository = null)
	{
		$this->repository = $repository ?? new IncomingWebhookRepository();
	}

	/**
	 * Confirms that the token identified by $passwordId is our active System webhook whose
	 * external attributes bind it to $templateId and whose expiration is still in the future.
	 *
	 * Any failure (missing password id, unknown/inactive/non-System token, missing owner marker,
	 * mismatched or expired binding) means the caller must reject the request.
	 */
	public function isValidForTemplate(?string $passwordId, int $templateId): bool
	{
		$webhook = $this->resolveOwnedToken($passwordId);
		if ($webhook === null)
		{
			return false;
		}

		if ($webhook->getExternalAttribute(self::ATTR_TEMPLATE_ID)?->getValue() !== (string)$templateId)
		{
			return false;
		}

		return $this->isNotExpired($webhook);
	}

	/**
	 * Returns the template id the token identified by $passwordId is bound to, or null when the
	 * token is not our active, non-expired System webhook or carries no template binding.
	 *
	 * Used by endpoints that have no templateId of their own (e.g. template.list) to scope the
	 * response to exactly the bound template.
	 */
	public function getBoundTemplateId(?string $passwordId): ?int
	{
		$webhook = $this->resolveOwnedToken($passwordId);
		if ($webhook === null || !$this->isNotExpired($webhook))
		{
			return null;
		}

		$boundTemplateId = $webhook->getExternalAttribute(self::ATTR_TEMPLATE_ID)?->getValue();
		if ($boundTemplateId === null || $boundTemplateId === '')
		{
			return null;
		}

		return (int)$boundTemplateId;
	}

	/**
	 * Re-reads the token and confirms it is an active System webhook carrying our owner marker.
	 * Returns null when the token cannot be trusted as ours.
	 */
	private function resolveOwnedToken(?string $passwordId): ?IncomingWebhook
	{
		if ($passwordId === null || $passwordId === '')
		{
			return null;
		}

		$webhook = $this->repository->getById((int)$passwordId);
		if (
			$webhook === null
			|| !$webhook->isActive()
			|| $webhook->getType() !== WebhookType::System
			|| $webhook->getExternalAttribute(self::ATTR_OWNER)?->getValue() !== 'Y'
		)
		{
			return null;
		}

		return $webhook;
	}

	private function isNotExpired(IncomingWebhook $webhook): bool
	{
		$expireAt = $webhook->getExternalAttribute(self::ATTR_EXPIRE_AT)?->getValue();
		if ($expireAt === null || $expireAt === '')
		{
			return false;
		}

		return (int)$expireAt > time();
	}
}
