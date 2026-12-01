<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
    die();
}

return [
    'js' => './dist/profile-location-block.bundle.js',
    'css' => './dist/profile-location-block.bundle.css',
    'rel' => [
		'main.core',
		'main.sidepanel',
		'stafftrack.snapshot-pin',
		'stafftrack.zone-time',
		'ui.design-tokens',
		'ui.design-tokens.air',
		'ui.system.skeleton',
	],
    'skip_core' => false,
];
