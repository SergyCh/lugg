<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
    die();
}

return [
    'js' => './dist/route-view.bundle.js',
    'css' => './dist/route-view.bundle.css',
    'rel' => [
		'location.check-in',
		'main.core',
		'stafftrack.zone-time',
	],
    'skip_core' => false,
];
