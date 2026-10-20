<?php

namespace Bitrix\Baas\Service\Action;

use \Bitrix\Baas;
use \Bitrix\Main;

class PackPurchaseInfoAction extends ServiceAction
{
	public function run(): Main\Result
	{
		$packages = [];
		/* @var Baas\Package $package*/
		foreach (Baas\PackageManager::getInstance()->getByService($this->service) as $package)
		{
			$packages[] = $package;
		}

		$result = new Main\Result;
		$result->setData($packages);
		return $result;
	}
}
