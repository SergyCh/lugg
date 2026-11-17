<?php

if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

return [
	'css' => 'dist/interface.bundle.css',
	'js' => 'dist/interface.bundle.js',
	'rel' => [
		'main.date',
		'calendar.sharing.analytics',
		'ui.entity-selector',
		'ui.avatar',
		'ui.icon-set.api.core',
		'ui.icon-set.actions',
		'main.qrcode',
		'ui.design-tokens',
		'main.popup',
		'main.loader',
		'ui.buttons',
		'ui.switcher',
		'ui.dialogs.messagebox',
		'calendar.util',
		'spotlight',
		'ui.tour',
		'ui.cnt',
		'ui.info-helper',
		'main.core.events',
		'main.core',
	],
	'skip_core' => false,
];
