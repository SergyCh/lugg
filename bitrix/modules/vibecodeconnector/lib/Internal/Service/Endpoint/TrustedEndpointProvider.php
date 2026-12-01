<?php

declare(strict_types=1);

namespace Bitrix\Vibecodeconnector\Internal\Service\Endpoint;

use Bitrix\Main\Web\Uri;
use Bitrix\Vibecodeconnector\Internal\Repository\Pairing\PairingRepository;
use Bitrix\Vibecodeconnector\Internal\Service\Auth\CloudSharedVerifier;

final class TrustedEndpointProvider
{
	private const CLOUD_ISS = 'vibecode';

	public function __construct(
		private readonly PairingRepository $pairingRepository = new PairingRepository(),
		private readonly BaseEndpointProvider $baseEndpointProvider = new BaseEndpointProvider(),
		private readonly CloudEndpointProvider $cloudEndpointProvider = new CloudEndpointProvider(),
		private readonly CloudSharedVerifier $cloudSharedVerifier = new CloudSharedVerifier(),
	) {
	}

	public function getTrustedOrigins(): array
	{
		$urls = [$this->baseEndpointProvider->getBaseUrl()];
		if ($this->cloudSharedVerifier->isApplicable(self::CLOUD_ISS))
		{
			$urls[] = $this->cloudEndpointProvider->getCloudUrl();
		}
		$urls = [...$urls, ...$this->pairingRepository->listEndpointUrls()];

		$origins = array_values(array_unique(array_filter(array_map(
			$this->normalizeOrigin(...),
			$urls,
		))));
		sort($origins, SORT_STRING);

		return $origins;
	}

	public function normalizeOrigin(string $url): ?string
	{
		try
		{
			$uri = new Uri($url);
		}
		catch (\ValueError)
		{
			return null;
		}

		$scheme = $uri->getScheme();
		$host = $uri->getHost();
		if ($scheme === '' || $host === '')
		{
			return null;
		}

		$port = $uri->getPort();
		if ($port !== null && ($port <= 0 || $port > 65535))
		{
			return null;
		}

		$origin = $scheme . '://' . $host;
		if ($port !== null)
		{
			$origin .= ':' . $port;
		}

		return $origin;
	}
}
