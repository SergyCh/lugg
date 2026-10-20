<?php

namespace Bitrix\Baas\Service\Action;

use \Bitrix\Baas;
use \Bitrix\Main;
use \Bitrix\Main\Localization\Loc;

class ConsumeAction extends ForceConsumeAction
{
	protected function checkServiceData(): Main\Result
	{
		$result = parent::checkServiceData();
		if ($result->isSuccess() && (($this->serviceData->getCurrentValue() - $this->units) < $this->serviceData->getMinimalValue()))
		{
			$result->addError(new Main\Error(Loc::getMessage('B_BAAS_SERVICE_IS_EXHAUSTED'), 'serviceIsExhausted2'));
		}

		return $result;
	}
}
