<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
 die();
}
use Bitrix\Main\Loader;

$aMenuLinks = [];
if (Loader::includeModule('intranet'))
{
 $aMenuLinks = \Bitrix\Intranet\Site\Sections\AutomationSection::getBizProcSubMenu();
}

// Свой пункт: задания с расширенным фильтром
$aMenuLinks[] = [
 'Задания с фильтром',
 SITE_DIR . 'bizproc/tasks_ext/',
 [],
 ['menu_item_id' => 'menu_bizproc_tasks_ext'],
 '',
];