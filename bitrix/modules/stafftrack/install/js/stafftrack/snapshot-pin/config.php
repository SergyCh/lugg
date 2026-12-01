<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
    die();
}

return [
    'js' => './dist/snapshot-pin.bundle.js',
    'css' => './dist/snapshot-pin.bundle.css',
    'rel' => [
		'main.core',
		'ui.design-tokens',
		'ui.design-tokens.air',
		'ui.icon-set.api.core',
		'ui.icon-set.outline',
	],
    'skip_core' => false,
];
