<?php

namespace Bitrix\Baas\Service\Action;

use \Bitrix\Main;
use \Bitrix\Baas;

abstract class ServiceAction
{
	protected Baas\Service $service;
	protected ?Baas\Model\Service $serviceData;
	protected Main\ErrorCollection $errorCollection;

	public function __construct(Baas\Service $service)
	{
		$this->service = $service;
		$this->serviceData = $service->getData();
		$this->errorCollection = new Main\ErrorCollection();
	}

	abstract public function run(): Main\Result;

	public function getService(): ?Baas\Service
	{
		return $this->service;
	}
}
