<?php

if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

$arActivityDescription = [
	'NAME' => 'Разбор сканов (QR)',
	'DESCRIPTION' => 'Читает QR-коды на страницах сканов, делит пачку на документы и кладёт каждый в поле документа своего процесса.',
	'TYPE' => 'activity',
	'CLASS' => 'LuggarScanSplit',
	'JSCLASS' => 'BizProcActivity',
	'CATEGORY' => [
		'ID' => 'other',
		'OWN_ID' => 'luggar',
		'OWN_NAME' => 'Луггар',
	],
	'RETURN' => [
		'DoneCount' => ['NAME' => 'Разложено документов', 'TYPE' => 'int'],
		'ManualPages' => ['NAME' => 'Нераспознанных страниц', 'TYPE' => 'int'],
		'Report' => ['NAME' => 'Отчёт', 'TYPE' => 'text'],
		'ErrorText' => ['NAME' => 'Текст ошибки', 'TYPE' => 'text'],
	],
];
