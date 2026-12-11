<?php
/**
 * Регистрация обработчиков увольнения в модуле luggar.docgen.
 *
 * 1) Модуль уже установлен — выполнить ОДИН раз в «Командной PHP-строке»
 *    (Настройки → Инструменты → Командная PHP-строка) весь блок ниже.
 *
 * 2) Чтобы при переустановке модуля всё регистрировалось само —
 *    перенести эти вызовы в install/index.php:
 *    registerEventHandler — в DoInstall() / InstallEvents(),
 *    unRegisterEventHandler — в DoUninstall() / UnInstallEvents().
 */

use Bitrix\Main\EventManager;

$em = EventManager::getInstance();
$class = '\\Luggar\\DocGen\\Dismissal\\SubstitutionChecker';

// Защита от двойной регистрации
$em->unRegisterEventHandler('main', 'OnBeforeUserUpdate', 'luggar.docgen', $class, 'onBeforeUserUpdate');
$em->unRegisterEventHandler('main', 'OnAfterUserUpdate',  'luggar.docgen', $class, 'onAfterUserUpdate');

$em->registerEventHandler('main', 'OnBeforeUserUpdate', 'luggar.docgen', $class, 'onBeforeUserUpdate');
$em->registerEventHandler('main', 'OnAfterUserUpdate',  'luggar.docgen', $class, 'onAfterUserUpdate');

// Настройки (поменять ID получателя на свой; можно несколько через запятую)
\Bitrix\Main\Config\Option::set('luggar.docgen', 'subst_iblock_id', '49');
\Bitrix\Main\Config\Option::set('luggar.docgen', 'subst_notify_users', '1');
\Bitrix\Main\Config\Option::set('luggar.docgen', 'subst_notify_empty', 'N');

echo 'OK';

/*
 * Для удаления (в UnInstallEvents):
 * $em->unRegisterEventHandler('main', 'OnBeforeUserUpdate', 'luggar.docgen', $class, 'onBeforeUserUpdate');
 * $em->unRegisterEventHandler('main', 'OnAfterUserUpdate',  'luggar.docgen', $class, 'onAfterUserUpdate');
 */
