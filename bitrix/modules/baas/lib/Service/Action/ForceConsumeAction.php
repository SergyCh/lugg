<?php

namespace Bitrix\Baas\Service\Action;

use \Bitrix\Baas;
use \Bitrix\Main;
use \Bitrix\Main\Localization\Loc;

class ForceConsumeAction extends ServiceAction
{
	protected int $units;
	private const LOCK_NAME = 'baas_consumption';
	private const LOCK_LIMIT = 15;

	public function __construct(Baas\Service $service, int $units = 1)
	{
		parent::__construct($service);
		$this->units = $units;
	}

	protected function checkServiceData(): Main\Result
	{
		$result = new Main\Result;
		if (is_null($this->serviceData))
		{
			$result->addError(new Main\Error(Loc::getMessage('B_BAAS_SERVICE_IS_NOT_AVAILABLE'), 'serviceIsNotAvailable'));
		}
		else if ($this->serviceData->getCurrentValue() <= $this->serviceData->getMinimalValue())
		{
			$result->addError(new Main\Error(Loc::getMessage('B_BAAS_SERVICE_IS_EXHAUSTED'), 'serviceIsExhausted'));
		}

		return $result;
	}

	public function run(): Main\Result
	{
		$connection = Main\Application::getConnection();
		$connection->lock(self::LOCK_NAME, self::LOCK_LIMIT);

		$result = $this->checkServiceData();
		if ($result->isSuccess())
		{
			$result = $this->serviceData->consume($this->units);
		}

		$connection->unlock(self::LOCK_NAME);

		return $result;
	}
}
