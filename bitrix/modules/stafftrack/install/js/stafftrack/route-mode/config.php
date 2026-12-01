<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
    die();
}

return [
    'js' => './dist/route-mode.bundle.js',
    'css' => './dist/route-mode.bundle.css',
    'rel' => [
		'location.check-in',
		'location.core',
		'main.core',
		'main.core.events',
		'pull.client',
		'stafftrack.route-view',
		'ui.buttons',
	],
    'skip_core' => false,
];
