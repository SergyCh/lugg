<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
    die();
}

return [
    'js' => './dist/office-form.bundle.js',
    'css' => './dist/office-form.bundle.css',
    'rel' => [
		'location.core',
		'location.osm',
		'location.osm.check-in-maplibre',
		'location.osm.maplibre',
		'location.source',
		'main.core',
		'main.core.events',
		'main.date',
		'main.sidepanel',
		'stafftrack.map-zoom-controls',
		'ui.a11y',
		'ui.buttons',
		'ui.date-picker',
		'ui.icon-set.api.vue',
		'ui.icon-set.outline',
		'ui.notification',
		'ui.sidepanel.layout',
		'ui.system.alert',
		'ui.system.alert.vue',
		'ui.system.dialog',
		'ui.system.input.vue',
		'ui.system.radiobutton',
		'ui.system.radiobutton.vue',
		'ui.system.typography.vue',
		'ui.uploader.core',
		'ui.uploader.tile-widget',
		'ui.uploader.vue',
		'ui.vue3',
		'ui.vue3.components.button',
		'ui.vue3.mixins.loc-mixin',
		'ui.vue3.pinia',
	],
    'skip_core' => false,
];
