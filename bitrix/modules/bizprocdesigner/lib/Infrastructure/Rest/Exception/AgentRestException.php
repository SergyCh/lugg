<?php

declare(strict_types=1);

namespace Bitrix\BizprocDesigner\Infrastructure\Rest\Exception;

use Bitrix\Rest\V3\Exception\RestException;
use Bitrix\Rest\V3\Exception\SkipWriteToLogException;
use Throwable;

/**
 * Generic domain exception for agent REST endpoints.
 * Carries a plain-text detail message without requiring a phrase file.
 */
final class AgentRestException extends RestException implements SkipWriteToLogException
{
	public function __construct(
		private string $detail,
		protected $code = 'BIZPROCDESIGNER_AGENT_ERROR',
		?Throwable $previous = null,
	) {
		parent::__construct($previous);
	}

	public function getRegistryCode(): string
	{
		return $this->code;
	}

	protected function getMessagePhraseCode(): string
	{
		return '';
	}

	protected function getLocalMessage(string $languageCode): string
	{
		return $this->detail;
	}
}
