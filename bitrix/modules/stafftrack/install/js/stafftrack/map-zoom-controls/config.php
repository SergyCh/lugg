<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
    die();
}

return [
    'js' => './dist/map-zoom-controls.bundle.js',
    'css' => './dist/map-zoom-controls.bundle.css',
    'rel' => [
		'location.core',
		'main.core',
		'main.core.events',
		'ui.icon-set.api.core',
		'ui.icon-set.main',
		'ui.icon-set.solid',
	],
    'skip_core' => false,
];
