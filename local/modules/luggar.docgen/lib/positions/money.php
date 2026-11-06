<?php

namespace Luggar\DocGen\Positions;

/** Форматирование сумм и количеств. */
final class Money
{
	public const STYLE_PLAIN = 'plain';   // как в шаблоне СЗ: 13990 рублей, 30418,90 рублей
	public const STYLE_SPACED = 'spaced'; // 13 990 рублей, 30 418,90 рублей

	/** Число без «рублей». Копейки показываются только если они есть. */
	public static function number(float $value, string $style = self::STYLE_PLAIN): string
	{
		$hasKopecks = abs($value - round($value)) > 0.004;
		$decimals = $hasKopecks ? 2 : 0;
		$thousands = $style === self::STYLE_SPACED ? "\u{00A0}" : '';

		return number_format($value, $decimals, ',', $thousands);
	}

	public static function rubles(float $value, string $style = self::STYLE_PLAIN): string
	{
		return self::number($value, $style) . ' рублей';
	}

	/** Количество: 5 -> «5», 2.5 -> «2,5». */
	public static function qty(float $value): string
	{
		return rtrim(rtrim(number_format($value, 3, ',', ''), '0'), ',');
	}
}
