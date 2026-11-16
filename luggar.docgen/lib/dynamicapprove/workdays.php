<?php

namespace Luggar\DocGen\DynamicApprove;

/**
 * Счёт рабочих дней. По умолчанию выходные: суббота и воскресенье, плюс праздники из календаря портала
 * (настройки календаря: week_holidays, year_holidays), если календарь доступен. Праздники можно подставить явно (для проверки).
 */
final class Workdays
{
	/**
	 * @param array<string,bool>|null $holidays даты «Y-m-d» => true; null: из настроек календаря портала
	 */
	public static function add(\DateTimeImmutable $from, int $days, ?array $holidays = null): \DateTimeImmutable
	{
		$holidays ??= self::portalHolidays((int)$from->format('Y'), $days);
		$date = $from;
		$left = max(0, $days);
		$guard = 0;
		while ($left > 0 && $guard++ < 400)
		{
			$date = $date->modify('+1 day');
			if (!self::isOff($date, $holidays))
			{
				$left--;
			}
		}

		return $date;
	}

	/** @param array<string,bool> $holidays */
	public static function isOff(\DateTimeImmutable $date, array $holidays): bool
	{
		return (int)$date->format('N') >= 6 || isset($holidays[$date->format('Y-m-d')]);
	}

	/**
	 * Праздничные даты из календаря портала на год вперёд-назад. При любой проблеме возвращает пустой список (останутся только Сб и Вс).
	 * Формат year_holidays в Битрикс: «1.01,2.01,23.02» (день.месяц).
	 *
	 * @return array<string,bool>
	 */
	private static function portalHolidays(int $year, int $days): array
	{
		$out = [];
		try
		{
			if (!class_exists('\CCalendar') && !\Bitrix\Main\Loader::includeModule('calendar'))
			{
				return [];
			}
			$settings = \CCalendar::GetSettings(['getDefaultForEmpty' => true]);
			$list = trim((string)($settings['year_holidays'] ?? ''));
			if ($list === '')
			{
				return [];
			}
			foreach (explode(',', $list) as $item)
			{
				if (!preg_match('/^\s*(\d{1,2})\.(\d{1,2})\s*$/', $item, $m))
				{
					continue;
				}
				foreach ([$year, $year + 1] as $y)
				{
					$out[sprintf('%04d-%02d-%02d', $y, (int)$m[2], (int)$m[1])] = true;
				}
			}
		}
		catch (\Throwable $e)
		{
			return [];
		}

		return $out;
	}
}
