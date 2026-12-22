<?php

namespace Luggar\DocGen\Positions;

/**
 * Номенклатура для выдачи со склада из .xlsx: колонки «Наименование», «Единица», «Количество».
 * Первый лист, строка 1 — заголовки (регистр и лишние пробелы не важны), данные со строки 2.
 * Если в первой строке заголовков нет, колонки берутся по позиции A, B, C, а первая строка считается данными.
 * Чтение файла делает XlsxReader, разбор чисел — PositionsParser::number().
 */
final class NomenclatureParser
{
	private const HEADERS = [
		'name' => ['наименование', 'позиция', 'номенклатура', 'номенклатурное наименование'],
		'unit' => ['единица', 'единица измерения', 'ед.', 'ед', 'ед. изм.', 'ед.изм.', 'ед изм'],
		'qty' => ['количество', 'кол-во', 'колво', 'кол.'],
	];

	/**
	 * @return array{items: array<int,array{n:int,row:int,name:string,unit:string,qty:float}>, errors: string[], count: int}
	 */
	public static function parseFile(string $path): array
	{
		return self::parseRows(XlsxReader::read($path));
	}

	/** @param array<int,array<int,string>> $rows */
	public static function parseRows(array $rows): array
	{
		$result = ['items' => [], 'errors' => [], 'count' => 0];

		if (!$rows)
		{
			$result['errors'][] = 'В файле нет ни одной позиции.';

			return $result;
		}
		[$headerRow, $cols] = self::findHeader($rows);
		$n = 0;
		foreach ($rows as $rowNo => $cells)
		{
			if ($rowNo <= $headerRow)
			{
				continue;
			}
			$name = self::cleanText($cells[$cols['name']] ?? '');
			$unit = isset($cols['unit']) ? self::cleanText($cells[$cols['unit']] ?? '') : '';
			$qtyRaw = trim($cells[$cols['qty']] ?? '');

			if ($name === '' && $qtyRaw === '' && $unit === '')
			{
				continue;
			}
			if ($name === '')
			{
				$result['errors'][] = "Строка $rowNo: не заполнено наименование.";
				continue;
			}
			if ($unit === '')
			{
				$result['errors'][] = "Строка $rowNo («" . mb_substr($name, 0, 40) . "»): не указана единица измерения.";
				continue;
			}
			$qty = PositionsParser::number($qtyRaw);
			if ($qty === null || $qty <= 0)
			{
				$result['errors'][] = "Строка $rowNo («" . mb_substr($name, 0, 40) . "»): количество не заполнено или не число.";
				continue;
			}

			$n++;
			$result['items'][] = ['n' => $n, 'row' => (int)$rowNo, 'name' => $name, 'unit' => $unit, 'qty' => $qty];
		}

		$result['count'] = $n;
		if ($n === 0 && !$result['errors'])
		{
			$result['errors'][] = 'В файле нет ни одной позиции.';
		}

		return $result;
	}

	/**
	 * Заголовки ищутся только в первой строке файла. Нет заголовков «Наименование» и «Количество» —
	 * колонки A, B, C по позиции, первая строка тогда данные (возвращается строка 0).
	 *
	 * @return array{0:int,1:array<string,int>}
	 */
	private static function findHeader(array $rows): array
	{
		$firstNo = array_key_first($rows);
		$found = [];
		foreach ($rows[$firstNo] ?? [] as $col => $value)
		{
			$norm = self::normalize((string)$value);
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
			return [(int)$firstNo, $found];
		}

		return [0, ['name' => 0, 'unit' => 1, 'qty' => 2]];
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
}
