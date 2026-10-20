<?php

declare(strict_types=1);

namespace Bitrix\Ai\Integration\Bizproc\Event;

use Bitrix\Ai\Integration\Bizproc\Event\Enum\ProcessedEvent;
use Bitrix\Ai\Integration\Bizproc\Event\Payload\AiListenerParameters;
use Bitrix\Bizproc\Public\Event\BaseListener;
use Bitrix\Bizproc\Public\Event\Payload\ListenerParameters;
use Bitrix\Bizproc\Result;
use Bitrix\Bizproc\Starter\Dto\DocumentDto;
use Bitrix\Bizproc\Starter\Event;
use Bitrix\Bizproc\Starter\Result\StartResult;
use Bitrix\Main\Engine\CurrentUser;
use Bitrix\Main\LoaderException;

final class Listener extends BaseListener
{
	private const AI_AGENT_START_TRIGGER = 'AiAgentStartTrigger';

	/**
	 * @param AiListenerParameters $parameters
	 *
	 * @return Result
	 * @throws LoaderException
	 */
	public function handleEvent(ListenerParameters $parameters): Result
	{
		$result = new Result();
		$event = $parameters->event;

		if (!$this->loadBizproc()
			|| $event->getName() !== ProcessedEvent::OnAiAgentStart->value)
		{
			return $result;
		}

		return $this->handleOnAiAgentStart($parameters);
	}

	public function getModuleId(): string
	{
		return 'ai';
	}

	/**
	 * @param Event $event
	 *
	 * @return StartResult
	 */
	public function handleOnAiAgentStart(AiListenerParameters $parameters): StartResult
	{
		$document = $this->resolveComplexDocumentId($this->getModuleId());
		$documentType = $this->resolveComplexDocumentType();
		$documentDto = new DocumentDto($document, $documentType);

		return $this->getStarterOnEvent()
			->addEvent(self::AI_AGENT_START_TRIGGER, [$documentDto], $parameters->toArray())
			->setTemplateIds([$parameters->templateId])
			->start()
		;
	}
}
