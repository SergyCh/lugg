<?php

if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

$arActivityDescription = [
	'NAME' => 'Исключить пользователей из поля',
	'DESCRIPTION' => 'Убирает из поля «Пользователь» документа указанных пользователей (например, руководителя и ФД из дополнительных согласующих) и пишет об этом в историю.',
	'TYPE' => 'activity',
	'CLASS' => 'LuggarExcludeUsers',
	'JSCLASS' => 'BizProcActivity',
	'CATEGORY' => [
		'ID' => 'other',
		'OWN_ID' => 'luggar',
		'OWN_NAME' => 'Луггар',
	],
	'RETURN' => [
		'Removed' => ['NAME' => 'Исключённые пользователи', 'TYPE' => 'user', 'MULTIPLE' => 'Y'],
		'RemovedCount' => ['NAME' => 'Сколько исключено', 'TYPE' => 'int'],
		'LeftCount' => ['NAME' => 'Сколько осталось в поле', 'TYPE' => 'int'],
	],
];
