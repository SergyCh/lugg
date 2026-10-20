<?php

namespace Bitrix\Baas\Service;

use Bitrix\Main;
use Bitrix\Baas;

class BillingSynchronizer
{
	private const LOCK_NAME = 'baas_synchronization';
	private const LOCK_LIMIT = 15;

	protected ?Baas\Service\BillingServer\Server $billingServer;

	public function __construct(?Baas\Service\BillingServer\Server $billingServer)
	{
		$this->billingServer = $billingServer;
	}

	protected function getBillingServer(): ?Baas\Service\BillingServer\Server
	{
		return $this->billingServer;
	}

	public function syncData(): Main\Result
	{
		$billingServer = $this->getBillingServer();
		if (!($billingServer instanceof Baas\Service\BillingServer\Server))
		{
			return (new Main\Result())->addError(new Main\Error('Billing server is not defined.'));
		}

		$result = $billingServer->getBillingData();

		if ($result->isSuccess() && $result instanceof Baas\Service\BillingServer\Result)
		{
			$connection = Main\Application::getConnection();
			$connection->lock(self::LOCK_NAME, self::LOCK_LIMIT);

			$connection->startTransaction();

			$resServices = $this->synchronizeServices(
				$result->getServices(),
				$result->getServicesAds(),
			);

			if ($resServices->isSuccess())
			{
				$this->synchronizePackagesAndPurchases(
					$result->getPackages(), $result->getServicesInPackages(),
					$result->getPurchases(),
					$result->getPurchasedPackages(), $result->getServicesInPurchasedPackages()
				);

				$this->refreshCurrentValues($result->getServices());
				$result = new Main\Result();
				$connection->commitTransaction();
			}
			else
			{
				Main\Application::getInstance()->getExceptionHandler()->writeToLog($result->getErrorCollection()->current());
				$connection->rollbackTransaction();
				$result->addError(new Main\Error('Error during synchronization.'));
			}

			$connection->unlock(self::LOCK_NAME);
		}
		else if ($result->isSuccess())
		{
			$result->addError(new Main\Error('Wrong result from billing server.'));
		}

		return $result;
	}

	protected function synchronizePackagesAndPurchases(
		Baas\Model\EO_Package_Collection $packages,
		Baas\Model\EO_ServiceInPackage_Collection $servicesInPackages,
		Baas\Model\EO_Purchase_Collection $purchases,
		Baas\Model\EO_PurchasedPackage_Collection $purchasedPacks,
		Baas\Model\EO_ServiceInPurchasedPackage_Collection $servicesInPurchasedPacks
	): Main\Result
	{
		$billingServer = $this->getBillingServer();
		Baas\Model\Package::deleteByServer($billingServer);

		$result = new Main\Result();
		$saveResult = $packages->save();

		if ($saveResult->isSuccess())
		{
			$servicesInPackages->save();

			if ($purchasedPacks->save()->isSuccess())
			{
				$purchases->save();
				//synchronize current value with consumption
				$consumption = $this->getConsumptionArrayByServicesInPurchase($servicesInPurchasedPacks);
				foreach ($servicesInPurchasedPacks as $serviceInPurchase)
				{
					$value = $servicesInPackages->getByPrimary(
						[
							'PACKAGE_CODE' => $serviceInPurchase->getPurchasedPackage()->getPackageCode(),
							'SERVICE_CODE' => $serviceInPurchase->getServiceCode(),
						]
					)->getMaximalValue()
						+ (
							$consumption[$serviceInPurchase->getServiceCode() . $serviceInPurchase->getPurchasedPackageCode()]
							?? 0
						)
					;
					//save billing value to check
					$serviceInPurchase->setBillingValue(
						$serviceInPurchase->getCurrentValue()
					);
					//current value can be less than billing value
					$serviceInPurchase->setCurrentValue($value);

					$serviceInPurchase->unsetPurchasedPackage();
					$serviceInPurchase->save();
				}
			}

			Baas\Model\PurchasedPackage::checkActives();
		}
		else
		{
			$result->addErrors($saveResult->getErrors());
		}

		return $result;
	}

	private function synchronizeServices(
		Baas\Model\EO_Service_Collection $services,
		Baas\Model\EO_ServiceAds_Collection $servicesAds
	): Main\Result
	{
		$billingServer = $this->getBillingServer();
		Baas\Model\Service::deleteByServer($billingServer);

		$result = new Main\Result();
		/** @var Baas\Model\EO_Service $service */
		foreach ($services as $service)
		{
			$service->setCurrentValue(0);
			$service->setMaximalValue(0);
			$service->setMinimalValue(0);
			$res = $service->save();
			if (!$res->isSuccess())
			{
				$result->addErrors($res->getErrors());
				$result->setData([$service]);
				break;
			}
		}
		if ($result->isSuccess())
		{
			$servicesAds->save();
		}

		return $result;
	}

	private function refreshCurrentValues(
		Baas\Model\EO_Service_Collection $services,
	): void
	{
		$actualValues = Baas\Model\ServiceInPurchasedPackageTable::query()
			->setSelect([
				'SERVICE_CODE',
				new Main\ORM\Fields\ExpressionField('CURRENTV', 'SUM(%s)', 'CURRENT_VALUE'),
				new Main\ORM\Fields\ExpressionField('MAXIMALV', 'SUM(%s)', 'SERVICES_IN_PACKAGE.MAXIMAL_VALUE'),
			])
			->whereIn('SERVICE_CODE', $services->getCodeList())
			->where('CURRENT_VALUE', '>', 0)
			->where('PURCHASED_PACKAGE.ACTUAL', 'Y')
			->addGroup('SERVICE_CODE')
			->exec()
		;

		$expirationDateValues = Baas\Model\ServiceInPurchasedPackageTable::query()
			->setSelect([
				'SERVICE_CODE',
				new Main\ORM\Fields\ExpressionField('MAXIMALDATE', 'MAX(%s)', 'PURCHASED_PACKAGE.EXPIRATION_DATE'),
			])
			->whereIn('SERVICE_CODE', $services->getCodeList())
			->addGroup('SERVICE_CODE')
			->exec()
			->fetchAll()
		;
		$expirationDateValues = array_combine(
			array_column($expirationDateValues, 'SERVICE_CODE'),
			array_column($expirationDateValues, 'MAXIMALDATE'),
		);

		foreach ($actualValues as $actualValue)
		{
			$service = $services->getByPrimary($actualValue['SERVICE_CODE']);
			$service->setCurrentValue($actualValue['CURRENTV']);
			$service->setMaximalValue($service->getRenewable() === 'Y' ? $actualValue['MAXIMALV'] : $actualValue['CURRENTV']);
			if (!empty($expirationDateValues[$actualValue['SERVICE_CODE']])
				&& $expirationDateValues[$actualValue['SERVICE_CODE']] instanceof Main\Type\Date
			)
			{
				$service->setExpirationDate($expirationDateValues[$actualValue['SERVICE_CODE']]);
			}
			$service->save();
		}
	}

	private function getConsumptionArrayByServicesInPurchase(Baas\Model\EO_ServiceInPurchasedPackage_Collection $servicesInPurchasedPacks): array
	{
		$dbRes = Baas\Model\ConsumptionLogTable::query()
			->setSelect([
				'SERVICE_CODE',
				'PURCHASED_PACKAGE_CODE',
				new Main\ORM\Fields\ExpressionField('CONSUMPTION', 'SUM(%s)', 'VALUE'),
			])
			->whereIn('SERVICE_CODE', array_unique($servicesInPurchasedPacks->getServiceCodeList()))
			->whereIn('PURCHASED_PACKAGE_CODE', array_unique($servicesInPurchasedPacks->getPurchasedPackageCodeList()))
			->where('CONSUMPTION', '<', 0)
			->setGroup([
				'SERVICE_CODE',
				'PURCHASED_PACKAGE_CODE',
			])
			->exec()
		;

		$result = [];
		foreach ($dbRes as $row)
		{
			$result[$row['SERVICE_CODE'] . $row['PURCHASED_PACKAGE_CODE']] = $row['CONSUMPTION'];
		}

		return $result;
	}
}
