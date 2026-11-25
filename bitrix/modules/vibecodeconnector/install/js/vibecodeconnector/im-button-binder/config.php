<?php

if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

use Bitrix\Main\Engine\CurrentUser;
use Bitrix\Main\Loader;
use Bitrix\Vibecodeconnector\Infrastructure\Integration\Main\CatalogOnboardingSpotlight;
use Bitrix\Vibecodeconnector\Internal\Integration\Bitrix24\VibePlusCatalogUpsellProvider;
use Bitrix\Vibecodeconnector\Public\Provider\CatalogProvider;

$previewUserId = null;
$rawPreview = $_GET['previewUserId'] ?? null;
if (is_numeric($rawPreview) && (int)$rawPreview > 0)
{
	$previewUserId = (int)$rawPreview;
}

$catalogMustBeShown = false;
$newAppsCount = 0;
$vibePlusPromoterCode = null;
if (Loader::includeModule('vibecodeconnector'))
{
	$userId = (int)CurrentUser::get()->getId();
	if ($userId > 0)
	{
		$vibePlusPromoterCode = (new VibePlusCatalogUpsellProvider())->getPromoterCode($userId);
		if ($vibePlusPromoterCode === null)
		{
			$catalogMustBeShown = (new CatalogOnboardingSpotlight())->isAvailableForUser($userId);

			$countUserId = ($previewUserId !== null && $previewUserId !== $userId && CurrentUser::get()->isAdmin())
				? $previewUserId
				: $userId;
			$newAppsCount = (new CatalogProvider())->countNewAppsForUser($countUserId);
		}
	}
}

if ($vibePlusPromoterCode !== null)
{
	// When the catalog will not open, the binder must not be able to query it on behalf of anyone.
	$previewUserId = null;
}

return [
	'js' => './dist/binder.bundle.js',
	'css' => './dist/binder.bundle.css',
	'rel' => [
		'main.core',
		'main.core.events',
		'ui.info-helper',
	],
	'settings' => [
		'previewUserId' => $previewUserId,
		'catalog_must_be_shown' => $catalogMustBeShown,
		'newAppsCount' => $newAppsCount,
		'vibePlusPromoterCode' => $vibePlusPromoterCode,
	],
	'skip_core' => false,
];
