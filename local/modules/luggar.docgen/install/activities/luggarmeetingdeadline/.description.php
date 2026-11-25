<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

$arActivityDescription = [
	'NAME' => 'Срок по расписанию (день недели и время)',
	'DESCRIPTION' => 'Считает, через сколько часов наступит ближайший заданный день недели и время',
	'TYPE' => 'activity',
	'CLASS' => 'LuggarMeetingDeadline',
	'JSCLASS' => 'BizProcActivity',
	'CATEGORY' => [
    			'ID' => 'other',
            	'OWN_ID' => 'luggar',
            	'OWN_NAME' => 'Луггар',
    	],
	'RETURN' => [
		'Hours' => [
			'NAME' => 'Часов до срока (целое, с округлением вверх)',
			'TYPE' => 'int',
		],
		'DeadlineText' => [
			'NAME' => 'Срок: дата и время текстом',
			'TYPE' => 'string',
		],
		'NowText' => [
			'NAME' => 'Текущее время, от которого считали',
			'TYPE' => 'string',
		],
		'ErrorText' => [
			'NAME' => 'Текст ошибки',
			'TYPE' => 'string',
		],
	],
];
