<?php

namespace Bitrix\Baas\Model;

use Bitrix\Main;
use Bitrix\Baas;

class PurchasedPackage extends EO_PurchasedPackage
{
	public static function deleteService(
		Baas\Model\EO_PurchasedPackage $purchasedPackage,
		Baas\Model\EO_ServiceInPurchasedPackage $purchasedService,
	): Main\ORM\Data\Result
	{
		$result = ServiceInPurchasedPackageTable::delete([
			'PURCHASED_PACKAGE_CODE' => $purchasedService->getPurchasedPackageCode(),
			'SERVICE_CODE' => $purchasedService->getServiceCode(),
		]);

		if ($result->isSuccess() &&
			!ServiceInPurchasedPackageTable::getList([
				'select' => ['ID'],
				'filter' => ['PURCHASED_PACKAGE_CODE' => $purchasedService->getPurchasedPackageCode()]]
		)->fetch())
		{
			PurchasedPackageTable::deleteBatch(['CODE' => $purchasedService->getPurchasedPackageCode()]);
			if (!PurchasedPackageTable::getList([
					'select' => ['ID'],
					'filter' => ['PURCHASE_CODE' => $purchasedPackage->getPurchaseCode()]]
			)->fetch())
			{
				PurchaseTable::deleteBatch(['CODE' => $purchasedPackage->getPurchaseCode()]);
			}
		}

		return $result;
	}

	public static function checkActives(): void
	{
		$sqlHelper = Main\Application::getInstance()->getConnection()->getSqlHelper();

		$serviceInPurchasesToDelete = ServiceInPurchasedPackageTable::query()
			->setSelect(['SERVICE_CODE', 'PURCHASED_PACKAGE_CODE', 'PURCHASED_PACKAGE.PURCHASE_CODE'])
			->registerRuntimeField(
				(new Main\ORM\Fields\ExpressionField(
					'EXPIRED',
					'CASE WHEN %s < ' . $sqlHelper->getCurrentDateFunction() . ' THEN \'Y\' ELSE \'N\' END',
					[
						'PURCHASED_PACKAGE.EXPIRATION_DATE',
					],
					['values' => ['N', 'Y']]
				))
			)
			->where(Main\ORM\Query\Query::filter()
				->logic('or')
				->where('EXPIRED', 'Y')
				->where(
					Main\ORM\Query\Query::filter()
						->where('CURRENT_VALUE', '<=', 0)
						->where('SERVICE.RENEWABLE', 'N')
				)
			)
			->exec()
			->fetchCollection()
		;

		foreach ($serviceInPurchasesToDelete as $serviceInPurchase)
		{
			static::deleteService($serviceInPurchase->getPurchasedPackage(), $serviceInPurchase);
		}
	}
}
