<?php

namespace Luggar\Docgen\MeetingConfirm;

use Bitrix\Main\Config\Option;

/**
 * Настройки окна подтверждения совещаний (хранятся в опциях модуля luggar.docgen).
 */
class Settings
{
    public const MODULE_ID = 'luggar.docgen';

    /** Включено ли окно (Y/N). */
    public static function isEnabled(): bool
    {
        return Option::get(self::MODULE_ID, 'mc_enabled', 'Y') === 'Y';
    }

    /** Тип календаря родительского события (по умолчанию — календарь компании). */
    public static function getCalType(): string
    {
        $type = trim((string)Option::get(self::MODULE_ID, 'mc_cal_type', 'company_calendar'));

        return $type !== '' ? $type : 'company_calendar';
    }

    /** ID разделов (календарей) компании; пусто — все разделы этого типа. */
    public static function getSectionIds(): array
    {
        return self::parseIds((string)Option::get(self::MODULE_ID, 'mc_section_ids', ''));
    }

    /** ID организаторов; пусто — любой организатор. */
    public static function getOrganizerIds(): array
    {
        return self::parseIds((string)Option::get(self::MODULE_ID, 'mc_organizer_ids', ''));
    }

    /** ID сотрудников, чьи личные календари тоже участвуют (например, офис-менеджер). */
    public static function getPersonalOwnerIds(): array
    {
        return self::parseIds((string)Option::get(self::MODULE_ID, 'mc_personal_owner_ids', ''));
    }

    /** ID разделов этих личных календарей; пусто — все их разделы. */
    public static function getPersonalSectionIds(): array
    {
        return self::parseIds((string)Option::get(self::MODULE_ID, 'mc_personal_section_ids', ''));
    }

    /** ID сотрудников, которым окно и уведомления не показываются (например, ген. директор). */
    public static function getExcludedUserIds(): array
    {
        return self::parseIds((string)Option::get(self::MODULE_ID, 'mc_excluded_user_ids', ''));
    }

    public static function isUserExcluded(int $userId): bool
    {
        return in_array($userId, self::getExcludedUserIds(), true);
    }

    /** Горизонт показа в рабочих днях. */
    public static function getHorizonWorkdays(): int
    {
        return max(1, (int)Option::get(self::MODULE_ID, 'mc_horizon_days', '3'));
    }

    /**
     * Через сколько минут окно появится снова, если закрыть его без ответа.
     * 0 — при каждой загрузке страницы.
     */
    public static function getSnoozeMinutes(): int
    {
        return max(0, (int)Option::get(self::MODULE_ID, 'mc_snooze_minutes', '0'));
    }

    /** Как часто перепроверять, если неподтверждённых совещаний нет (минуты). */
    public static function getRecheckMinutes(): int
    {
        return max(1, (int)Option::get(self::MODULE_ID, 'mc_recheck_minutes', '5'));
    }

    /** Утреннее push-уведомление с кнопками включено. */
    public static function isPushEnabled(): bool
    {
        return Option::get(self::MODULE_ID, 'mc_push_enabled', 'Y') === 'Y';
    }

    /** Время утреннего уведомления, ЧЧ:ММ. */
    public static function getPushTime(): string
    {
        $value = trim((string)Option::get(self::MODULE_ID, 'mc_push_time', '08:30'));

        return self::normalizeTime($value) ?? '08:30';
    }

    /** Привести строку к ЧЧ:ММ или вернуть null. */
    public static function normalizeTime(string $value): ?string
    {
        if (!preg_match('/^(\d{1,2})[:.](\d{2})$/', trim($value), $m)) {
            return null;
        }
        $h = (int)$m[1];
        $i = (int)$m[2];
        if ($h > 23 || $i > 59) {
            return null;
        }

        return sprintf('%02d:%02d', $h, $i);
    }

    private static function parseIds(string $value): array
    {
        $ids = array_map('intval', preg_split('/[\s,;]+/', $value, -1, PREG_SPLIT_NO_EMPTY) ?: []);

        return array_values(array_unique(array_filter($ids, static fn($id) => $id > 0)));
    }
}
