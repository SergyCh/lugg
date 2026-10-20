<?php

namespace Bitrix\Baas\Service\Action;

use \Bitrix\Baas;
use \Bitrix\Main;
use \Bitrix\Main\Localization\Loc;

class RefundAction extends ServiceAction
{
	protected string $consumptionId;
	private const LOCK_NAME = 'baas_release';
	private const LOCK_LIMIT = 15;

	public function __construct(Baas\Service $service, string $consumptionId)
	{
		parent::__construct($service);
		$this->consumptionId = $consumptionId;
	}

	public function run(): Main\Result
	{
		$connection = Main\Application::getConnection();
		$connection->lock(self::LOCK_NAME, self::LOCK_LIMIT);

		$result = new Main\Result;
		if (is_null($this->serviceData))
		{
			$result->addError(new Main\Error(Loc::getMessage('B_BAAS_SERVICE_IS_NOT_AVAILABLE'), 'serviceIsNotAvailable'));
		}
		else if (!$this->service->isRefundable())
		{
			$result->addError(new Main\Error(Loc::getMessage('B_BAAS_SERVICE_IS_NON_REFUNDABLE'), 'serviceIsNonRefundable'));
		}
		else if ($this->serviceData->getCurrentValue() >= $this->serviceData->getMaximalValue())
		{
			$result->addError(new Main\Error(Loc::getMessage('B_BAAS_SERVICE_IS_EXCEEDED'), 'serviceIsExceeded'));
		}
		else
		{
			$result = $this->serviceData->refund($this->consumptionId);
		}

		$connection->unlock(self::LOCK_NAME);

		return $result;
	}
}
