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
		return self::amount($value, 'RUB', $style);
	}

	/** Обозначение валюты после суммы. Рубли — словом, как в шаблоне СЗ. */
	public const UNITS = [
		'RUB' => 'рублей',
		'USD' => 'долл. США',
		'EUR' => 'евро',
		'CNY' => 'юаней',
		'KZT' => 'тенге',
		'BYN' => 'бел. руб.',
		'GBP' => 'фунт. стерл.',
		'JPY' => 'иен',
		'AED' => 'дирхамов ОАЭ',
		'TRY' => 'тур. лир',
	];

	/** Сумма с валютой: «13990 рублей», «1500 долл. США». */
	public static function amount(float $value, string $currency = 'RUB', string $style = self::STYLE_PLAIN): string
	{
		$code = self::code($currency);

		return self::number($value, $style) . ' ' . (self::UNITS[$code] ?? $code);
	}

	/**
	 * Код валюты из значения поля: «USD», «Доллар США (USD)», «евро», «€», пусто → RUB.
	 * Незнакомое значение из трёх латинских букв возвращается как есть (в документ попадёт код).
	 */
	public static function code(string $text): string
	{
		$t = mb_strtolower(trim($text));
		if ($t === '')
		{
			return 'RUB';
		}
		if (preg_match('/\b([a-z]{3})\b/u', $t, $m) && isset(self::UNITS[strtoupper($m[1])]))
		{
			return strtoupper($m[1]);
		}
		$words = [
			'RUB' => ['руб', '₽'],
			'USD' => ['доллар', 'долл', '$'],
			'EUR' => ['евро', '€'],
			'CNY' => ['юан', '¥'],
			'KZT' => ['тенге', '₸'],
			'GBP' => ['фунт', '£'],
			'JPY' => ['иен', 'йен'],
			'AED' => ['дирхам'],
			'TRY' => ['лир'],
		];
		foreach ($words as $code => $variants)
		{
			foreach ($variants as $v)
			{
				if (mb_strpos($t, $v) !== false)
				{
					return $code === 'RUB' && mb_strpos($t, 'бел') !== false ? 'BYN' : $code;
				}
			}
		}
		if (preg_match('/^[a-z]{3}$/u', $t))
		{
			return strtoupper($t);
		}

		return 'RUB';
	}

	/** Количество: 5 -> «5», 2.5 -> «2,5». */
	public static function qty(float $value): string
	{
		return rtrim(rtrim(number_format($value, 3, ',', ''), '0'), ',');
	}
}
