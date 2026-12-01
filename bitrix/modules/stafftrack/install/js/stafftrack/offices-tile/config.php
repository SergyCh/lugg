<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
    die();
}

return [
    'js' => './dist/offices-tile.bundle.js',
    'css' => './dist/offices-tile.bundle.css',
    'rel' => [
		'main.core',
		'main.sidepanel',
		'ui.design-tokens',
		'ui.design-tokens.air',
		'ui.icon-set.api.core',
		'ui.icon-set.outline',
		'ui.system.chip',
	],
    'skip_core' => false,
];
