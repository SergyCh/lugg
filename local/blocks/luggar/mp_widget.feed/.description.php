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
		'luggar:landing.blocks.mp_widget.feed' => [
			'type' => 'component',
			'extra' => [
				'editable' => [
					'TITLE' => [],
					'COUNT' => [],
					'BUTTON' => [],
					// visual
					'COLOR_HEADERS' => [
						'style' => true,
					],
					'COLOR_BG' => [
						'style' => true,
					],
					'COLOR_ACCENT' => [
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
