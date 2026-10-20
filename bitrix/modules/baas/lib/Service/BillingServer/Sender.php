<?php

namespace Bitrix\Baas\Service\BillingServer;

use Bitrix\Main;

class Sender extends Main\Service\MicroService\BaseSender
{
	protected string $url;

	public function setUrl(string $url): static
	{
		$this->url = $url;

		return $this;
	}

	protected function getServiceUrl(): string
	{
		if (!isset($this->url))
		{
			throw new Main\ArgumentNullException('url');
		}

		return $this->url;
	}

	public function sendLog(array $consumptionLog, string $languageId): Main\Result
	{
		$result = $this->performRequest("baascontroller.Service.logConsumption", [
			'consumedLog' => $consumptionLog,
			'languageId' => $languageId,
			'version' => 'v1'
		]);

		return $result;
	}

	public function requestBillingData(array $params): Main\Result
	{
		return $this->performRequest("baascontroller.Service.sync", $params + [
			'version' => 'v1'
		]);
	}
}
