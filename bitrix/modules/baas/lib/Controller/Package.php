<?php

namespace Bitrix\Baas\Controller;

use \Bitrix\Main;
use \Bitrix\Baas;
use Bitrix\Main\Localization\Loc;

class Package extends Main\Engine\Controller
{
	public function getAllAction(): Main\Engine\Response\Json
	{
		$serviceController = Main\Engine\ControllerBuilder::build(Service::class, []);

		$data = [
			'packages' => $serviceController->buildPackages(Baas\PackageManager::getInstance()->getAll())
		];

		$adsData = (new Baas\Service\Action\GetAdsInfoAction(
			new Baas\Service(Baas\Service::CODE_ALL_PACKAGES),
			LANGUAGE_ID)
		)->run()->getData();

		$data['adsInfo'] = $serviceController->buildAdsBlock(reset($adsData));

		return Main\Engine\Response\AjaxJson::createSuccess(
			$data
		);
	}
}
