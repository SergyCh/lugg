<?php

namespace Bitrix\Baas\Service;

use \Bitrix\Main;
use \Bitrix\Baas;

class ConsumptionLogSender
{
	protected ?Baas\Service\BillingServer\Server $billingServer;
	protected ?Baas\Service\ConsumptionLog $consumptionLog;

	public function __construct(Baas\Service\BillingServer\Server $billingServer)
	{
		$this->billingServer = $billingServer;

		return $this;
	}

	public function setConsumptionLog(Baas\Service\ConsumptionLog $consumptionLog): static
	{
		$this->consumptionLog = $consumptionLog;

		return $this;
	}

	public function sendLog(): Main\Result
	{
		$consumptionLog = $this->consumptionLog;

		$syncId = time();
		if (($consumptionData = $consumptionLog->collectConsumptionData($syncId)) && !empty($consumptionData))
		{
			$result = $this->billingServer->sendLog($consumptionData);
			if ($result->isSuccess())
			{
				$consumptionLog->crossOutConsumptionData($syncId);
			}
		}
		else
		{
			$result = new Main\Result();
		}

		return $result;
	}
}
