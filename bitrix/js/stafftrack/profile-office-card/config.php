<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
    die();
}

return [
    'js' => './dist/profile-office-card.bundle.js',
    'css' => './dist/profile-office-card.bundle.css',
    'rel' => [
		'main.core',
		'main.sidepanel',
		'stafftrack.snapshot-pin',
		'ui.design-tokens',
		'ui.design-tokens.air',
		'ui.icon-set.outline',
		'ui.system.skeleton',
	],
    'skip_core' => false,
];
