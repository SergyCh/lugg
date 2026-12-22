<?php

namespace Luggar\Docgen\MeetingConfirm;

use Bitrix\Main\Config\Option;

/**
 * Рабочие дни по настройкам модуля «Календарь»:
 * выходные дни недели (week_holidays) и праздники (year_holidays).
 */
class Workdays
{
    private const DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

    private static ?array $weekHolidays = null;
    private static ?array $yearHolidays = null;

    public static function isWorkday(int $ts): bool
    {
        $dayCode = self::DAY_CODES[(int)date('w', $ts)];
        if (in_array($dayCode, self::getWeekHolidays(), true)) {
            return false;
        }

        $key = (int)date('j', $ts) . '.' . (int)date('n', $ts);

        return !in_array($key, self::getYearHolidays(), true);
    }

    /**
     * Конец N-го рабочего дня после сегодняшнего (23:59:59).
     * Остаток сегодняшнего дня входит в горизонт всегда.
     * Пример: пятница, N = 3 → до конца среды.
     */
    public static function getHorizonEnd(int $now, int $workdays): int
    {
        $day = strtotime('today', $now);
        $found = 0;
        $guard = 0;

        while ($found < $workdays && $guard++ < 60) {
            $day = strtotime('+1 day', $day);
            if (self::isWorkday($day)) {
                $found++;
            }
        }

        return strtotime('tomorrow', $day) - 1;
    }

    private static function getWeekHolidays(): array
    {
        if (self::$weekHolidays === null) {
            $raw = (string)Option::get('calendar', 'week_holidays', 'SA|SU');
            self::$weekHolidays = array_values(array_filter(
                array_map(static fn($v) => strtoupper(trim($v)), preg_split('/[|,]/', $raw) ?: [])
            ));
        }

        return self::$weekHolidays;
    }

    private static function getYearHolidays(): array
    {
        if (self::$yearHolidays === null) {
            $raw = (string)Option::get('calendar', 'year_holidays', '1.01,2.01,7.01,23.02,8.03,1.05,9.05,12.06,4.11');
            $result = [];
            foreach (explode(',', $raw) as $item) {
                $parts = explode('.', trim($item));
                if (count($parts) >= 2 && (int)$parts[0] > 0 && (int)$parts[1] > 0) {
                    $result[] = (int)$parts[0] . '.' . (int)$parts[1];
                }
            }
            self::$yearHolidays = $result;
        }

        return self::$yearHolidays;
    }
}
