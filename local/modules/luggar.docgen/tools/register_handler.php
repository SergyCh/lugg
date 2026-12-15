<?php
/**
 * Выполнить ОДИН раз в «Командной PHP-строке» (Настройки → Инструменты → Командная PHP-строка).
 * Регистрирует обработчик окна подтверждения совещаний и задаёт настройки по умолчанию.
 * Строки с «<?php» в командную строку копировать не нужно.
 */

use Bitrix\Main\Config\Option;
use Bitrix\Main\EventManager;

EventManager::getInstance()->registerEventHandler(
    'main',
    'OnProlog',
    'luggar.docgen',
    '\\Luggar\\Docgen\\MeetingConfirm\\PageHandler',
    'onProlog'
);

$module = 'luggar.docgen';
Option::set($module, 'mc_enabled', 'Y');                    // Y — включено, N — выключено
Option::set($module, 'mc_cal_type', 'company_calendar');    // тип календаря
Option::set($module, 'mc_section_ids', '');                 // ID разделов календаря компании через запятую; пусто — все
Option::set($module, 'mc_organizer_ids', '');               // ID организаторов через запятую; пусто — любой
Option::set($module, 'mc_horizon_days', '3');               // горизонт, рабочих дней
Option::set($module, 'mc_snooze_minutes', '0');             // повторный показ после «Закрыть», минут; 0 — на следующей странице
Option::set($module, 'mc_recheck_minutes', '5');            // перепроверка, если совещаний нет, минут

echo 'Готово';

/*
 * Отключить:     Option::set('luggar.docgen', 'mc_enabled', 'N');
 * Удалить совсем:
 * EventManager::getInstance()->unRegisterEventHandler(
 *     'main', 'OnProlog', 'luggar.docgen',
 *     '\\Luggar\\Docgen\\MeetingConfirm\\PageHandler', 'onProlog'
 * );
 */
