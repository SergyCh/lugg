<?php

declare(strict_types=1);

namespace Bitrix\Crm\V2\Infrastructure\Rest\CustomController;

use Bitrix\Crm\V2\Infrastructure\Rest\CustomController\Activity\Mail;
use Bitrix\Crm\V2\Infrastructure\Rest\CustomController\Timeline\Activity\Email\Email;
use Bitrix\Crm\V2\Infrastructure\Rest\Dto\Timeline\Activity\Email\EmailActivityDto;
use Bitrix\Crm\V2\Public\OwnerType;
use Bitrix\Rest\V3\Dto\Generator;
use Bitrix\Rest\V3\Schema\ControllerData;
use Bitrix\Rest\V3\Schema\GeneratedDto;
use Bitrix\Rest\V3\Schema\MethodDescription;

class SchemaProvider extends \Bitrix\Rest\V3\Schema\SchemaProvider
{
	protected const MODULE = 'crm';

	/**
	 * The route-config contract intentionally matches the canonical CRM/V2 provider.
	 * Item routes are added by the CRM/V2 item feature together with their runtime dependencies.
	 */
	protected array $routesConfig = [
		'crm.activity.mail.getContent' => [
			'controller' => Mail::class,
			'method' => 'getContent',
			'dtoFqcn' => EmailActivityDto::class,
		],
		'crm.activity.mail.getThread' => [
			'controller' => Mail::class,
			'method' => 'getThread',
			'dtoFqcn' => EmailActivityDto::class,
		],
		'crm.activity.mail.reply' => [
			'controller' => Mail::class,
			'method' => 'reply',
			'dtoFqcn' => EmailActivityDto::class,
		],
		'crm.deal.timeline.activity.email.list' => [
			'controller' => Email::class,
			'method' => 'list',
			'dtoFqcn' => EmailActivityDto::class,
			'entityTypeId' => OwnerType::DEAL,
		],
		'crm.deal.timeline.activity.email.send' => [
			'controller' => Email::class,
			'method' => 'send',
			'dtoFqcn' => EmailActivityDto::class,
			'entityTypeId' => OwnerType::DEAL,
		],
		'crm.lead.timeline.activity.email.list' => [
			'controller' => Email::class,
			'method' => 'list',
			'dtoFqcn' => EmailActivityDto::class,
			'entityTypeId' => OwnerType::LEAD,
		],
		'crm.lead.timeline.activity.email.send' => [
			'controller' => Email::class,
			'method' => 'send',
			'dtoFqcn' => EmailActivityDto::class,
			'entityTypeId' => OwnerType::LEAD,
		],
		'crm.contact.timeline.activity.email.list' => [
			'controller' => Email::class,
			'method' => 'list',
			'dtoFqcn' => EmailActivityDto::class,
			'entityTypeId' => OwnerType::CONTACT,
		],
		'crm.contact.timeline.activity.email.send' => [
			'controller' => Email::class,
			'method' => 'send',
			'dtoFqcn' => EmailActivityDto::class,
			'entityTypeId' => OwnerType::CONTACT,
		],
		'crm.company.timeline.activity.email.list' => [
			'controller' => Email::class,
			'method' => 'list',
			'dtoFqcn' => EmailActivityDto::class,
			'entityTypeId' => OwnerType::COMPANY,
		],
		'crm.company.timeline.activity.email.send' => [
			'controller' => Email::class,
			'method' => 'send',
			'dtoFqcn' => EmailActivityDto::class,
			'entityTypeId' => OwnerType::COMPANY,
		],
	];

	public function getControllersData(): array
	{
		return $this->buildControllersDataFromRoutesConfig($this->routesConfig);
	}

	public function getDataForDtoGeneration(): array
	{
		$dtoMapByFqcn = [];
		foreach ($this->routesConfig as $routeConfig)
		{
			$generatedDto = $this->generateDtoFromRouteConfig($routeConfig);
			if ($generatedDto instanceof GeneratedDto)
			{
				$dtoMapByFqcn[$generatedDto->namespace . '\\' . $generatedDto->className] = $generatedDto;
			}
		}

		return array_values($dtoMapByFqcn);
	}

	protected function buildControllersDataFromRoutesConfig(array $routesConfig): array
	{
		$methodDescriptionsControllerMap = [];
		foreach ($routesConfig as $actionUri => $routeConfig)
		{
			if (!isset($routeConfig['controller'], $routeConfig['method']))
			{
				continue;
			}

			$controllerFqcn = $routeConfig['controller'];
			$generatedDto = $this->generateDtoFromRouteConfig($routeConfig);
			if ($generatedDto instanceof GeneratedDto)
			{
				$dtoFqcn = Generator::generateByDto($generatedDto);
			}
			else
			{
				$dtoFqcn = $routeConfig['dtoFqcn'] ?? null;
			}

			$methodDescriptionsControllerMap[$controllerFqcn][] = new MethodDescription(
				module: self::MODULE,
				controllerFqcn: $controllerFqcn,
				method: $routeConfig['method'],
				dtoFqcn: $dtoFqcn,
				scopes: $routeConfig['scopes'] ?? $this->buildScopes($actionUri),
				actionUri: $actionUri,
				queryParams: $this->buildQueryParamsFromRouteConfig($routeConfig),
			);
		}

		$controllersData = [];
		foreach ($methodDescriptionsControllerMap as $controllerFqcn => $methodDescriptions)
		{
			$controllersData[] = new ControllerData(
				module: self::MODULE,
				controllerFqcn: $controllerFqcn,
				methods: $methodDescriptions,
			);
		}

		return $controllersData;
	}

	protected function generateDtoFromRouteConfig(array $routeConfig): ?GeneratedDto
	{
		$isValidDtoGenerator =
			isset($routeConfig['dtoGenerator'])
			&& class_exists($routeConfig['dtoGenerator'])
			&& is_subclass_of($routeConfig['dtoGenerator'], DtoGeneratorInterface::class)
		;
		if (!$isValidDtoGenerator)
		{
			return null;
		}

		$dtoGeneratorArgs = $this->buildDtoGeneratorArgsFromRouteConfig($routeConfig);
		/** @var DtoGeneratorInterface $dtoGenerator */
		$dtoGenerator = new $routeConfig['dtoGenerator']();

		return $dtoGenerator->generate(...$dtoGeneratorArgs);
	}

	protected function buildDtoGeneratorArgsFromRouteConfig(array $routeConfig): array
	{
		$dtoGeneratorArgs = $routeConfig['dtoGeneratorArgs'] ?? [];
		if (isset($routeConfig['entityTypeId']) && !isset($dtoGeneratorArgs['entityTypeId']))
		{
			$dtoGeneratorArgs['entityTypeId'] = $routeConfig['entityTypeId'];
		}

		return $dtoGeneratorArgs;
	}

	protected function buildScopes(string $actionUri): array
	{
		$scopes = [];
		$parts = explode('.', $actionUri);
		$scope = '';
		foreach ($parts as $part)
		{
			if ($part === '')
			{
				continue;
			}

			$scope = $scope === '' ? $part : $scope . '.' . $part;
			$scopes[] = $scope;
		}

		return $scopes;
	}

	protected function buildQueryParamsFromRouteConfig(array $routeConfig): ?array
	{
		$queryParams = $routeConfig['queryParams'] ?? null;
		if (isset($routeConfig['entityTypeId']) && !isset($queryParams['entityTypeId']))
		{
			$queryParams['entityTypeId'] = $routeConfig['entityTypeId'];
		}

		return $queryParams;
	}
}
