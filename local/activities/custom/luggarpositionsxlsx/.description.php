<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

$arActivityDescription = [
	'NAME' => 'Позиции из xlsx (СЗ)',
	'DESCRIPTION' => 'Читает файл xlsx со списком позиций (позиция, количество, сумма) и возвращает данные для Word и отображения',
	'TYPE' => 'activity',
	'CLASS' => 'LuggarPositionsXlsx',
	'JSTYPE' => 'BizProcActivity',
	'CATEGORY' => [
    			'ID' => 'other',
            	'OWN_ID' => 'luggar',
            	'OWN_NAME' => 'Луггар',
    	],
	'RETURN' => [
		'Count' => ['NAME' => 'Позиций', 'TYPE' => 'int'],
		'MissingSum' => ['NAME' => 'Позиций без суммы', 'TYPE' => 'int'],
		'Total' => ['NAME' => 'Итого, число', 'TYPE' => 'double'],
		'TotalText' => ['NAME' => 'Итого, текст', 'TYPE' => 'string'],
		'ItemsJson' => ['NAME' => 'Позиции (JSON)', 'TYPE' => 'text'],
		'Html' => ['NAME' => 'Таблица (HTML)', 'TYPE' => 'text'],
		'Bb' => ['NAME' => 'Таблица (BB-код)', 'TYPE' => 'text'],
		'ErrorText' => ['NAME' => 'Текст ошибки', 'TYPE' => 'text'],
	],
];
