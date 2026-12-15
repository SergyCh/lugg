<?php
/**
 * Выполнить ОДИН раз в «Командной PHP-строке» (без строки «<?php»).
 * Регистрирует обработчики кнопок уведомления и агент утренней рассылки.
 */

use Bitrix\Main\Config\Option;
use Bitrix\Main\EventManager;

$module = 'luggar.docgen';
$class = '\\Luggar\\Docgen\\MeetingConfirm\\Reminder';
$em = EventManager::getInstance();

// Тип уведомления в настройках уведомлений сотрудника
$em->registerEventHandler('im', 'OnGetNotifySchema', $module, $class, 'onGetNotifySchema');
// Нажатие «Приду / Не приду» в уведомлении
$em->registerEventHandler('im', 'OnBeforeConfirmNotify', $module, $class, 'onBeforeConfirmNotify');

// Агент: проверка каждые 10 минут, рассылка один раз в рабочий день после mc_push_time
CAgent::RemoveAgent($class . '::agent();', $module);
CAgent::AddAgent($class . '::agent();', $module, 'N', 600);

Option::set($module, 'mc_push_enabled', 'Y');
Option::set($module, 'mc_push_time', '08:30');

echo 'Готово';

/*
 * Удалить:
 * CAgent::RemoveAgent($class . '::agent();', $module);
 * $em->unRegisterEventHandler('im', 'OnGetNotifySchema', $module, $class, 'onGetNotifySchema');
 * $em->unRegisterEventHandler('im', 'OnBeforeConfirmNotify', $module, $class, 'onBeforeConfirmNotify');
 */
