<?php

namespace Luggar\Docgen\MeetingConfirm;

use Bitrix\Main\Context;
use Bitrix\Main\Page\Asset;
use Bitrix\Main\Page\AssetLocation;
use Bitrix\Main\UI\Extension;
use Bitrix\Main\Web\Json;

/**
 * Обработчик main:OnProlog — подключает окно подтверждения на публичных страницах портала.
 * Сам список совещаний JS запрашивает отдельно (AJAX), страница не тормозит.
 */
class PageHandler
{
    /** Разделы, где окно не нужно. */
    private const SKIP_PREFIXES = [
        '/bitrix/',
        '/mobile/',
        '/mobileapp/',
        '/desktop_app/',
        '/pub/',
        '/rest/',
        '/extranet/',
        '/online/',
        '/video/',
    ];

    public static function onProlog(): void
    {
        try {
            if (defined('ADMIN_SECTION') && ADMIN_SECTION === true) {
                return;
            }
            if (defined('PUBLIC_AJAX_MODE') || defined('BX_CRONTAB') || PHP_SAPI === 'cli') {
                return;
            }

            global $USER;
            if (!is_object($USER) || !$USER->IsAuthorized() || !Settings::isEnabled()) {
                return;
            }

            $request = Context::getCurrent()->getRequest();
            if ($request->isAjaxRequest() || $request->get('IFRAME') === 'Y') {
                return;
            }

            $page = (string)$request->getRequestedPage();
            foreach (self::SKIP_PREFIXES as $prefix) {
                if (strpos($page, $prefix) === 0) {
                    return;
                }
            }

            $userId = (int)$USER->GetID();
            if (Settings::isUserExcluded($userId)) {
                return;
            }

            Extension::load(['main.core', 'main.popup', 'ui.buttons']);
            try {
                Extension::load('calendar.sliderloader');
            } catch (\Throwable $e) {
                // Нет расширения — ссылки откроют календарь обычной страницей.
            }

            $asset = Asset::getInstance();
            $asset->addCss('/local/js/luggar/meetingconfirm/style.css');
            $asset->addJs('/local/js/luggar/meetingconfirm/script.js');

            $config = [
                'userId' => $userId,
                'action' => 'luggar:docgen.meetingconfirm',
                'snoozeMinutes' => Settings::getSnoozeMinutes(),
                'recheckMinutes' => Settings::getRecheckMinutes(),
                'calendarUrl' => '/company/personal/user/' . $userId . '/calendar/',
            ];

            $asset->addString(
                '<script>BX.ready(function(){if(window.LuggarMeetingConfirm){LuggarMeetingConfirm.init('
                . Json::encode($config) . ');}});</script>',
                false,
                AssetLocation::AFTER_JS
            );
        } catch (\Throwable $e) {
            // Окно — вспомогательная функция: ошибка не должна ломать страницу.
            if (class_exists(\CEventLog::class)) {
                \CEventLog::Add([
                    'SEVERITY' => 'WARNING',
                    'AUDIT_TYPE_ID' => 'LUGGAR_MEETING_CONFIRM',
                    'MODULE_ID' => Settings::MODULE_ID,
                    'DESCRIPTION' => $e->getMessage(),
                ]);
            }
        }
    }
}
