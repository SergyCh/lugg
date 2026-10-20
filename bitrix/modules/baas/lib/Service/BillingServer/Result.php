<?php

namespace Bitrix\Baas\Service\BillingServer;

use Bitrix\Main;
use Bitrix\Baas;

class Result extends Main\Result
{
	protected Baas\Model\EO_Service_Collection $services;
	protected Baas\Model\EO_ServiceAds_Collection $servicesAds;
	protected Baas\Model\EO_Package_Collection $packages;
	protected Baas\Model\EO_ServiceInPackage_Collection $servicesInPackages;
	protected Baas\Model\EO_Purchase_Collection $purchases;
	protected Baas\Model\EO_PurchasedPackage_Collection $purchasedPackages;
	protected Baas\Model\EO_ServiceInPurchasedPackage_Collection $serviceInPurchasedPackages;

	protected Server $server;

	public function getServer(): Server
	{
		return $this->server;
	}

	public function getServices(): Baas\Model\EO_Service_Collection
	{
		return $this->services;
	}

	public function getServicesAds(): Baas\Model\EO_ServiceAds_Collection
	{
		return $this->servicesAds;
	}

	public function getPackages(): Baas\Model\EO_Package_Collection
	{
		return $this->packages;
	}

	public function getServicesInPackages(): Baas\Model\EO_ServiceInPackage_Collection
	{
		return $this->servicesInPackages;
	}

	public function getPurchases(): Baas\Model\EO_Purchase_Collection
	{
		return $this->purchases;
	}

	public function getPurchasedPackages(): Baas\Model\EO_PurchasedPackage_Collection
	{
		return $this->purchasedPackages;
	}

	public function getServicesInPurchasedPackages(): Baas\Model\EO_ServiceInPurchasedPackage_Collection
	{
		return $this->serviceInPurchasedPackages;
	}

	public function setServer(Server $server): static
	{
		$this->server = $server;

		return $this;
	}

	public function setServices(Baas\Model\EO_Service_Collection $services): static
	{
		$this->services = $services;

		return $this;
	}

	public function setServicesAds(Baas\Model\EO_ServiceAds_Collection $servicesAds): static
	{
		$this->servicesAds = $servicesAds;

		return $this;
	}

	public function setPackages(Baas\Model\EO_Package_Collection $packages): static
	{
		$this->packages = $packages;

		return $this;
	}

	public function setServicesInPackages(Baas\Model\EO_ServiceInPackage_Collection $servicesInPackages): static
	{
		$this->servicesInPackages = $servicesInPackages;

		return $this;
	}

	public function setPurchases(Baas\Model\EO_Purchase_Collection $purchases): static
	{
		$this->purchases = $purchases;

		return $this;
	}

	public function setPurchasedPackages(Baas\Model\EO_PurchasedPackage_Collection $purchasedPackages): static
	{
		$this->purchasedPackages = $purchasedPackages;

		return $this;
	}

	public function setServicesInPurchasedPackages(Baas\Model\EO_ServiceInPurchasedPackage_Collection $serviceInPurchasedPackages): static
	{
		$this->serviceInPurchasedPackages = $serviceInPurchasedPackages;

		return $this;
	}
}
