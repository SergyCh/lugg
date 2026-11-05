<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

$arActivityDescription = [
	'NAME' => 'Служебная записка Word (по шаблону)',
	'DESCRIPTION' => 'Заполняет шаблон служебной записки: метки, таблица позиций и лист согласования; сохраняет файл на Диск',
	'TYPE' => 'activity',
	'CLASS' => 'LuggarSzNword',
	'JSTYPE' => 'BizProcActivity',
	'CATEGORY' => [
		'ID' => 'document',
	],
	'RETURN' => [
		'ObjectId' => ['NAME' => 'ID файла на Диске', 'TYPE' => 'int'],
		'FileName' => ['NAME' => 'Имя файла', 'TYPE' => 'string'],
		'RowsCount' => ['NAME' => 'Позиций в таблице', 'TYPE' => 'int'],
		'Unknown' => ['NAME' => 'Метки шаблона без значения', 'TYPE' => 'string'],
		'ErrorText' => ['NAME' => 'Текст ошибки', 'TYPE' => 'text'],
	],
];
