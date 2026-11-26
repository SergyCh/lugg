<?php

if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

$arActivityDescription = [
	'NAME' => 'Согласование (динамический состав)',
	'DESCRIPTION' => 'Согласование, у которого состав согласующих можно менять на ходу, без перезапуска процесса. Состав берётся из поля документа.',
	'TYPE' => 'activity',
	'CLASS' => 'DynamicApproveActivity',
	'JSCLASS' => 'BizProcActivity',
	'CATEGORY' => [
    			'ID' => 'other',
            	'OWN_ID' => 'luggar',
            	'OWN_NAME' => 'Луггар',
    	],
	'RETURN' => [
		'Comments' => [
			'NAME' => 'Комментарии согласующих',
			'TYPE' => 'string',
		],
		'VotedCount' => [
			'NAME' => 'Проголосовало',
			'TYPE' => 'int',
		],
		'TotalCount' => [
			'NAME' => 'Всего согласующих',
			'TYPE' => 'int',
		],
		'LastApprover' => [
			'NAME' => 'Последний проголосовавший',
			'TYPE' => 'user',
		],
		'LastApproverComment' => [
			'NAME' => 'Комментарий последнего',
			'TYPE' => 'string',
		],
		'UserApprovers' => [
			'NAME' => 'Согласовали',
			'TYPE' => 'user',
			'MULTIPLE' => 'Y',
		],
		'UserRejecters' => [
			'NAME' => 'Отправили на доработку',
			'TYPE' => 'user',
			'MULTIPLE' => 'Y',
		],
	],
];
