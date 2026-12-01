<?php

declare(strict_types=1);

namespace Bitrix\Vibecodeconnector\Internal\Service\Catalog\OpenApp;

use Bitrix\Vibecodeconnector\Internal\Integration\Main\AccessCodes;
use Bitrix\Vibecodeconnector\Internal\Repository\Catalog\CatalogItemRepository;

final class ExternalAppLinkResolver
{
	public function __construct(
		private readonly CatalogItemRepository $catalogItemRepository = new CatalogItemRepository(),
		private readonly AccessCodes $accessCodes = new AccessCodes(),
	) {
	}

	public function resolve(string $viewHost, int $userId): ?int
	{
		if ($userId <= 0 || $viewHost === '')
		{
			return null;
		}

		return $this->catalogItemRepository->findIdByViewHost(
			$viewHost,
			$userId,
			$this->accessCodes->getUserCodes($userId),
		);
	}
}
