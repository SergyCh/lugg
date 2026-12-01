<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

return [
	'js' => './dist/offices.bundle.js',
	'css' => './dist/offices.bundle.css',
	'rel' => [
		'location.check-in',
		'location.core',
		'location.osm',
		'location.osm.check-in-maplibre',
		'location.source',
		'main.core',
		'main.core.events',
		'main.polyfill.intersectionobserver',
		'main.popup',
		'main.sidepanel',
		'pull.client',
		'stafftrack.map-zoom-controls',
		'ui.a11y',
		'ui.avatar',
		'ui.buttons',
		'ui.icon-set.api.core',
		'ui.icon-set.outline',
		'ui.icon-set.solid',
		'ui.notification',
		'ui.system.illustration',
		'ui.system.input',
		'ui.system.menu',
		'ui.system.skeleton',
	],
	'skip_core' => false,
	'settings' => [
		'pathToUser' => \Bitrix\Main\Config\Option::get(
			'intranet',
			'path_user',
			'/company/personal/user/#USER_ID#/',
			defined('SITE_ID') ? SITE_ID : false,
		),
	],
];
