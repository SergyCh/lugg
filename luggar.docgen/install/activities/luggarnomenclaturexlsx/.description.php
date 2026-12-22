<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

$arActivityDescription = [
	'NAME' => 'Номенклатура из xlsx (склад)',
	'DESCRIPTION' => 'Читает файл xlsx со списком номенклатуры (наименование, единица, количество) и возвращает данные для задания и карточки',
	'TYPE' => 'activity',
	'CLASS' => 'LuggarNomenclatureXlsx',
	'JSTYPE' => 'BizProcActivity',
	'CATEGORY' => [
    			'ID' => 'other',
            	'OWN_ID' => 'luggar',
            	'OWN_NAME' => 'Луггар',
    	],
	'RETURN' => [
		'Count' => ['NAME' => 'Позиций', 'TYPE' => 'int'],
		'ItemsJson' => ['NAME' => 'Позиции (JSON)', 'TYPE' => 'text'],
		'Text' => ['NAME' => 'Список (текст)', 'TYPE' => 'text'],
		'Html' => ['NAME' => 'Таблица (HTML)', 'TYPE' => 'text'],
		'Bb' => ['NAME' => 'Таблица (BB-код)', 'TYPE' => 'text'],
		'ErrorText' => ['NAME' => 'Текст ошибки', 'TYPE' => 'text'],
	],
];
