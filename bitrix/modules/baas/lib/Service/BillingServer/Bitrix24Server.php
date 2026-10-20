<?php

namespace Bitrix\Baas\Service\BillingServer;

use Bitrix\Main;
use Bitrix\Bitrix24;
use Bitrix\Baas;

class Bitrix24Server extends Server
{
	private bool $enable = false;
	private Bitrix24\License $license;

	public function __construct()
	{
		if (Main\Loader::includeModule('bitrix24'))
		{
			$this->license = Bitrix24\License::getCurrent();
			$this->enable = true;
		}
	}

	public function getId(): string
	{
		return 'bitrix24';
	}

	public function isEnabled(): bool
	{
		return $this->enable;
	}

	protected function getLicense(): Bitrix24\License | Main\License
	{
		return $this->license;
	}

	public function getBillingData(): Baas\Service\BillingServer\Result | Main\Result
	{
		$result = $this->requestBillingData();

		if ($result->isSuccess())
		{
			$rawData = $result->getData();
			$servicesRaw = $rawData['services'] ?? [];
			$servicesAdsRaws = isset($rawData['adsInfo']) ? [Baas\Service::CODE_ALL_PACKAGES => $rawData['adsInfo']] : [];
			foreach ($servicesRaw as $datum)
			{
				$ads = $datum['adsInfo'] ?? null;
				if (!empty($ads) && is_array($ads))
				{
					$servicesAdsRaws[$datum['code']] = $ads;
				}
			}
			$result = new Result();

			[
				$packages, $servicesInPackages,
				$purchases,
				$purchasedPackages, $servicesInPurchasedPackages
			] = $this->parsePackageArray($rawData['packages'] ?? []);

			$services = $this->makeServiceArray($servicesRaw);
			$result
				->setServer($this)
				->setServices($services)
				->setServicesAds($this->makeServiceAdsArray($servicesAdsRaws))
				->setPackages($packages)
				->setServicesInPackages($servicesInPackages)
				->setPurchases($purchases)
				->setPurchasedPackages($purchasedPackages)
				->setServicesInPurchasedPackages($servicesInPurchasedPackages)
			;
		}

		return $result;
	}

	private function makeServiceArray(array $servicesRaw): Baas\Model\EO_Service_Collection
	{
		$services = new Baas\Model\EO_Service_Collection();
		foreach ($servicesRaw as $datum)
		{
			$services->add((new Baas\Model\Service)
				->setCode($datum['code'])
				->setTitle($datum['title'])
				->setIconClass($datum['iconClass'] ?? '')
				->setIconColor($datum['iconColor'] ?? '')
				->setIconStyle($datum['iconStyle'] ?? '')
				->setActiveSubtitle($datum['activeSubtitle'] ?? '')
				->setInactiveSubtitle($datum['inactiveSubtitle'] ?? '')
				->setDescription($datum['description'] ?? '')
				->setFeaturePromotionCode($datum['featurePromotionCode'] ?? '')
				->setHelperCode($datum['helperCode'] ?? '')
				->setSynchronizeConsumption($datum['synchronizable'] ?? 'N')
				->setRenewable($datum['renewable'] ?? 'N')
				->setServerId($this->getId())
				->setLanguageInfo($datum['languageInfo'] ?? '')
			);
		}

		return $services;
	}

	private function makeServiceAdsArray(array $servicesAdsRaws): Baas\Model\EO_ServiceAds_Collection
	{
		$servicesAds = new Baas\Model\EO_ServiceAds_Collection();

		foreach ($servicesAdsRaws as $serviceId => $ads)
		{
			foreach ($ads as $languageId => $adsDatum)
			{
				$serviceAds = (new Baas\Model\EO_ServiceAds())
					->setServerId($this->getId())
					->setServiceCode($serviceId)
					->setLanguageId($languageId)
					->setTitle($adsDatum['title'])
					->setSubtitle($adsDatum['subtitle'])
					->setSubtitleDescription($adsDatum['subtitleDescription'])
					->setFeaturePromotionCode($adsDatum['featurePromotionCode'] ?? '')
					->setHelperCode($adsDatum['helperCode'] ?? '')
				;
				if (isset($adsDatum['icon']))
				{
					$serviceAds->setIconUrl($adsDatum['icon']['url']);
					$serviceAds->setIconFileType($adsDatum['icon']['type'] ?? '');
				}
				if (isset($adsDatum['video']))
				{
					$serviceAds->setVideoUrl($adsDatum['video']['url']);
					$serviceAds->setVideoFileType($adsDatum['video']['type'] ?? '');
				}
				$servicesAds->add($serviceAds);
			}
		}

		return $servicesAds;
	}

	private function parsePackageArray(array $packagesRaw): array
	{
		$packages = new Baas\Model\EO_Package_Collection();
		$servicesInPackage = new Baas\Model\EO_ServiceInPackage_Collection();

		$purchases = new Baas\Model\EO_Purchase_Collection();
		$purchasedPacks = new Baas\Model\EO_PurchasedPackage_Collection();
		$servicesInPurchasedPack = new Baas\Model\EO_ServiceInPurchasedPackage_Collection();

		foreach ($packagesRaw as $datum)
		{
			$package = (new Baas\Model\Package())
				->setCode($datum['code'])
				->setTitle($datum['title'])
				->setIconClass($datum['iconClass'] ?? '')
				->setIconColor($datum['iconColor'] ?? '')
				->setIconStyle($datum['iconStyle'] ?? '', true)
				->setPurchaseUrl($datum['purchaseUrl'] ?? '')
				->setDescription($datum['description'] ?? '')
				->setPriceValue($datum['priceValue'])
				->setPriceCurrencyId($datum['priceCurrencyId'])
				->setPriceDescription($datum['priceDescription'] ?? '')
				->setActive($datum['canBuy'] ?? 'N')
				->setFeaturePromotionCode($datum['featurePromotionCode'] ?? '')
				->setHelperCode($datum['helperCode'] ?? '')
				->setServerId($this->getId())
				->setLanguageInfo($datum['languageInfo'] ?? '')
			;
			$packages->add($package);

			if (isset($datum['servicesInPack']) && is_array($datum['servicesInPack']))
			{
				foreach ($datum['servicesInPack'] as $serviceCode => $serviceMaxValueInPackage)
				{
					$servicesInPackage->add((new Baas\Model\EO_ServiceInPackage)
						->setServiceCode($serviceCode)
						->setMaximalValue($serviceMaxValueInPackage)
						->setServerId($this->getId())
						->setPackageCode($package->getCode())
						->setPackage($package)
					);
				}
			}
			if (isset($datum['purchaseInfo'])
				&& is_array($datum['purchaseInfo'])
			)
			{
				$salt = rand(0, 1000);
				foreach ($datum['purchaseInfo'] as $i => $purchaseDatum)
				{
					if (!empty($purchaseDatum) && !empty($purchaseDatum['servicesInPurchase']))
					{
						$purchasedPackageCode = $purchaseDatum['packageId']
							?? $purchaseDatum['purchasedPackageId']
							?? implode('_', [$package->getCode(), $i, $salt])
						;
						$purchaseCode = $purchaseDatum['purchaseId'] ?? $purchasedPackageCode;
						if (empty($purchases->getByPrimary($purchaseCode)))
						{
							$purchases->add((new Baas\Model\EO_Purchase())
								->setCode($purchaseCode)
								->setPackageCode($package->getCode())
								->setPurchaseUrl($purchaseDatum['purchaseUrl'] ?? '')
							);
						}

						$purchasedPack = (new Baas\Model\EO_PurchasedPackage())
							->setCode($purchasedPackageCode) // This is a unique identifier for the purchased package
							->setPackageCode($package->getCode())
							->setPurchaseCode($purchaseCode) // This is a bill ID to group purchased packages
							->setStartDate(Main\Type\Date::createFromTimestamp($purchaseDatum['startDate'] ?? time()))
							->setExpirationDate(Main\Type\Date::createFromTimestamp($purchaseDatum['expirationDate'] ?? time()))
						;
						$purchasedPacks->add($purchasedPack);
						foreach ($purchaseDatum['servicesInPurchase'] as $serviceCode => $serviceCurrentValue)
						{
							$servicesInPurchasedPack->add((new Baas\Model\EO_ServiceInPurchasedPackage)
								->setPurchasedPackageCode($purchasedPack->getCode())
								->setCurrentValue($serviceCurrentValue)
								->setServiceCode($serviceCode)
								->setPurchasedPackage($purchasedPack)
							);
						}
					}
				}
			}
		}

		return [$packages, $servicesInPackage, $purchases, $purchasedPacks, $servicesInPurchasedPack];
	}
}
