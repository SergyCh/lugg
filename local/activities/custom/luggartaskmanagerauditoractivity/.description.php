<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

use Bitrix\Main\Localization\Loc;

Loc::loadMessages(__FILE__);

$arActivityDescription = [
	'NAME' => Loc::getMessage('LUGGAR_TMA_NAME'),
	'DESCRIPTION' => Loc::getMessage('LUGGAR_TMA_DESC'),
	'TYPE' => ['activity', 'robot_activity'],
	'CLASS' => 'LuggarTaskManagerAuditorActivity',
	'JSCLASS' => 'BizProcActivity',
	'CATEGORY' => [
    			'ID' => 'other',
            	'OWN_ID' => 'luggar',
            	'OWN_NAME' => 'Луггар',
    	],
	'ROBOT_SETTINGS' => [
		'TITLE' => Loc::getMessage('LUGGAR_TMA_NAME'),
		'GROUP' => ['employeeControl'],
		'CATEGORY' => 'employee',
	],
	// Показываем робота только для документов модуля tasks.
	// Если в вашей версии робот не появился в «Задачи → Роботы»,
	// закомментируйте блок FILTER и проверьте снова.
	'FILTER' => [
		'INCLUDE' => [
			['tasks'],
		],
	],
];
