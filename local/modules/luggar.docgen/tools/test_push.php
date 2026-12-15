<?php
/**
 * Проверка в «Командной PHP-строке»: отправить уведомления одному сотруднику прямо сейчас,
 * по всем его совещаниям без ответа в горизонте окна (не только сегодняшним).
 */

use Bitrix\Main\Loader;
use Luggar\Docgen\MeetingConfirm\Reminder;

Loader::includeModule('luggar.docgen');

$userId = 1; // ← ID сотрудника

echo 'Отправлено уведомлений: ' . Reminder::sendForUser($userId, false);
