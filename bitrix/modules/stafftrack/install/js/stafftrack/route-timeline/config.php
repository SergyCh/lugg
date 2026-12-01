<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
    die();
}

return [
    'js' => './dist/route-timeline.bundle.js',
    'css' => './dist/route-timeline.bundle.css',
    'rel' => [
		'main.core',
		'stafftrack.route-view',
		'ui.icon-set.api.core',
		'ui.icon-set.api.vue',
		'ui.icon-set.outline',
		'ui.system.skeleton.vue',
		'ui.system.typography.vue',
		'ui.vue3',
		'ui.vue3.components.avatar',
		'ui.vue3.components.button',
	],
    'skip_core' => false,
];
