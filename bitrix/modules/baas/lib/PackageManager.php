<?php

namespace Bitrix\Baas;

use Bitrix\Main;
use Bitrix\Baas;

class PackageManager
{
	use Baas\Traits\Singleton;
	/**
	 * @var Package[]
	 */
	private array $repo = [];
	protected Baas\Service\DataManager $dataManager;

	public function __construct()
	{
		$this->dataManager = Baas\Service\DataManager::getInstance();
	}

	public function getByCode(string $code, ?Baas\Model\Package $data = null): ?Package
	{
		if (!array_key_exists($code, $this->repo))
		{
			if ($data || ($data = Baas\Model\PackageTable::query()
				->setSelect(['*'])
				->where('CODE', $code)
				->setCacheTtl(86400)
				->exec()
				->fetchObject()
			))
			{
				$this->repo[$code] = new Package($code, $data);
			}
		}

		return $this->repo[$code] ?? null;
	}

	public function getAll(): iterable
	{
		$dbResult = Baas\Model\PackageTable::query()
			->setSelect(['*'])
			->setOrder(['SORT' => 'ASC'])
			->setCacheTtl(86400)
			->exec()
		;

		while ($packageObject = $dbResult->fetchObject())
		{
			yield $this->getByCode($packageObject['CODE'], $packageObject);
		}
	}

	public function getByService(Service $service): array
	{
		$dbResult = Baas\Model\PackageTable::query()
			->setSelect(['*'])
			->where('SERVICE_IN_PACKAGE.SERVICE_CODE', $service->getCode())
			->setOrder(['SORT' => 'ASC'])
			->setCacheTtl(86400)
			->exec()
		;

		$packages = [];
		while ($packageObject = $dbResult->fetchObject())
		{
			$packages[] = $this->getByCode($packageObject['CODE'], $packageObject);
		}

		return $packages;
	}
}
