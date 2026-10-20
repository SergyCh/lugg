<?php

namespace Bitrix\Baas\Service\Action;

use \Bitrix\Main;
use \Bitrix\Baas;

class GetAdsInfoAction extends ServiceAction
{
	protected string $languageId;
	protected ?Baas\Model\EO_ServiceAds $data = null;

	public function __construct(Baas\Service $service, ?string $languageId = null)
	{
		parent::__construct($service);
		$this->languageId = $languageId;
	}

	public function run(): Main\Result
	{
		$query = Baas\Model\ServiceAdsTable::query()
			->setSelect(['*'])
			->where('SERVICE_CODE', $this->service->getCode())
			->setCacheTtl(86400)
		;
		if ($this->languageId !== null)
		{
			$query->where('LANGUAGE_ID', $this->languageId);
		}

		$this->data = $query->exec()->fetchObject();

		$result = new Main\Result();
		$result->setData([$this->data]);

		return $result;
	}

	public function get(): ?Baas\Model\EO_ServiceAds
	{
		return $this->data;
	}
}
