<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

$arActivityDescription = [
	'NAME' => 'Список присутствовавших (PDF/Word)',
	'DESCRIPTION' => 'Формирует по шаблону список присутствовавших на совещании со статусом подписи и сохраняет его на Диск в PDF или Word',
	'TYPE' => 'activity',
	'CLASS' => 'LuggarAttendeesList',
	'JSCLASS' => 'BizProcActivity',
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
			'NAME' => 'Количество строк',
			'TYPE' => 'int',
		],
		'ErrorText' => [
			'NAME' => 'Текст ошибки',
			'TYPE' => 'string',
		],
	],
];
