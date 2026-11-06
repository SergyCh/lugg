<?php

namespace Luggar\DocGen\Document;

/**
 * Склонение фамилии по правилам для типовых русских фамилий.
 * Падежи: им, род, дат, вин, тв, пр. Несклоняемые (на -ко, -их, -ых, женские на согласный и т. п.) остаются как есть.
 */
final class Declension
{
	private const IDX = ['род' => 0, 'дат' => 1, 'вин' => 2, 'тв' => 3, 'пр' => 4];

	/** Пол по отчеству, затем по фамилии, затем по имени. @return 'm'|'f' */
	public static function gender(string $last, string $first = '', string $second = ''): string
	{
		$second = mb_strtolower(trim($second));
		if (preg_match('/(вна|чна|кызы|гызы)$/u', $second))
		{
			return 'f';
		}
		if (preg_match('/(ич|оглы|улы)$/u', $second))
		{
			return 'm';
		}
		if (preg_match('/(ова|ева|ёва|ина|ына|ская|цкая|ная|ая)$/u', mb_strtolower(trim($last))))
		{
			return 'f';
		}
		$f = mb_strtolower(trim($first));
		if (preg_match('/[ая]$/u', $f) && !in_array($f, ['никита', 'илья', 'лёва', 'саша', 'женя', 'валера', 'миша', 'гоша', 'дима', 'фома', 'кузьма', 'лука'], true))
		{
			return 'f';
		}

		return 'm';
	}

	public static function surname(string $last, string $case, string $gender = 'm'): string
	{
		$last = trim($last);
		if ($last === '' || !isset(self::IDX[$case]))
		{
			return $last;
		}
		if (str_contains($last, '-'))
		{
			return implode('-', array_map(fn ($p) => self::surname($p, $case, $gender), explode('-', $last)));
		}

		$l = mb_strtolower($last);
		$i = self::IDX[$case];
		$cut = fn (int $n): string => mb_substr($last, 0, mb_strlen($last) - $n);

		if (preg_match('/(ко|ых|их|ово|ино|аго|яго)$/u', $l))
		{
			return $last;
		}

		if ($gender === 'f')
		{
			if (preg_match('/(ова|ева|ёва|ина|ына)$/u', $l))
			{
				return $cut(1) . ['ой', 'ой', 'у', 'ой', 'ой'][$i];
			}
			if (preg_match('/(ская|цкая|ная|ая)$/u', $l))
			{
				return $cut(2) . ['ой', 'ой', 'ую', 'ой', 'ой'][$i];
			}
			if (preg_match('/[жчшщгкх]а$/u', $l))
			{
				return $cut(1) . ['и', 'е', 'у', 'ой', 'е'][$i];
			}
			if (preg_match('/а$/u', $l))
			{
				return $cut(1) . ['ы', 'е', 'у', 'ой', 'е'][$i];
			}
			if (preg_match('/я$/u', $l))
			{
				return $cut(1) . ['и', 'е', 'ю', 'ей', 'е'][$i];
			}

			return $last;
		}

		// мужской род
		if (preg_match('/(ский|цкий|ной|ый|ой)$/u', $l))
		{
			$soft = preg_match('/(ский|цкий|ской|цкой)$/u', $l);

			return $cut(2) . ['ого', 'ому', 'ого', $soft ? 'им' : 'ым', 'ом'][$i];
		}
		if (preg_match('/ий$/u', $l))
		{
			return $cut(2) . ['ия', 'ию', 'ия', 'ием', 'ии'][$i];
		}
		if (preg_match('/[жчшщгкх]а$/u', $l))
		{
			return $cut(1) . ['и', 'е', 'у', 'ой', 'е'][$i];
		}
		if (preg_match('/а$/u', $l))
		{
			return $cut(1) . ['ы', 'е', 'у', 'ой', 'е'][$i];
		}
		if (preg_match('/я$/u', $l))
		{
			return $cut(1) . ['и', 'е', 'ю', 'ей', 'е'][$i];
		}
		if (preg_match('/[ьй]$/u', $l))
		{
			return $cut(1) . ['я', 'ю', 'я', 'ем', 'е'][$i];
		}
		if (preg_match('/[еёиоуыэюя]$/u', $l))
		{
			return $last;
		}

		$base = $last;
		if (preg_match('/(?<!ов|ев|ин|ын)ец$/u', $l) && !preg_match('/(ов|ев|ёв|ин|ын)ец$/u', $l))
		{
			$base = $cut(2) . 'ц';
		}
		$tv = preg_match('/[жчшщц]$/u', $l) ? 'ем' : (preg_match('/(ов|ев|ёв|ин|ын)$/u', $l) ? 'ым' : 'ом');
		if (preg_match('/(ов|ев|ёв|ин|ын)$/u', $l))
		{
			$tv = 'ым';
		}

		return $base . ['а', 'у', 'а', $tv, 'е'][$i];
	}
}
