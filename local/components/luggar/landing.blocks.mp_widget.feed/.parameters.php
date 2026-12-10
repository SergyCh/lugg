<?php

if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

use Bitrix\Main\Localization\Loc;

$arComponentParameters = [
	'PARAMETERS' => [
		'TITLE' => [
			'NAME' => Loc::getMessage('LUGGAR_WIDGET_FEED_PARAM_TITLE_NAME'),
			'TYPE' => 'STRING',
			'DEFAULT' => Loc::getMessage('LUGGAR_WIDGET_FEED_TITLE_DEFAULT_VALUE'),
		],
		'COUNT' => [
			'NAME' => Loc::getMessage('LUGGAR_WIDGET_FEED_PARAM_COUNT_NAME'),
			'TYPE' => 'LIST',
			'MULTIPLE' => 'N',
			'VALUES' => [
				'3' => '3',
				'4' => '4',
				'5' => '5',
				'6' => '6',
				'8' => '8',
				'10' => '10',
			],
			'DEFAULT' => '6',
		],
		'BUTTON' => [
			'NAME' => Loc::getMessage('LUGGAR_WIDGET_FEED_PARAM_BUTTON_NAME'),
			'TYPE' => 'STRING',
			'DEFAULT' => Loc::getMessage('LUGGAR_WIDGET_FEED_BUTTON_DEFAULT_VALUE'),
		],
		'COLOR_BG' => [
			'NAME' => Loc::getMessage('LUGGAR_WIDGET_FEED_PARAM_BG_NAME'),
			'TYPE' => 'CUSTOM',
			'JS_EVENT' => 'initColorField',
		],
		'COLOR_ACCENT' => [
			'NAME' => Loc::getMessage('LUGGAR_WIDGET_FEED_PARAM_ACCENT_NAME'),
			'TYPE' => 'CUSTOM',
			'JS_EVENT' => 'initColorField',
		],
	],
];

$parentComponentParameters = @\CComponentUtil::GetComponentProps(
	'bitrix:landing.blocks.mp_widget.base',
);
$arComponentParameters['PARAMETERS'] = array_merge(
	$parentComponentParameters['PARAMETERS'] ?? [],
	$arComponentParameters['PARAMETERS']
);

$arComponentParameters['PARAMETERS']['COLOR_HEADERS']['DEFAULT'] = 'var(--primary)';
$arComponentParameters['PARAMETERS']['COLOR_BG']['DEFAULT'] = '#f3fbfe';
$arComponentParameters['PARAMETERS']['COLOR_ACCENT']['DEFAULT'] = 'var(--primary)';
