<?php

namespace Luggar\DocGen\Positions;

/**
 * Строки УПД для СЗ на выдачу со склада: три множественных поля заявки —
 * «Номер УПД», «Количество по УПД», «Направление расхода». Все значения — строки, как ввёл инициатор.
 * Строка N собирается из N-х значений каждого поля, поэтому числа значений должны совпадать.
 * Исключение: одно направление расхода при нескольких УПД применяется ко всем строкам.
 */
final class UpdRowsParser
{
	/**
	 * @param mixed $numbers @param mixed $qty @param mixed $directions — массив, строка или пусто
	 * @return array{items: array<int,array{n:int,upd:string,qty:string,direction:string}>, errors: string[], count: int}
	 */
	public static function parse($numbers, $qty, $directions): array
	{
		$result = ['items' => [], 'errors' => [], 'count' => 0];

		$numbers = self::values($numbers);
		$qty = self::values($qty);
		$directions = self::values($directions);

		$n = count($numbers);
		if ($n === 0)
		{
			$result['errors'][] = 'Не указан ни один номер УПД.';

			return $result;
		}
		if (count($directions) === 1 && $n > 1)
		{
			$directions = array_fill(0, $n, $directions[0]);
		}

		if (count($qty) !== $n || count($directions) !== $n)
		{
			$result['errors'][] = 'Число значений в полях не совпадает: номеров УПД — ' . $n
				. ', количеств — ' . count($qty)
				. ', направлений расхода — ' . count($directions) . '. '
				. 'Для каждого УПД заполните количество и направление в том же порядке '
				. '(одно направление можно указать для всех УПД сразу).';

			return $result;
		}

		for ($i = 0; $i < $n; $i++)
		{
			$result['items'][] = [
				'n' => $i + 1,
				'upd' => $numbers[$i],
				'date' => '',
				'qty' => $qty[$i],
				'direction' => $directions[$i],
			];
		}
		$result['count'] = $n;

		return $result;
	}

	/** Колонки табличного поля «Строки УПД» (пресет luggar_rows_upd) => ключи позиции. */
	public const COLUMNS = ['UPD_NOMER' => 'upd', 'DATA_UPD' => 'date', 'UPD_KOLICHESTVO' => 'qty', 'UPD_NAPRAVLENIE' => 'direction'];

	/**
	 * Строки из табличного поля (JSON или массив [{UPD_NOMER, DATA_UPD, UPD_KOLICHESTVO, UPD_NAPRAVLENIE}, …]).
	 * Каждая строка должна быть заполнена целиком.
	 * @return array{items: array<int,array{n:int,upd:string,date:string,qty:string,direction:string}>, errors: string[], count: int}
	 */
	public static function parseTable($value): array
	{
		$result = ['items' => [], 'errors' => [], 'count' => 0];
		$rows = \Luggar\DocGen\Property\RowsTable::rows($value, array_map(
			static fn($code) => [$code, $code, 'Y'], array_keys(self::COLUMNS)
		));
		if (!$rows)
		{
			$result['errors'][] = 'Не заполнена ни одна строка УПД.';

			return $result;
		}

		$titles = ['upd' => 'номер УПД', 'date' => 'Дата УПД', 'qty' => 'количество', 'direction' => 'направление расхода'];
		$n = 0;
		foreach ($rows as $i => $row)
		{
			$item = ['n' => 0];
			$missing = [];
			foreach (self::COLUMNS as $code => $key)
			{
				$item[$key] = (string)($row[$code] ?? '');
				if ($item[$key] === '')
				{
					$missing[] = $titles[$key];
				}
			}
			if ($missing)
			{
				$result['errors'][] = 'Строка ' . ($i + 1) . ': не заполнено — ' . implode(', ', $missing) . '.';
				continue;
			}
			$item['n'] = ++$n;
			$result['items'][] = $item;
		}
		$result['count'] = $n;

		return $result;
	}

	/** Непустые значения по порядку; строка с переводами строк делится на значения. @return string[] */
	private static function values($value): array
	{
		if ($value === null || $value === '' || $value === false)
		{
			return [];
		}
		if (!is_array($value))
		{
			$value = preg_split('/\R/u', (string)$value) ?: [];
		}

		$out = [];
		array_walk_recursive($value, static function ($v) use (&$out) {
			$v = trim(preg_replace('/[\s\x{00A0}]+/u', ' ', (string)$v) ?? (string)$v);
			if ($v !== '')
			{
				$out[] = $v;
			}
		});

		return $out;
	}

	/** Простой текст для описаний заданий. */
	public static function text(array $items): string
	{
		$lines = [];
		foreach ($items as $it)
		{
			$lines[] = $it['n'] . '. УПД ' . $it['upd'] . ' — ' . $it['qty'] . ' — ' . $it['direction'];
		}

		return implode("\n", $lines);
	}
}
