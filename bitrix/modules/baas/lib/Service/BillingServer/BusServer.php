<?php

namespace Bitrix\Baas\Service\BillingServer;

use Bitrix\Main;
use Bitrix\Bitrix24;
use Bitrix\Baas;

final class BusServer extends Server
{
	protected Main\License $license;

	public function __construct()
	{
		$this->license = new Main\License();
	}

	public function getId(): string
	{
		return 'bitrix24proxy';
	}

	public function isEnabled(): bool
	{
		return false;
	}

	protected function getLicense(): Bitrix24\License | Main\License
	{
		return $this->license;
	}

	public function getBillingData(): Baas\Service\BillingServer\Result | Main\Result
	{
		return new Main\Result();
	}
}
