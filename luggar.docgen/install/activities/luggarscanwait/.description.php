<?php

if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

$arActivityDescription = [
	'NAME' => 'Ожидание скана документа',
	'DESCRIPTION' => 'Процесс стоит, пока «Разбор сканов» не положит подписанный скан в поле документа.',
	'TYPE' => 'activity',
	'CLASS' => 'LuggarScanWait',
	'JSCLASS' => 'BizProcActivity',
	'CATEGORY' => [
		'ID' => 'other',
		'OWN_ID' => 'luggar',
		'OWN_NAME' => 'Луггар',
	],
	'RETURN' => [
		'FileName' => ['NAME' => 'Имя файла скана', 'TYPE' => 'string'],
		'Pages' => ['NAME' => 'Страниц в скане', 'TYPE' => 'int'],
		'ObjectId' => ['NAME' => 'ID файла на Диске', 'TYPE' => 'int'],
	],
];
