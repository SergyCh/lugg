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

    private static function parseIds(string $value): array
    {
        $ids = array_map('intval', preg_split('/[\s,;]+/', $value, -1, PREG_SPLIT_NO_EMPTY) ?: []);

        return array_values(array_unique(array_filter($ids, static fn($id) => $id > 0)));
    }
}
