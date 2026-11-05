<?php

/**
 * Разовая регистрация слушателя в УЖЕ установленном модуле (без переустановки).
 * Запускать один раз из командной строки или через Настройки → Производительность → PHP-консоль:
 *
 *   php -f /local/modules/luggar.docgen/install/register_dynamicapprove.php
 *
 * Дальше правьте две опции модуля ниже (или через Option::set в консоли).
 */

use Bitrix\Main\Config\Option;
use Bitrix\Main\Loader;

if (php_sapi_name() === 'cli')
{
	$_SERVER['DOCUMENT_ROOT'] = $_SERVER['DOCUMENT_ROOT'] ?: realpath(__DIR__ . '/../../../..');
	define('NOT_CHECK_PERMISSIONS', true);
	define('NO_KEEP_STATISTIC', true);
	require $_SERVER['DOCUMENT_ROOT'] . '/bitrix/modules/main/include/prolog_before.php';
}

Loader::includeModule('luggar.docgen');

\Luggar\Docgen\Bizproc\DynamicApproveSync::registerEvents();

// ID нового списка и код свойства «адрес активности» — заменить на свои
Option::set('luggar.docgen', 'dynamicapprove_iblock_ids', '0');
Option::set('luggar.docgen', 'dynamicapprove_route_prop', 'MARSHRUT_BP');

// Копия активности в /local/activities/custom/
$from = __DIR__ . '/activities/dynamicapproveactivity';
$to = $_SERVER['DOCUMENT_ROOT'] . '/local/activities/custom/dynamicapproveactivity';
CopyDirFiles($from, $to, true, true);

echo "Готово: события зарегистрированы, активность скопирована.\n";
