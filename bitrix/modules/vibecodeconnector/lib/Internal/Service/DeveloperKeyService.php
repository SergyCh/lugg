<?php

declare(strict_types=1);

namespace Bitrix\Vibecodeconnector\Internal\Service;

use Bitrix\Vibecodeconnector\Internal\Entity\DeveloperKey;
use Bitrix\Vibecodeconnector\Internal\Integration\Rest\DeveloperKeyIssuer;
use Bitrix\Vibecodeconnector\Internal\Service\Provisioning\EntryPoint;
use Bitrix\Vibecodeconnector\Internal\Service\Provisioning\VibeCodeAccessGuard;

final class DeveloperKeyService
{
	private const DEVELOPER_KEY_TITLE = 'Vibecode Integration';

	private readonly DeveloperKeyIssuer $issuer;

	public function __construct(
		EntryPoint $entryPoint,
		?DeveloperKeyIssuer $issuer = null,
		private readonly VibeCodeAccessGuard $accessGuard = new VibeCodeAccessGuard(),
	)
	{
		$this->issuer = $issuer ?? new DeveloperKeyIssuer($entryPoint);
	}

	public function issueFor(int $userId): DeveloperKey
	{
		$this->accessGuard->ensureAvailable();

		return $this->issuer->issue($userId, self::DEVELOPER_KEY_TITLE);
	}
}
