<?php

declare(strict_types=1);

namespace Bitrix\Vibecodeconnector\Infrastructure\Controller\Catalog\App;

use Bitrix\Main\DI\ServiceLocator;
use Bitrix\Main\Engine\ActionFilter;
use Bitrix\Main\Engine\Controller;
use Bitrix\Main\Engine\CurrentUser;
use Bitrix\Main\Web\Uri;
use Bitrix\Vibecodeconnector\Infrastructure\Controller\ActionFilter\CheckCatalogAvailability;
use Bitrix\Vibecodeconnector\Internal\Service\Catalog\OpenApp\ExternalAppLinkResolver;
use Bitrix\Vibecodeconnector\Public\Service\AvailabilityService;

final class ExternalLink extends Controller
{
	protected function getDefaultPreFilters(): array
	{
		return [
			...parent::getDefaultPreFilters(),
			new CheckCatalogAvailability(
				ServiceLocator::getInstance()->get(AvailabilityService::class),
			),
		];
	}

	public function configureActions(): array
	{
		$configureActions = parent::configureActions();
		$configureActions['resolve'] = [
			'-prefilters' => [
				ActionFilter\HttpMethod::class,
			],
			'+prefilters' => [
				new ActionFilter\HttpMethod([ActionFilter\HttpMethod::METHOD_POST]),
				new ActionFilter\CloseSession(),
			],
		];

		return $configureActions;
	}

	public function resolveAction(
		ExternalAppLinkResolver $resolver,
		CurrentUser $currentUser,
		string $url,
	): array
	{
		$host = $this->parseHost($url);
		if ($host === null)
		{
			return ['catalogItemId' => null];
		}

		return [
			'catalogItemId' => $resolver->resolve(
				$host,
				(int)$currentUser->getId(),
			),
		];
	}

	private function parseHost(string $url): ?string
	{
		try
		{
			$uri = new Uri($url);
		}
		catch (\ValueError)
		{
			return null;
		}

		if ($uri->getHost() === '')
		{
			return null;
		}

		$host = $uri->convertToPunycode();

		return is_string($host) ? mb_strtolower($host) : null;
	}
}
