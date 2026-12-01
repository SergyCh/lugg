<?php

if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

return [
	'js' => 'dist/editor.bundle.js',
	'css' => 'dist/editor.bundle.css',
	'rel' => [
		'color_picker',
		'main.core',
		'main.core.events',
		'main.date',
		'note.analytics',
		'note.client',
		'note.permissions',
		'note.sidebar',
		'note.ui.action-menu',
		'note.ui.avatar-stack',
		'note.ui.document-history',
		'note.ui.document-list',
		'note.ui.hotkeys',
		'note.ui.loader',
		'note.ui.mention-chip',
		'note.ui.mobile-bridge',
		'note.ui.notify',
		'note.ui.theme-context',
		'pull.client',
		'translit',
		'ui.a11y',
		'ui.buttons',
		'ui.date-picker',
		'ui.entity-selector',
		'ui.icon-set.animated',
		'ui.icon-set.api.core',
		'ui.icon-set.api.vue',
		'ui.icon-set.outline',
		'ui.notification',
		'ui.system.input.vue',
		'ui.system.typography.vue',
		'ui.uploader.core',
		'ui.uploader.tile-widget',
		'ui.uploader.vue',
		'ui.video-service',
		'ui.viewer',
		'ui.vue3',
		'ui.vue3.bitrixvue',
		'ui.vue3.components.button',
	],
	'skip_core' => false,
];
