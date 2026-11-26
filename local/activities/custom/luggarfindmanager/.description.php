<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

$arActivityDescription = [
	'NAME' => 'Найти руководителя из группы',
	'DESCRIPTION' => 'Поднимается по цепочке руководителей сотрудника и возвращает первого, кто входит в указанную группу',
	'TYPE' => 'activity',
	'CLASS' => 'LuggarFindManager',
	'JSTYPE' => 'BizProcActivity',
	'CATEGORY' => [
    			'ID' => 'other',
            	'OWN_ID' => 'luggar',
            	'OWN_NAME' => 'Луггар',
    	],
	'RETURN' => [
		'Found' => ['NAME' => 'Найден (Y/N)', 'TYPE' => 'bool'],
		'ManagerId' => ['NAME' => 'Руководитель', 'TYPE' => 'user'],
		'Level' => ['NAME' => 'Уровень (1 = непосредственный)', 'TYPE' => 'int'],
		'Path' => ['NAME' => 'Пройденная цепочка', 'TYPE' => 'text'],
		'ErrorText' => ['NAME' => 'Текст ошибки', 'TYPE' => 'text'],
	],
];
