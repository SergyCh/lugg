<?php
/**
 * Разовая регистрация обработчиков и настроек синхронизации HTML-поля с чек-листом.
 * Выполнить в «Командной PHP-строке» (/bitrix/admin/php_command_line.php) без <?php,
 * либо перенести в DoInstall()/DoUninstall() модуля luggar.docgen.
 */

use Bitrix\Main\Config\Option;
use Bitrix\Main\EventManager;
use Luggar\Docgen\Tasks\HtmlChecklistSync;

$em = EventManager::getInstance();

// --- Регистрация (DoInstall) ---
$em->registerEventHandler('tasks', 'OnTaskAdd', 'luggar.docgen', HtmlChecklistSync::class, 'onTaskAdd');
$em->registerEventHandler('tasks', 'OnTaskUpdate', 'luggar.docgen', HtmlChecklistSync::class, 'onTaskUpdate');

// Поле и название чек-листа выбираются в настройках модуля:
// Настройки → Настройки продукта → Настройки модулей → luggar.docgen → «Чек-лист из поля задачи».
// Пока поле не выбрано, обработчики ничего не делают.

// Удаляем настройки прежних версий с привязкой к пользователям
Option::delete('luggar.docgen', ['name' => 'task_html_users']);
Option::delete('luggar.docgen', ['name' => 'task_html_roles']);

echo 'OK';

// --- Снятие (DoUninstall) ---
// $em->unRegisterEventHandler('tasks', 'OnTaskAdd', 'luggar.docgen', HtmlChecklistSync::class, 'onTaskAdd');
// $em->unRegisterEventHandler('tasks', 'OnTaskUpdate', 'luggar.docgen', HtmlChecklistSync::class, 'onTaskUpdate');
