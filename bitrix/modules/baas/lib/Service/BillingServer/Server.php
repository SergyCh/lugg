<?php

namespace Bitrix\Baas\Service\BillingServer;

use Bitrix\Main;
use Bitrix\Baas;
use Bitrix\Bitrix24;
use Bitrix\Main\Localization\Loc;

abstract class Server
{
	protected const URL_REQUEST_DATA = [
		'ru' => 'https://util.1c-bitrix.ru/baas/package_list.php',
		'en' => 'https://util.bitrixsoft.com/baas/package_list.php',
	];
	protected const URL_SEND_LOG = [
		'ru' => 'https://util.1c-bitrix.ru/baas/service_consumption.php',
		'en' => 'https://util.bitrixsoft.com/baas/service_consumption.php',
	];

	private const OPTION_NAME_SEND_LOG_URL = ['baas', 'send_log:url'];
	private const OPTION_NAME_REQUEST_DATA_URL = ['baas', 'synchronization:url'];

	abstract protected function getLicense(): Bitrix24\License | Main\License;

	protected function getRequestUrl(): string
	{
		$url = Main\Config\Option::get(...self::OPTION_NAME_REQUEST_DATA_URL);
		return empty($url) ? (self::URL_REQUEST_DATA[$this->getLicense()->getRegion()]
			?? self::URL_REQUEST_DATA['en']) : $url
		;
	}

	protected function getSendLogUrl(): string
	{
		$url = Main\Config\Option::get(...self::OPTION_NAME_SEND_LOG_URL);
		return empty($url) ? (self::URL_SEND_LOG[$this->getLicense()->getRegion()]
			?? self::URL_SEND_LOG['en']) : $url
		;
	}
	abstract public function getId(): string;

	abstract public function isEnabled(): bool;


	protected function checkParams(?string $url): Main\Result
	{
		$result = new Main\Result();

		if (!$this->isEnabled())
		{
			$result->addError(new Main\Error(Loc::getMessage('BAAS_BILLING_SERVER_IS_NOT_CONFIGURED'), '[baas2023.01]'));
		}
		else if (empty($url))
		{
			$result->addError(new Main\Error(Loc::getMessage('BAAS_BILLING_SERVER_URL_IS_EMPTY'), '[baas2023.02]'));
		}

		return $result;
	}

	/**
	\Bitrix\Main\Loader::includeModule('baas');

	$server = new Bitrix\Baas\Service\BillingServer\Bitrix24Server();

	$getRequestUrl = new \ReflectionMethod('Bitrix\Baas\Service\BillingServer\Bitrix24Server', 'getRequestUrl');
	$getRequestUrl->setAccessible(true);
	$result = $getRequestUrl->invoke($server);
	?><pre><b>$getRequestUrl: </b><? print_r($result)?></pre><?

	$request = new \ReflectionMethod('Bitrix\Baas\Service\BillingServer\Bitrix24Server', 'requestBillingData');
	$request->setAccessible(true);
	$result = $request->invoke($server);
	?><pre><b>$result->getData(): </b><? print_r($result->getData())?></pre><?
	 */
	protected function requestBillingData(): Main\Result
	{
		$requestUrl = $this->getRequestUrl();
		$result = $this->checkParams($requestUrl);

		if ($result->isSuccess())
		{
			$result = (new Sender())
				->setUrl($requestUrl)
				->requestBillingData([
					'languageId' => $this->getRegionalLanguageId(),
					'portalZone' => $this->getLicense()->getRegion(),
					'billingCurrency' => \CBitrix24::BillingCurrency()
				])
			;
		}

		return $result;
	}

	abstract public function getBillingData(): Baas\Service\BillingServer\Result | Main\Result;

	public function sendLog(array $consumptionLog): Main\Result
	{
		$sendLogUrl = $this->getSendLogUrl();
		$result = $this->checkParams($sendLogUrl);

		if ($result->isSuccess())
		{
			$result = (new Sender())
				->setUrl($sendLogUrl)
				->sendLog($consumptionLog, $this->getRegionalLanguageId())
			;
		}

		return $result;
	}

	protected function getRegionalLanguageId(): string
	{
		$regionalLanguageId = $this->getLicense()?->getRegion()
			?? Main\Context::getCurrent()->getSiteObject()?->getLanguageId()
			??  'en'
		;

		return $regionalLanguageId;
	}
}
