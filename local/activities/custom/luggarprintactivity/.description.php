<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

$arActivityDescription = [
	'NAME' => 'Отправить на печать (PDF)',
	'DESCRIPTION' => 'Отправляет PDF-файл на сетевой принтер через CUPS (lp) на сервере портала',
	'TYPE' => 'activity',
	'CLASS' => 'LuggarPrintActivity',
	'JSCLASS' => 'BizProcActivity',
	'CATEGORY' => [
    			'ID' => 'other',
            	'OWN_ID' => 'luggar',
            	'OWN_NAME' => 'Луггар',
    	],
	'RETURN' => [
		'Printed' => [
			'NAME' => 'Отправлено на печать',
			'TYPE' => 'bool',
		],
		'JobId' => [
			'NAME' => 'ID задания печати',
			'TYPE' => 'string',
		],
		'ErrorText' => [
			'NAME' => 'Текст ошибки печати',
			'TYPE' => 'string',
		],
	],
];
