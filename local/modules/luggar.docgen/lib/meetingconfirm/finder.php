<?php

namespace Luggar\Docgen\MeetingConfirm;

use Bitrix\Main\Loader;
use Bitrix\Main\UserTable;

/**
 * Поиск совещаний, на которые сотрудник не ответил, и сохранение ответа.
 *
 * Как устроены встречи в календаре Битрикс24:
 * - родительское событие лежит в календаре организатора (у нас — календарь компании);
 * - у каждого участника есть своя копия (CAL_TYPE = user, OWNER_ID = участник,
 *   PARENT_ID = ID родителя) со статусом MEETING_STATUS: Q — нет ответа, Y — придёт,
 *   N — не придёт, H — организатор.
 */
class Finder
{
    /**
     * Неподтверждённые совещания сотрудника в пределах горизонта, по одному на серию.
     */
    public static function getPending(int $userId): array
    {
        if ($userId <= 0 || Settings::isUserExcluded($userId) || !Loader::includeModule('calendar')) {
            return [];
        }

        $now = time();
        $horizonEnd = Workdays::getHorizonEnd($now, Settings::getHorizonWorkdays());
        $urgentEnd = Workdays::getHorizonEnd($now, 1); // сегодня и ближайший рабочий день
        $todayStart = strtotime('today', $now);

        $events = \CCalendarEvent::GetList([
            'arFilter' => [
                'OWNER_ID' => $userId,
                'CAL_TYPE' => 'user',
                'DELETED' => 'N',
                'FROM_LIMIT' => \ConvertTimeStamp($todayStart, 'FULL'),
                'TO_LIMIT' => \ConvertTimeStamp($horizonEnd, 'FULL'),
            ],
            'arOrder' => ['DATE_FROM' => 'asc'],
            'parseRecursion' => true,
            'fetchAttendees' => false,
            'checkPermissions' => false,
            'setDefaultLimit' => false,
            'userId' => $userId,
        ]);

        // 1. Отбираем копии участника без ответа; повторы одной серии схлопываем в ближайший.
        $candidates = [];
        foreach ((array)$events as $event) {
            if (!self::isFlag($event['IS_MEETING'] ?? null)
                || ($event['MEETING_STATUS'] ?? '') !== 'Q'
                || (int)($event['MEETING_HOST'] ?? 0) === $userId
            ) {
                continue;
            }

            $allDay = self::isFlag($event['DT_SKIP_TIME'] ?? null);
            $ts = self::getStartTs($event, $allDay);
            if ($ts === null || $ts > $horizonEnd) {
                continue;
            }
            // Уже начавшиеся не показываем; события «на весь день» — до конца дня.
            if ($allDay ? $ts < $todayStart : $ts < $now) {
                continue;
            }

            $key = (int)($event['PARENT_ID'] ?: $event['ID']);
            if (!isset($candidates[$key]) || $ts < $candidates[$key]['ts']) {
                $candidates[$key] = ['event' => $event, 'ts' => $ts, 'allDay' => $allDay];
            }
        }

        if (!$candidates) {
            return [];
        }

        // 2. Проверяем родительские события: источник (календарь компании или
        //    личный календарь из списка), раздел, организатор.
        $parents = self::loadParents(array_keys($candidates));
        $calType = Settings::getCalType();
        $sectionIds = Settings::getSectionIds();
        $personalOwnerIds = Settings::getPersonalOwnerIds();
        $personalSectionIds = Settings::getPersonalSectionIds();
        $organizerIds = Settings::getOrganizerIds();

        $selected = [];
        foreach ($candidates as $parentId => $candidate) {
            $parent = $parents[$parentId] ?? null;
            if (!$parent) {
                continue;
            }

            $parentType = (string)($parent['CAL_TYPE'] ?? '');
            $sectionId = (int)($parent['SECTION_ID'] ?? $parent['SECT_ID'] ?? 0);

            if ($parentType === $calType) {
                // Календарь компании
                if ($sectionIds && !in_array($sectionId, $sectionIds, true)) {
                    continue;
                }
            } elseif ($parentType === 'user'
                && in_array((int)($parent['OWNER_ID'] ?? 0), $personalOwnerIds, true)
            ) {
                // Личный календарь сотрудника из списка (например, офис-менеджера)
                if ($personalSectionIds && !in_array($sectionId, $personalSectionIds, true)) {
                    continue;
                }
            } else {
                continue;
            }

            $hostId = (int)($parent['MEETING_HOST'] ?? $candidate['event']['MEETING_HOST'] ?? 0);
            if ($organizerIds && !in_array($hostId, $organizerIds, true)) {
                continue;
            }
            $candidate['hostId'] = $hostId;
            $selected[] = $candidate;
        }

        if (!$selected) {
            return [];
        }

        usort($selected, static fn($a, $b) => $a['ts'] <=> $b['ts']);

        // 3. Готовим данные для окна.
        $hostNames = self::loadUserNames(array_column($selected, 'hostId'));
        $items = [];
        foreach ($selected as $candidate) {
            $event = $candidate['event'];
            $ts = $candidate['ts'];
            $items[] = [
                'eventId' => (int)$event['ID'],
                'title' => (string)($event['NAME'] ?? ''),
                'when' => self::formatWhen($ts, $candidate['allDay'], $now),
                'ts' => $ts,
                'location' => self::formatLocation((string)($event['LOCATION'] ?? '')),
                'host' => $hostNames[$candidate['hostId']] ?? '',
                'hostId' => (int)$candidate['hostId'],
                'allDay' => (bool)$candidate['allDay'],
                'recurring' => !empty($event['RRULE']),
                'urgent' => $ts <= $urgentEnd,
                'url' => '/company/personal/user/' . $userId . '/calendar/?EVENT_ID=' . (int)$event['ID']
                    . '&EVENT_DATE=' . date('d.m.Y', $ts),
            ];
        }

        return $items;
    }

    /**
     * Сохранить ответ участника: Y — приду, N — не приду.
     * Для повторяющегося события ответ ставится на всю серию.
     * $removeNotify — убрать утреннее уведомление с кнопками по этому совещанию
     * (не нужно, когда ответ пришёл из самого уведомления: его закрывает мессенджер).
     */
    public static function answer(int $userId, int $eventId, string $status, bool $removeNotify = true): void
    {
        $status = strtoupper($status);
        if ($userId <= 0 || $eventId <= 0 || !in_array($status, ['Y', 'N'], true)) {
            throw new \InvalidArgumentException('Некорректные параметры ответа');
        }
        if (!Loader::includeModule('calendar')) {
            throw new \RuntimeException('Модуль calendar не установлен');
        }

        // Ответить можно только за себя и только на свою копию встречи.
        $rows = \CCalendarEvent::GetList([
            'arFilter' => [
                'ID' => $eventId,
                'OWNER_ID' => $userId,
                'CAL_TYPE' => 'user',
                'DELETED' => 'N',
            ],
            'parseRecursion' => false,
            'fetchAttendees' => false,
            'checkPermissions' => false,
            'setDefaultLimit' => false,
        ]);
        $event = is_array($rows) ? reset($rows) : null;

        if (!$event
            || !self::isFlag($event['IS_MEETING'] ?? null)
            || (int)($event['MEETING_HOST'] ?? 0) === $userId
        ) {
            throw new \RuntimeException('Событие не найдено или вы не являетесь его участником');
        }

        $isRecurring = !empty($event['RRULE']);

        if (method_exists(\CCalendarEvent::class, 'SetMeetingStatusEx')) {
            // Тот же вызов, что использует сам календарь при нажатии «Пойду / Не пойду».
            \CCalendarEvent::SetMeetingStatusEx([
                'attendeeId' => $userId,
                'eventId' => $eventId,
                'parentId' => (int)$event['PARENT_ID'],
                'status' => $status,
                'reccurentMode' => $isRecurring ? 'all' : false,
                'currentDateFrom' => $event['DATE_FROM'],
            ]);
        } else {
            \CCalendarEvent::SetMeetingStatus([
                'userId' => $userId,
                'eventId' => $eventId,
                'status' => $status,
                'personalNotification' => true,
                'hostNotification' => true,
            ]);
        }

        if (class_exists(\CCalendar::class) && method_exists(\CCalendar::class, 'ClearCache')) {
            \CCalendar::ClearCache();
        }

        if ($removeNotify) {
            Reminder::removeNotify($eventId);
        }
    }

    private static function loadParents(array $ids): array
    {
        // GetById, а не GetList с массивом ID: на портале выборка GetList по массиву ID
        // не вернула родителя. Родителей немного (по одному на совещание).
        $result = [];
        foreach ($ids as $id) {
            $id = (int)$id;
            if ($id <= 0) {
                continue;
            }
            $row = \CCalendarEvent::GetById($id, false);
            if (is_array($row) && ($row['DELETED'] ?? 'N') !== 'Y') {
                $result[$id] = $row;
            }
        }

        return $result;
    }

    /** Начало события как настоящий timestamp с учётом часового пояса события. */
    private static function getStartTs(array $event, bool $allDay): ?int
    {
        $ts = \MakeTimeStamp((string)($event['DATE_FROM'] ?? ''));
        if (!$ts) {
            return null;
        }
        if ($allDay || empty($event['TZ_FROM'])) {
            return $ts;
        }

        try {
            $date = new \DateTime(date('Y-m-d H:i:s', $ts), new \DateTimeZone($event['TZ_FROM']));

            return $date->getTimestamp();
        } catch (\Throwable $e) {
            return $ts;
        }
    }

    private static function formatWhen(int $ts, bool $allDay, int $now): string
    {
        $today = strtotime('today', $now);
        $dayStart = strtotime('today', $ts);

        if ($dayStart === $today) {
            $day = 'Сегодня';
        } elseif ($dayStart === strtotime('+1 day', $today)) {
            $day = 'Завтра';
        } else {
            $day = \FormatDate('l, j F', $ts);
            $day = mb_strtoupper(mb_substr($day, 0, 1)) . mb_substr($day, 1);
        }

        return $allDay ? $day . ', весь день' : $day . ', ' . date('H:i', $ts);
    }

    private static function formatLocation(string $location): string
    {
        if ($location === '') {
            return '';
        }
        if (class_exists(\CCalendar::class) && method_exists(\CCalendar::class, 'GetTextLocation')) {
            return (string)\CCalendar::GetTextLocation($location);
        }

        return $location;
    }

    private static function loadUserNames(array $ids): array
    {
        $ids = array_values(array_unique(array_filter(array_map('intval', $ids))));
        if (!$ids) {
            return [];
        }

        $format = \CSite::GetNameFormat(false);
        $result = [];
        $rows = UserTable::getList([
            'filter' => ['@ID' => $ids],
            'select' => ['ID', 'NAME', 'LAST_NAME', 'SECOND_NAME', 'LOGIN'],
        ]);
        while ($row = $rows->fetch()) {
            $result[(int)$row['ID']] = \CUser::FormatName($format, $row, true, false);
        }

        return $result;
    }

    private static function isFlag($value): bool
    {
        return $value === true || $value === 'Y' || $value === '1' || $value === 1;
    }
}
