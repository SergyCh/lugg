<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

$arActivityDescription = [
	'NAME' => 'СЗ на выдачу со склада (PDF)',
	'DESCRIPTION' => 'Формирует PDF служебной записки на выдачу со склада по шаблону: кому, дата, номер, таблица номенклатуры и (по желанию) лист согласования; сохраняет файл на Диск',
	'TYPE' => 'activity',
	'CLASS' => 'LuggarSzVydacha',
	'JSTYPE' => 'BizProcActivity',
	'CATEGORY' => [
    			'ID' => 'other',
            	'OWN_ID' => 'luggar',
            	'OWN_NAME' => 'Луггар',
    	],
	'RETURN' => [
		'ObjectId' => ['NAME' => 'ID файла на Диске (PDF, если сформирован, иначе Word)', 'TYPE' => 'int'],
		'PdfObjectId' => ['NAME' => 'ID PDF на Диске', 'TYPE' => 'int'],
		'DocxObjectId' => ['NAME' => 'ID Word на Диске', 'TYPE' => 'int'],
		'Warning' => ['NAME' => 'Предупреждение (например, PDF не сформирован)', 'TYPE' => 'text'],
		'FileName' => ['NAME' => 'Имя файла', 'TYPE' => 'string'],
		'RowsCount' => ['NAME' => 'Позиций в таблице', 'TYPE' => 'int'],
		'Unknown' => ['NAME' => 'Метки шаблона без значения', 'TYPE' => 'string'],
		'ErrorText' => ['NAME' => 'Текст ошибки', 'TYPE' => 'text'],
	],
];
