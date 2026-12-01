<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
    die();
}

return [
    'js' => './dist/zone-time.bundle.js',
    'css' => './dist/zone-time.bundle.css',
    'rel' => [
		'main.core',
		'main.date',
	],
    'skip_core' => false,
];
