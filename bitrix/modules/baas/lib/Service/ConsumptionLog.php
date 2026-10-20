<?php

namespace Bitrix\Baas\Service;

use \Bitrix\Baas;
use \Bitrix\Main;

class ConsumptionLog
{
	protected const ROWS_COUNT_PER_ONE_SYNC = 1000;
	protected BillingServer\Server $server;

	public function __construct(BillingServer\Server $server)
	{
		$this->server = $server;
	}

	public function collectConsumptionData(int $syncId): array
	{
		$updateFilter = ['SYNCHRONIZATION_DATE' => null];

		if ($highestInThisLog = Baas\Model\ConsumptionLogTable::getList([
			'select' => ['ID'],
			'filter' => [
				'SYNCHRONIZATION_DATE' => null,
				'=SERVICE.SERVER_ID' => $this->server->getId(),
				'=SERVICE.SYNCHRONIZE_CONSUMPTION' => 'Y',
			],
			'limit' => 1,
			'offset' => self::ROWS_COUNT_PER_ONE_SYNC,
			'order' => ['ID' => 'ASC']
		])->fetch())
		{
			$updateFilter['<ID'] = $highestInThisLog['ID'];
		}

		Baas\Model\ConsumptionLogTable::updateBatch(
			['SYNCHRONIZATION_ID' => $syncId],
			$updateFilter
		);

		$consumptionResult = Baas\Model\ConsumptionLogTable::getList([
			'select' => ['ID', 'SERVICE_CODE', 'PURCHASED_PACKAGE_CODE', 'VALUE', 'TIMESTAMP_USE'],
			'filter' => [
				'SYNCHRONIZATION_ID' => $syncId,
				'=SERVICE.SERVER_ID' => $this->server->getId(),
				'=SERVICE.SYNCHRONIZE_CONSUMPTION' => 'Y',
			],
			'order' => [
				'ID' => 'ASC',
			]
		]);
		$collection = [];
		while ($entry = $consumptionResult->fetchObject())
		{
			$collection[] = [
				'ID' => $entry->getId(),
				'SERVICE_CODE' => $entry->getServiceCode(),
				'PACKAGE_ID' => $entry->getPurchasedPackageCode(),
				'VALUE' => abs($entry->getValue()),
				'TIMESTAMP' => $entry->getTimestampUse()->getTimestamp()
			];
		}

		return $collection;
	}

	public function crossOutConsumptionData(int $syncId)
	{
		Baas\Model\ConsumptionLogTable::updateBatch(
			[
				'SYNCHRONIZATION_DATE' => new Main\Type\DateTime(),
			],
			[
				'SYNCHRONIZATION_ID' => $syncId,
			]
		);
	}

	public function getActiveConsumptionIds(string $serviceCode): Main\ORM\Query\Query
	{
		return Baas\Model\ConsumptionLogTable::query()
			->setSelect([
				'CONSUMPTION_ID',
				new Main\ORM\Fields\ExpressionField('CONSUMPTION', 'SUM(%s)', 'VALUE'),
			])
			->where('SERVICE_CODE', $serviceCode)
			->whereNotNull('PURCHASED_PACKAGE.CODE')
			->where('CONSUMPTION', '<', 0)
			->setGroup('CONSUMPTION_ID')
		;
	}
}
