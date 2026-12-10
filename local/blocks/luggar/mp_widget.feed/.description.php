<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

use Bitrix\Landing\Vibe\Vibe;
use Bitrix\Main\Localization\Loc;

return [
	'block' => [
		'name' => Loc::getMessage('LUGGAR_BLOCK_WIDGET_FEED_NAME'),
		'type' => ['vibe'],
		'section' => ['widgets_company_life'],
		'disableEditButton' => Vibe::isUseDemoData(),
	],
	'nodes' => [
		// Системный компонент из белого списка AllowedComponents, вёрстка и данные — наш шаблон luggar_feed
		'bitrix:landing.blocks.mp_widget.livefeed' => [
			'type' => 'component',
			'extra' => [
				'editable' => [
					'TITLE' => [],
					// visual
					'COLOR_HEADERS' => [
						'style' => true,
					],
					'COLOR_BG' => [
						'style' => true,
					],
				],
			],
		],
	],
	'style' => [
		'block' => [
			'type' => ['widget', 'font-family'],
		],
	],
];
