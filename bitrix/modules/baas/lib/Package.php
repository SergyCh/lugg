<?php

namespace Bitrix\Baas;

use Bitrix\Baas;
use Bitrix\Main;
use Bitrix\UI;

class Package implements \JsonSerializable
{
	private string $code;
	private Model\Package $data;
	private string $languageId;
	protected Baas\Service\DataManager $dataManager;

	public function __construct(string $code, Baas\Model\Package $data)
	{
		$this->code = $code;
		$this->data = $data;

		$this->init();
	}

	protected function init(): void
	{
		$this->languageId = defined('LANGUAGE_ID') ? constant('LANGUAGE_ID') : 'en';
	}

	public function getCode(): string
	{
		return $this->code;
	}

	public function setLanguage(string $languageId): static
	{
		$this->languageId = substr($languageId, 0, 2);

		return $this;
	}

	public function getTitle(): string
	{
		return $this->data->getLanguageInfo()[$this->languageId]['title']
			?? $this->data->getLanguageInfo()[$this->languageId]['TITLE']
			?? $this->data->getTitle()
			?? $this->code
		;
	}

	public function getDescription(): ?string
	{
		return $this->data->getLanguageInfo()[$this->languageId]['description']
			?? $this->data->getLanguageInfo()[$this->languageId]['DESCRIPTION']
			?? $this->data->getDescription()
			?? null
		;
	}

	protected function getPriceDescription(): ?string
	{
		return $this->data->getLanguageInfo()[$this->languageId]['priceDescription']
			?? $this->data->getLanguageInfo()[$this->languageId]['PRICE_DESCRIPTION']
			?? $this->data->getPriceDescription()
			?? null
		;
	}

	public function hasBeenPurchased($purchaseCode): void
	{
		$servicesInPurchasedPackageCollection = Baas\Model\ServiceInPurchasedPackageTable::query()
			->setSelect([
				'SERVICE_CODE',
				new Main\ORM\Fields\ExpressionField('CURRENTV', 'SUM(%s)', 'CURRENT_VALUE'),
				new Main\ORM\Fields\ExpressionField('WILL_START', 'MIN(%s)', 'PURCHASED_PACKAGE.START_DATE'),
				new Main\ORM\Fields\ExpressionField('WILL_EXPIRED', 'MAX(%s)', 'PURCHASED_PACKAGE.EXPIRATION_DATE'),
			])
			->where('PURCHASED_PACKAGE.PACKAGE_CODE', $this->data->getCode())
			->where('PURCHASED_PACKAGE.PURCHASE_CODE', $purchaseCode)
			->where('CURRENT_VALUE', '>', 0)
			->where('PURCHASED_PACKAGE.EXPIRED', 'N')
			->addGroup('SERVICE_CODE')
			->exec()
		;
		foreach ($servicesInPurchasedPackageCollection as $serviceInPurchasedPackage)
		{
			$serviceCode = $serviceInPurchasedPackage['SERVICE_CODE'];

			(new Main\Event('baas', 'onPackagePurchased', [
					'serviceCode' => $serviceCode,
					'purchasedValue' => $serviceInPurchasedPackage['CURRENTV'],
					'startDate' => $serviceInPurchasedPackage['WILL_START'],
					'expiredDate' => $serviceInPurchasedPackage['WILL_EXPIRED'],
				]
			))->send();
		}
	}

	protected function getPrice(): string
	{
		return UI\Currency\CurrencyFormat::convertBySettings($this->data->getPriceValue(), $this->data->getPriceCurrencyId());
	}

	protected function getPurchaseInfo(): array
	{
		$purchases = [];
		$servicesInPurchase = [];

		$servicesInPurchasedPackageCollection = Baas\Model\ServiceInPurchasedPackageTable::query()
			->setSelect([
				'PURCHASED_PACKAGE_CODE',
				'SERVICE_CODE',
				'CURRENT_VALUE',
				'PURCHASED_PACKAGE.START_DATE',
				'PURCHASED_PACKAGE.EXPIRATION_DATE',
				'PURCHASED_PACKAGE.ACTUAL',
				'PURCHASED_PACKAGE.PURCHASE_CODE',
				'SERVICES_IN_PACKAGE.MAXIMAL_VALUE',
			])
			->where('PURCHASED_PACKAGE.PACKAGE_CODE', $this->data->getCode())
			->setOrder([
				'PURCHASED_PACKAGE.START_DATE' => 'ASC'
			])
			->exec()
			->fetchCollection()
		;
		foreach ($servicesInPurchasedPackageCollection as $serviceInPurchasedPackage)
		{
			$serviceCode = $serviceInPurchasedPackage->getServiceCode();
			$purchasedPack = $serviceInPurchasedPackage->getPurchasedPackage();
			$purchaseCode = $purchasedPack->getPurchaseCode();
			$purchasedPackageCode = $serviceInPurchasedPackage->getPurchasedPackageCode();

			$purchases[$purchaseCode] ??= [];

			$purchasedPackage = $purchases[$purchaseCode][$purchasedPackageCode] ?? [
				'code' => $purchasedPackageCode,
				'purchaseCode' => $purchaseCode,
				'startDate' => $purchasedPack->getStartDate()->format('Y-m-d'),
				'expirationDate' => $purchasedPack->getExpirationDate()->format('Y-m-d'),
				'actual' => $purchasedPack->getActual(),
				'services' => [],
			];
			$purchasedPackage['services'][] = [
				'code' => $serviceCode,
				'current' => $serviceInPurchasedPackage->getCurrentValue(),
				'maximal' => $serviceInPurchasedPackage->getServicesInPackage()->getMaximalValue(),
			];
			$purchases[$purchaseCode][$purchasedPackageCode] = $purchasedPackage;

			if ($purchasedPack->getActual() === 'Y')
			{
				$servicesInPurchase[$serviceCode] = $servicesInPurchase[$serviceCode] ?? ['current' => 0, 'max' => 0];
				$servicesInPurchase[$serviceCode]['current'] += $serviceInPurchasedPackage['CURRENT_VALUE'];
				$servicesInPurchase[$serviceCode]['max'] += $servicesInPackage[$serviceCode] ?? 0;
			}
		}
		$cleanPurchases = [];
		foreach ($purchases as $purchase)
		{
			$cleanPurchases[] = array_values($purchase);
		}


		$result = [
			'purchaseCount' => count($purchases),
			'purchaseBalance' => array_reduce(
				$servicesInPurchase,
				fn($carry, $item) => $item['max'] > 0 ? min($carry, round($item['current'] / $item['max'] * 100)) : 100, 100),
			'purchases' => $cleanPurchases
		];
		return $result;
	}

	public function jsonSerialize(): array
	{
		return [
			'code' => $this->getCode(),
			'purchaseUrl' => $this->data->getPurchaseUrl(),

			'title' => $this->getTitle(),
			'description' => $this->getDescription(),
			'featurePromotionCode' => $this->data->getFeaturePromotionCode(),
			'helperCode' => $this->data->getHelperCode(),
			'isActive' => $this->data->getActive() === 'Y',
			'icon' => [
				'className' => $this->data->getIconClass(),
				'color' => $this->data->getIconColor(),
				'style' => $this->data->getIconStyle(),
			],
			'price' => [
				'value' => $this->getPrice(),
				'description' => $this->getPriceDescription()
			],
			'purchaseInfo' => $this->getPurchaseInfo()
		];
	}

	public function __serialize(): array
	{
		return $this->jsonSerialize();
	}
}
