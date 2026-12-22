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
