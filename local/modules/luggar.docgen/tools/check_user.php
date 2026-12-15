<?php
/**
 * Проверка в «Командной PHP-строке»: что увидит сотрудник в окне.
 * Подставьте ID сотрудника, у которого есть неподтверждённое совещание.
 */

use Bitrix\Main\Loader;
use Luggar\Docgen\MeetingConfirm\Finder;
use Luggar\Docgen\MeetingConfirm\Settings;
use Luggar\Docgen\MeetingConfirm\Workdays;

Loader::includeModule('luggar.docgen');

$userId = 1; // ← ID сотрудника

$end = Workdays::getHorizonEnd(time(), Settings::getHorizonWorkdays());
echo 'Горизонт до: ' . date('d.m.Y H:i', $end) . "\n\n";
print_r(Finder::getPending($userId));
