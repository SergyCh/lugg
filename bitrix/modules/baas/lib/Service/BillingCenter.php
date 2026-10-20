<?php

namespace Bitrix\Baas\Service;

use Bitrix\Main;
use Bitrix\Baas;

class BillingCenter
{
	protected static BillingCenter $instance;
	protected ?BillingServer\Server $server;

	public function getServer(): ?Baas\Service\BillingServer\Server
	{
		if (!isset($this->server))
		{
			if (Main\Loader::includeModule('bitrix24'))
			{
				$this->server = new BillingServer\Bitrix24Server();
			}
			else
			{
				$this->server = null;
			}
		}

		return $this->server;
	}


	public static function getInstance(): static
	{
		static::$instance = static::$instance ?? new static();

		return static::$instance;
	}
}
