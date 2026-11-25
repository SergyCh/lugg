<?php

declare(strict_types=1);

namespace Bitrix\BizprocDesigner\Infrastructure\Rest\Controller;

use Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Service\AgentConnectInstructionService;
use Bitrix\Rest\V3\Exception\EntityNotFoundException;
use Bitrix\Rest\V3\Interaction\Response\ArrayResponse;

/**
 * REST V3 controller for agent connection.
 *
 * bizprocdesigner.agent.connect - returns a self-contained markdown brief for an external coding agent.
 */
final class Agent extends AbstractAgentRestController
{
	/**
	 * Returns a markdown instruction brief that an external AI agent can use
	 * to understand and edit the given workflow template via the REST API.
	 *
	 * @restMethod bizprocdesigner.agent.connect
	 * @throws EntityNotFoundException
	 */
	public function connectAction(int $templateId): ArrayResponse
	{
		$identifier = $this->resolveAndAuthorize($templateId);

		$instruction = (new AgentConnectInstructionService())->build($identifier);

		return new ArrayResponse([
			'templateId' => $identifier->templateId,
			'instruction' => $instruction,
		]);
	}
}
