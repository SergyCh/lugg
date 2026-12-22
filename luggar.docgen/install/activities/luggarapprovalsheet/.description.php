<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

$arActivityDescription = [
	'NAME' => 'Лист согласования (Word, PDF)',
	'DESCRIPTION' => 'Формирует лист согласования в формате Word или PDF для любого числа согласующих и сохраняет его на Диск',
	'TYPE' => 'activity',
	'CLASS' => 'LuggarApprovalSheet',
	'JSTYPE' => 'BizProcActivity',
	'CATEGORY' => [
    			'ID' => 'other',
            	'OWN_ID' => 'luggar',
            	'OWN_NAME' => 'Луггар',
    	],
	'RETURN' => [
		'ObjectId' => [
			'NAME' => 'ID файла на Диске',
			'TYPE' => 'int',
		],
		'FileName' => [
			'NAME' => 'Имя файла',
			'TYPE' => 'string',
		],
		'RowsCount' => [
			'NAME' => 'Строк в листе',
			'TYPE' => 'int',
		],
		'ErrorText' => [
			'NAME' => 'Текст ошибки',
			'TYPE' => 'string',
		],
		'Warning' => [
			'NAME' => 'Замечание (PDF не получился, сохранён Word)',
			'TYPE' => 'string',
		],
	],
];
