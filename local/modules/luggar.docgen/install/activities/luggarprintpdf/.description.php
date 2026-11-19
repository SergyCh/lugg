<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

$arActivityDescription = [
	'NAME' => 'Печать PDF на принтере (CUPS)',
	'DESCRIPTION' => 'Отправляет PDF-файл на выбранный принтер через CUPS сервера и возвращает признак успеха',
	'TYPE' => 'activity',
	'CLASS' => 'LuggarPrintPdf',
	'JSTYPE' => 'BizProcActivity',
	'CATEGORY' => [
		'ID' => 'document',
	],
	'RETURN' => [
		'Success' => ['NAME' => 'Успешно', 'TYPE' => 'bool'],
		'JobId' => ['NAME' => 'Номер задания CUPS', 'TYPE' => 'string'],
		'PrinterUsed' => ['NAME' => 'Принтер', 'TYPE' => 'string'],
		'ErrorText' => ['NAME' => 'Текст ошибки', 'TYPE' => 'text'],
	],
];
