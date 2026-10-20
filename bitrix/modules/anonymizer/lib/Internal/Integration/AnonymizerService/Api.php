<?php

declare(strict_types=1);

namespace Bitrix\Anonymizer\Internal\Integration\AnonymizerService;

use Bitrix\Anonymizer\Internal\Services\Portal\Region;
use Bitrix\Main\Web\Uri;

class Api
{
	private Region $portalRegion;

	public function __construct(?Region $portalRegion = null)
	{
		$this->portalRegion = $portalRegion ?? new Region();
	}

	private function getServiceUrl(): string
	{
		// todo: change to battle services!!!!
		return 'http://localhost:9101/';

		$url = 'https://anonymizer-de-01.bitrix.info/';
		if ($this->portalRegion->isCis($this->portalRegion->getRegion() ?? ''))
		{
			$url = 'https://anonymizer-ruv-01.bitrix24.tech';
		}

		return $url;
	}

	public function getRequestUri(string $path): Uri
	{
		$uri = new Uri($this->getServiceUrl());
		$uri->setPath($path);

		return $uri;
	}
}