<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

$arActivityDescription = [
	'NAME' => 'Луггар: Комментарий в бизнес-процесс элемента',
	'DESCRIPTION' => 'Добавляет комментарий от указанного сотрудника в запущенные бизнес-процессы другого элемента',
	'TYPE' => 'activity',
	'CLASS' => 'LuggarWorkflowComment',
	'JSCLASS' => 'BizProcActivity',
	'CATEGORY' => [
        			'ID' => 'other',
                	'OWN_ID' => 'luggar',
                	'OWN_NAME' => 'Луггар',
        	],
	'RETURN' => [
		'CommentsAdded' => [
			'NAME' => 'Добавлено комментариев',
			'TYPE' => 'int',
		],
	],
];
