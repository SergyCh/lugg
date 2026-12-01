<?php

use Bitrix\Ui\Public\Services\Copilot\CopilotNameService;

if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

if (
	!CBXFeatures::IsFeatureEnabled('timeman')
	|| !\Bitrix\Main\Loader::includeModule('timeman')
	|| !\Bitrix\Main\Loader::includeModule('stafftrack')
	|| !CTimeMan::CanUse()
)
{
	return [];
}

$showAiReportsFeature = false;

$isGeoFeaturesAvailable = \Bitrix\StaffTrack\Feature::isGeoFeaturesAvailableByRegion();

$copilotName = 'BitrixGPT';
if (\Bitrix\Main\Loader::includeModule('ui'))
{
	$copilotName = (new CopilotNameService())->getCopilotName();
}

return [
	'js' => 'dist/checkin-onboarding-banner.bundle.js',
	'css' => 'dist/checkin-onboarding-banner.bundle.css',
	'rel' => [
		'main.core',
		'main.popup',
		'ui.icon-set.api.vue',
		'ui.vue3',
		'ui.vue3.components.button',
	],
	'skip_core' => false,
	'settings' => [
		'showAiReportsFeature' => $showAiReportsFeature,
		'isGeoFeaturesAvailable' => $isGeoFeaturesAvailable,
		'copilotName' => $copilotName,
	],
];
