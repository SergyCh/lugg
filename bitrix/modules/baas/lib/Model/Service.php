<?php

namespace Bitrix\Baas\Model;

use Bitrix\Main;
use Bitrix\Baas;

class Service extends EO_Service
{
	private Main\Type\Date $now;

	public function consume(int $units = 1): Main\Result
	{
		$connection = Main\Application::getConnection();
		$connection->startTransaction();

		$consumptionId = time() . '_' . rand();

		$unitsToDeleteFromPurchase = $units;
		$purchasedServiceCollection = ServiceInPurchasedPackageTable::query()
			->setSelect(['*', 'SERVICE.RENEWABLE', 'PURCHASED_PACKAGE.PURCHASE_CODE'])
			->where('SERVICE_CODE', $this->getCode())
			->where('CURRENT_VALUE', '>', 0)
			->where('PURCHASED_PACKAGE.ACTUAL', 'Y')
			->setOrder([
				'PURCHASED_PACKAGE.START_DATE' => 'ASC',
				'PURCHASED_PACKAGE.ID' => 'ASC',
				'ID' => 'ASC'])
			->exec()
			->fetchCollection()
		;

		foreach ($purchasedServiceCollection as $purchasedService)
		{
			$possibleToDecrement = $purchasedService->getCurrentValue();
			$decrement = min($unitsToDeleteFromPurchase, $possibleToDecrement);
			$unitsToDeleteFromPurchase -= $decrement;
			if ($purchasedService->getService()->getRenewable() === 'Y' || $purchasedService->getCurrentValue() > $decrement)
			{
				ServiceInPurchasedPackageTable::update([
					'PURCHASED_PACKAGE_CODE' => $purchasedService->getPurchasedPackageCode(),
					'SERVICE_CODE' => $purchasedService->getServiceCode(),
				], [
					'CURRENT_VALUE' => new Main\DB\SqlExpression('?# - ?i', 'CURRENT_VALUE', $decrement)
				]);
			}
			else
			{
				PurchasedPackage::deleteService($purchasedService->getPurchasedPackage(), $purchasedService);
			}

			$this->logConsumption(
				0 - $decrement,
				$purchasedService->getPurchasedPackageCode(),
				$consumptionId,
			);

			if ($unitsToDeleteFromPurchase <= 0)
			{
				break;
			}
		}

		if ($unitsToDeleteFromPurchase > 0)
		{
			$this->logConsumption(
				0 - $unitsToDeleteFromPurchase,
				null,
				$consumptionId,
			);
		}

		$this->refreshCurrentValues();

		$connection->commitTransaction();

		return (new Main\Result())->setData([
			'consumptionId' => $consumptionId,
			'currentValue' => $this->getCurrentValue(),
		]);
	}

	public function refund(string $consumptionId): Main\Result
	{
		$connection = Main\Application::getConnection();
		$connection->startTransaction();

		$consumptionLogResult = ConsumptionLogTable::query()
			->setSelect([
				'PURCHASED_PACKAGE_CODE',
				new Main\ORM\Fields\ExpressionField('CONSUMPTION', 'SUM(%s)', 'VALUE'),
			])
			->where('SERVICE_CODE', $this->getCode())
			->where('CONSUMPTION_ID', $consumptionId)
			->where('CONSUMPTION', '<', 0)
			->setGroup(['PURCHASED_PACKAGE_CODE'])
			->exec()
		;

		$unitsToIncrementInService = 0;
		foreach ($consumptionLogResult as $consumptionLog)
		{
			$units = abs($consumptionLog['CONSUMPTION']);
			$updateResult = ServiceInPurchasedPackageTable::update([
				'SERVICE_CODE' => $this->getCode(),
				'PURCHASED_PACKAGE_CODE' => $consumptionLog['PURCHASED_PACKAGE_CODE'],
			], [
				'CURRENT_VALUE' => new Main\DB\SqlExpression('?# + ?i', 'CURRENT_VALUE', $units)
			]);

			$this->logConsumption(
				$units,
				$consumptionLog['PURCHASED_PACKAGE_CODE'],
				$consumptionId
			);

			if ($updateResult->getAffectedRowsCount() > 0)
			{
				$unitsToIncrementInService += $units;
			}
		}

		if ($unitsToIncrementInService > 0)
		{
			$this->refreshCurrentValues();
		}

		$connection->commitTransaction();

		return (new Main\Result())->setData([
			'consumptionId' => $consumptionId,
			'currentValue' => $this->getCurrentValue(),
			'renewedUnits' => $unitsToIncrementInService,
		]);
	}

	/**
	 * This method for now is hidden. It is supposed to be used in the future.
	 */
	protected function refundAll(): Main\Result
	{
		$result = new Main\Result;

		if ($this->getRenewable() !== 'Y')
		{
			return $result;
		}

		ConsumptionLogTable::updateBatch(
			['CONSUMPTION_ID' => ''],
			['SERVICE_CODE' => $this->getCode()]
		);

		$serviceInPurchases = ServiceInPurchasedPackageTable::query()
			->setSelect([
				'SERVICE_CODE', 'PURCHASED_PACKAGE_CODE',
				'CURRENT_VALUE', 'SERVICES_IN_PACKAGE.MAXIMAL_VALUE'
			])
			->where('SERVICE_CODE', $this->getCode())
			->whereColumn('CURRENT_VALUE', '<', 'SERVICES_IN_PACKAGE.MAXIMAL_VALUE')
			->exec()
			->fetchCollection()
		;

		foreach ($serviceInPurchases as $serviceInPurchase)
		{
			$maxV = $serviceInPurchase->getServicesInPackage()->getMaximalValue();
			ServiceInPurchasedPackageTable::update([
				'PURCHASED_PACKAGE_CODE' => $serviceInPurchase->getPurchasedPackageCode(),
				'SERVICE_CODE' => $serviceInPurchase->getServiceCode(),
			], [
				'CURRENT_VALUE' => new Main\DB\SqlExpression('?i', $maxV)
			]);
		}

		$consumptionLogCollection = ConsumptionLogTable::query()
			->setSelect([
				'PURCHASED_PACKAGE_CODE',
				new Main\ORM\Fields\ExpressionField('CONSUMPTION', 'SUM(%s)', 'VALUE'),
			])
			->where('SERVICE_CODE', $this->getCode())
			->where('CONSUMPTION', '<', 0)
			->where(Main\ORM\Query\Query::filter()
				->logic('or')
				->whereIn('PURCHASED_PACKAGE.CODE', $serviceInPurchases->getPurchasedPackageCodeList())
				->where('PURCHASED_PACKAGE_CODE', '') // or is null ?!
			)
			->setGroup(['PURCHASED_PACKAGE_CODE'])
			->exec()
			->fetchAll()
		;

		$renewedUnits = 0;
		foreach ($consumptionLogCollection as $consumptionLog)
		{
			if ($consumptionLog['CONSUMPTION'] < 0)
			{
				$units = abs($consumptionLog['CONSUMPTION']);
				$renewedUnits += $units;
				$this->logConsumption(
					$units,
					$consumptionLog['PURCHASED_PACKAGE_CODE']
				);
			}
		}

		$result->setData([
			'renewedUnits' => $renewedUnits,
		]);

		$this->refreshCurrentValues();

		return $result;
	}

	private function logConsumption(int $units, ?string $purchasedPackageCode = '', string $consumptionId = ''): void
	{
		ConsumptionLogTable::add([
			'SERVICE_CODE' => $this->getCode(),
			'PURCHASED_PACKAGE_CODE' => $purchasedPackageCode ?? '',
			'CONSUMPTION_ID' => $consumptionId,
			'VALUE' => $units,
			'USER_ID' => Baas\CurrentUser::get()->getId(),
		]);
	}

	private function refreshCurrentValues(): void
	{
		$data = ServiceInPurchasedPackageTable::query()
			->setSelect([
				'CURRENTV' => new Main\ORM\Fields\ExpressionField('CURRENTV', 'SUM(%s)', 'CURRENT_VALUE')
			])
			->where('SERVICE_CODE', $this->getCode())
			->where('CURRENT_VALUE', '>', 0)
			->where('PURCHASED_PACKAGE.ACTUAL', 'Y')
			->exec()
			->fetch()
		;

		$currentValue = $data['CURRENTV'] ?? 0;

		ServiceTable::update(['CODE' => $this->getCode()], ['CURRENT_VALUE' => $currentValue]);

		$this->setCurrentValue($currentValue);
	}

	private function getNow(): Main\Type\Date
	{
		$this->now = $this->now ?? new Main\Type\Date();

		return $this->now;
	}

	public static function deleteByServer(Baas\Service\BillingServer\Server $server): Main\ORM\Data\Result
	{
		Baas\Model\ServiceAdsTable::deleteBatch(['=SERVER_ID' => $server->getId()]);
		return Baas\Model\ServiceTable::deleteBatch(['=SERVER_ID' => $server->getId()]);
	}
}
