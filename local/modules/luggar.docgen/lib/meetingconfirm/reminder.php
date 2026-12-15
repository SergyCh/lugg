<?php

namespace Luggar\Docgen\MeetingConfirm;

use Bitrix\Main\Application;
use Bitrix\Main\Config\Option;
use Bitrix\Main\Loader;
use Bitrix\Main\UserTable;

/**
 * Утреннее системное уведомление «Совещание сегодня — вы придёте?» с кнопками «Приду / Не приду».
 *
 * Уведомление отправляется через «Веб-мессенджер» (CIMNotify), поэтому сам портал доставляет его:
 *  - в десктоп-приложение — всплывающим окном системы;
 *  - в мобильное приложение — push-уведомлением.
 *
 * Агент запускается каждые 10 минут, но рассылка идёт один раз в рабочий день,
 * после времени из настроек (mc_push_time). Нажатие кнопки ловит onBeforeConfirmNotify.
 */
class Reminder
{
    public const TAG_PREFIX = 'LUGGAR_MC';
    public const NOTIFY_EVENT = 'meeting_remind';

    /** Агент: \Luggar\Docgen\MeetingConfirm\Reminder::agent(); */
    public static function agent(): string
    {
        try {
            self::run();
        } catch (\Throwable $e) {
            self::log('Агент напоминаний: ' . $e->getMessage());
        }

        return '\\' . __CLASS__ . '::agent();';
    }

    /**
     * Разослать уведомления о сегодняшних совещаниях без ответа.
     * $force = true — без проверки времени и «уже отправлено сегодня» (для проверки вручную).
     * Возвращает количество отправленных уведомлений.
     */
    public static function run(bool $force = false): int
    {
        if (!Settings::isEnabled() || !Settings::isPushEnabled()) {
            return 0;
        }
        if (!Loader::includeModule('calendar') || !Loader::includeModule('im')) {
            return 0;
        }

        $now = time();
        $today = date('Y-m-d', $now);

        if (!$force) {
            if (Option::get(Settings::MODULE_ID, 'mc_push_last_day', '') === $today) {
                return 0;
            }
            if (!Workdays::isWorkday($now) || $now < self::getPushTs($now)) {
                return 0;
            }
        }

        // Отмечаем день до рассылки, чтобы параллельный запуск агента не отправил повторно.
        Option::set(Settings::MODULE_ID, 'mc_push_last_day', $today);

        $sent = 0;
        foreach (self::getUsersWithPending() as $userId) {
            $sent += self::sendForUser($userId, true);
        }

        return $sent;
    }

    /**
     * Отправить уведомления одному сотруднику.
     * $todayOnly = false — по всем совещаниям в горизонте окна (удобно для проверки).
     */
    public static function sendForUser(int $userId, bool $todayOnly = true): int
    {
        if (!Loader::includeModule('im')) {
            return 0;
        }

        $todayEnd = strtotime('tomorrow') - 1;
        $sent = 0;

        foreach (Finder::getPending($userId) as $item) {
            if ($todayOnly && $item['ts'] > $todayEnd) {
                continue;
            }
            if (self::send($userId, $item)) {
                $sent++;
            }
        }

        return $sent;
    }

    /**
     * Обработчик im:OnBeforeConfirmNotify — нажали кнопку в уведомлении.
     */
    public static function onBeforeConfirmNotify($module, $tag, $value, $notify = [])
    {
        if ($module !== Settings::MODULE_ID) {
            return true;
        }

        $parts = explode('|', (string)$tag);
        if (($parts[0] ?? '') !== self::TAG_PREFIX) {
            return true;
        }

        $eventId = (int)($parts[1] ?? 0);
        $userId = (int)($notify['TO_USER_ID'] ?? $notify['NOTIFY_TO_USER_ID'] ?? 0);
        if ($userId <= 0 && isset($GLOBALS['USER']) && is_object($GLOBALS['USER'])) {
            $userId = (int)$GLOBALS['USER']->GetID();
        }

        try {
            Finder::answer($userId, $eventId, (string)$value, false);
        } catch (\Throwable $e) {
            self::log('Ответ из уведомления, событие ' . $eventId . ': ' . $e->getMessage());

            return false;
        }

        return true;
    }

    /**
     * Обработчик im:OnGetNotifySchema — тип уведомления в настройках уведомлений сотрудника.
     */
    public static function onGetNotifySchema(): array
    {
        return [
            Settings::MODULE_ID => [
                self::NOTIFY_EVENT => [
                    'NAME' => 'Напоминание о совещании без ответа',
                    'SITE' => 'Y',
                    'PUSH' => 'Y',
                    'MAIL' => 'N',
                ],
            ],
        ];
    }

    /** Убрать уведомление по совещанию (сотрудник ответил в окне или в календаре). */
    public static function removeNotify(int $eventId): void
    {
        try {
            if ($eventId > 0 && Loader::includeModule('im') && method_exists(\CIMNotify::class, 'DeleteByTag')) {
                \CIMNotify::DeleteByTag(self::TAG_PREFIX . '|' . $eventId);
            }
        } catch (\Throwable $e) {
            self::log('Удаление уведомления ' . $eventId . ': ' . $e->getMessage());
        }
    }

    private static function send(int $userId, array $item): bool
    {
        $title = $item['title'] !== '' ? $item['title'] : 'Без названия';
        $details = $item['when'] . ($item['location'] !== '' ? ' · ' . $item['location'] : '');

        $message = 'Совещание [URL=' . $item['url'] . ']' . self::bbSafe($title) . '[/URL]' . "\n"
            . self::bbSafe($details) . "\n"
            . 'Вы ещё не ответили на приглашение. Придёте?';

        $push = 'Совещание: ' . $title . '. ' . $details . '. Придёте?';

        $id = \CIMNotify::Add([
            'TO_USER_ID' => $userId,
            'FROM_USER_ID' => (int)($item['hostId'] ?? 0),
            'NOTIFY_TYPE' => IM_NOTIFY_CONFIRM,
            'NOTIFY_MODULE' => Settings::MODULE_ID,
            'NOTIFY_EVENT' => self::NOTIFY_EVENT,
            'NOTIFY_TAG' => self::TAG_PREFIX . '|' . (int)$item['eventId'],
            'NOTIFY_MESSAGE' => $message,
            'NOTIFY_MESSAGE_OUT' => $push,
            'NOTIFY_BUTTONS' => [
                ['TITLE' => 'Приду', 'VALUE' => 'Y', 'TYPE' => 'accept'],
                ['TITLE' => 'Не приду', 'VALUE' => 'N', 'TYPE' => 'cancel'],
            ],
            'PUSH_MESSAGE' => $push,
        ]);

        return (bool)$id;
    }

    /** Сотрудники, у которых есть хотя бы одно приглашение без ответа (дальше отбор делает Finder). */
    private static function getUsersWithPending(): array
    {
        $connection = Application::getConnection();
        $rows = $connection->query(
            "SELECT DISTINCT OWNER_ID FROM b_calendar_event"
            . " WHERE CAL_TYPE = 'user' AND MEETING_STATUS = 'Q' AND DELETED = 'N'"
        );

        $ids = [];
        while ($row = $rows->fetch()) {
            $ids[] = (int)$row['OWNER_ID'];
        }
        $ids = array_values(array_filter(array_unique($ids)));
        if (!$ids) {
            return [];
        }

        $active = [];
        $users = UserTable::getList([
            'select' => ['ID'],
            'filter' => ['@ID' => $ids, '=ACTIVE' => 'Y'],
        ]);
        while ($user = $users->fetch()) {
            $active[] = (int)$user['ID'];
        }

        return $active;
    }

    private static function getPushTs(int $now): int
    {
        [$h, $i] = array_map('intval', explode(':', Settings::getPushTime()));

        return strtotime('today', $now) + $h * 3600 + $i * 60;
    }

    /** Убрать из названия символы, ломающие BB-код ссылки. */
    private static function bbSafe(string $text): string
    {
        return str_replace(['[', ']'], ['(', ')'], $text);
    }

    private static function log(string $message): void
    {
        if (class_exists(\CEventLog::class)) {
            \CEventLog::Add([
                'SEVERITY' => 'WARNING',
                'AUDIT_TYPE_ID' => 'LUGGAR_MEETING_CONFIRM',
                'MODULE_ID' => Settings::MODULE_ID,
                'DESCRIPTION' => $message,
            ]);
        }
    }
}
