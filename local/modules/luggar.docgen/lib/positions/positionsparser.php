<?php

namespace Luggar\DocGen\Positions;

/**
 * Позиции СЗ из .xlsx: берутся только «Позиция», «Количество» и «Цена за единицу» (или «Сумма» в старых файлах),
 * остальные колонки игнорируются.
 *
 * Правила (решения заказчика):
 *  - столбец «Цена за единицу»: сумма по строке = количество × цена;
 *  - столбец «Сумма» (старый шаблон, без столбца цены): сумма по строке берётся как есть, без умножения;
 *    если в файле есть оба столбца, используется цена;
 *  - пустая цена/сумма допустима, позиция остаётся без суммы;
 *  - названия читаются как текст (числовые названия не превращаются в числа), дубли не схлопываются;
 *  - колонки ищутся по заголовкам (лишние пробелы и регистр не важны), а не по номерам.
 */
final class PositionsParser
{
	/** Допустимые заголовки (после нормализации). */
	private const HEADERS = [
		'name' => ['позиция', 'наименование', 'номенклатурное наименование'],
		'qty' => ['количество', 'кол-во', 'колво', 'кол.'],
		'price' => [
			'цена за единицу', 'цена за единицу с ндс', 'цена за ед.', 'цена за ед', 'цена за ед. с ндс',
			'цена', 'цена с ндс', 'цена, руб.', 'цена, руб', 'цена за единицу, руб.', 'цена за единицу, руб',
		],
		'sum' => ['сумма с ндс', 'сумма'],
	];

	/**
	 * @return array{
	 *   items: array<int,array{n:int,row:int,name:string,qty:float,sum:?float}>,
	 *   errors: string[], total: float, missing_sum: int, count: int
	 * }
	 */
	public static function parseFile(string $path): array
	{
		return self::parseRows(XlsxReader::read($path));
	}

	/** @param array<int,array<int,string>> $rows */
	public static function parseRows(array $rows): array
	{
		$result = ['items' => [], 'errors' => [], 'total' => 0.0, 'missing_sum' => 0, 'count' => 0];

		[$headerRow, $cols] = self::findHeader($rows);
		if ($headerRow === null)
		{
			$result['errors'][] = 'В файле не найдена строка заголовков: нужны колонки «Позиция», «Количество» и «Цена за единицу».';

			return $result;
		}

		$n = 0;
		foreach ($rows as $rowNo => $cells)
		{
			if ($rowNo <= $headerRow)
			{
				continue;
			}
			$name = self::cleanText($cells[$cols['name']] ?? '');
			$qtyRaw = trim($cells[$cols['qty']] ?? '');
			// цена за единицу (новый шаблон) важнее суммы (старый шаблон)
			$byPrice = isset($cols['price']);
			$valueCol = $byPrice ? $cols['price'] : ($cols['sum'] ?? null);
			$sumRaw = $valueCol !== null ? trim($cells[$valueCol] ?? '') : '';
			$what = $byPrice ? 'цена' : 'сумма';

			if ($name === '' && $qtyRaw === '')
			{
				continue; // пустая строка (или заполнены только игнорируемые колонки)
			}
			if ($name === '')
			{
				$result['errors'][] = "Строка $rowNo: не заполнено название позиции.";
				continue;
			}
			$qty = self::number($qtyRaw);
			if ($qty === null || $qty <= 0)
			{
				$result['errors'][] = "Строка $rowNo («" . mb_substr($name, 0, 40) . "»): количество не заполнено или не число.";
				continue;
			}
			$sum = null;
            if ($sumRaw !== '') {
                $sum = self::number($sumRaw);
                if ($sum === null) {
                    $result['errors'][] = "Строка $rowNo («" . mb_substr($name, 0, 40) . "»): $what «{$sumRaw}» не число.";
                    continue;
                }
            }

            // по цене: количество × цена; по старому столбцу «Сумма»: как есть
            $lineTotal = ($sum === null) ? null : round($byPrice ? $qty * $sum : $sum, 2);

            $n++;
            $result['items'][] = [
                'n'    => $n,
                'row'  => (int)$rowNo,
                'name' => $name,
                'qty'  => $qty,
                'sum'  => $lineTotal,   // сумма по строке
            ];
            if ($lineTotal === null) {
                $result['missing_sum']++;
            } else {
                $result['total'] += $lineTotal;
            }
		}

		$result['total'] = round($result['total'], 2);
		$result['count'] = $n;
		if ($n === 0 && !$result['errors'])
		{
			$result['errors'][] = 'В файле нет ни одной позиции.';
		}

		return $result;
	}

	/** @return array{0:?int,1:array<string,int>} */
	private static function findHeader(array $rows): array
	{
		$checked = 0;
		foreach ($rows as $rowNo => $cells)
		{
			if (++$checked > 15)
			{
				break;
			}
			$found = [];
			foreach ($cells as $col => $value)
			{
				$norm = self::normalize($value);
				foreach (self::HEADERS as $key => $variants)
				{
					if (!isset($found[$key]) && in_array($norm, $variants, true))
					{
						$found[$key] = (int)$col;
					}
				}
			}
			if (isset($found['name'], $found['qty']))
			{
				return [(int)$rowNo, $found];
			}
		}

		return [null, []];
	}

	private static function normalize(string $value): string
	{
		$value = mb_strtolower(trim($value));
		$value = str_replace('ё', 'е', $value);

		return trim(preg_replace('/[\s\x{00A0}]+/u', ' ', $value) ?? $value);
	}

	private static function cleanText(string $value): string
	{
		$value = preg_replace('/[\r\n\t\x{00A0}]+/u', ' ', $value) ?? $value;
		$value = preg_replace('/ {2,}/', ' ', $value) ?? $value;

		return trim($value);
	}

	/** «1 234,50», «1234.5», «5» -> float; не число -> null. */
	public static function number(string $raw): ?float
	{
		$raw = trim(str_replace(["\u{00A0}", ' '], '', $raw));
		if ($raw === '')
		{
			return null;
		}
		if (strpos($raw, ',') !== false && strpos($raw, '.') === false)
		{
			$raw = str_replace(',', '.', $raw);
		}
		elseif (strpos($raw, ',') !== false)
		{
			$raw = str_replace(',', '', $raw);
		}
		if (!preg_match('/^-?\d+(\.\d+)?([eE][+-]?\d+)?$/', $raw))
		{
			return null;
		}

		return (float)$raw;
	}
}
