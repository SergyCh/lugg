<?php

namespace Bitrix\Baas\Service;

use Bitrix\Assistant\Controller\BaseController;
use Bitrix\Baas;
use Bitrix\Main;

class DataManager
{
	protected static $instance;
	protected Baas\Model\EO_Service_Collection $services;
	protected Baas\Model\EO_Package_Collection $packages;

	private const OPTION_NAME_SYNCHRONIZATION_TTL = ['baas', 'synchronization:ttl', 86400];
	private const OPTION_NAME_SYNCHRONIZATION_TIMESTAMP = ['baas', 'synchronization:timestamp',  0];

	protected ?BillingServer\Server $server;

	public function __construct()
	{
		$this->init();
	}

	protected function init(): void
	{
		$this->server = (new BillingCenter())->getServer();

		if ($this->isTimeToSynchronize())
		{
			$this->sync();
		}
	}

	public function sync(): void
	{
		$billingSynchronizer = new BillingSynchronizer($this->server);
		$syncResult = $billingSynchronizer->syncData();
		if ($syncResult->isSuccess())
		{
			$this->updateSynchronizationTimestamp();
			$this->fireEvent('onSynchronizationSuccess');
		}
	}

	public function sendLog(): Main\Result
	{
		$logSender = new ConsumptionLogSender($this->server);
		$logSender
			->setConsumptionLog(new Baas\Service\ConsumptionLog($this->server))
		;

		return $logSender->sendLog();
	}

	protected function isTimeToSynchronize(): bool
	{
		// return true;
		$ttl = Main\Config\Option::get(...self::OPTION_NAME_SYNCHRONIZATION_TTL);
		$lastTimeToSync = Main\Config\Option::get(...self::OPTION_NAME_SYNCHRONIZATION_TIMESTAMP);

		return $lastTimeToSync <= 0 || (time() - $lastTimeToSync) > $ttl;
	}

	protected function updateSynchronizationTimestamp(): void
	{
		$res = self::OPTION_NAME_SYNCHRONIZATION_TIMESTAMP;
		$res[2] = time();

		Main\Config\Option::set(...$res);
	}

	public function expireCachedData(): void
	{
		Main\Config\Option::delete(
			self::OPTION_NAME_SYNCHRONIZATION_TIMESTAMP[0],
			['name' => self::OPTION_NAME_SYNCHRONIZATION_TIMESTAMP[1]]
		);
	}

	public function getServiceDataByCode(string $code): ?Baas\Model\Service
	{
		if (!isset($this->services))
		{
			$this->services = Baas\Model\ServiceTable::getList([
				'select' => ['*'],
			])->fetchCollection();
		}

		return $this->services->getByPrimary($code) ?? null;
	}

	protected function fireEvent(string $eventName): void
	{
		$event = new Main\Event('baas', $eventName);
		$event->send();
	}

	public static function getInstance(): static
	{
		if (!isset(static::$instance))
		{
			static::$instance = new static();
		}

		return static::$instance;
	}
}
