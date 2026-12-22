<?php

namespace Luggar\DocGen\Positions;

/**
 * Минимальный читатель .xlsx без сторонних библиотек (ZipArchive + SimpleXML).
 * Читает первый лист: sharedStrings, inlineStr, числа. Значения возвращаются как есть, строками:
 * ячейка с числом 7448011008 даст '7448011008', а не float (для названий это важно).
 * Формулы не вычисляются (берётся сохранённое значение).
 *
 * Защита: ограничение распакованного размера и числа строк, XML с DOCTYPE/ENTITY отклоняется.
 */
final class XlsxReader
{
	public const MAX_XML_BYTES = 20 * 1024 * 1024;
	public const MAX_ROWS = 20000;

	/**
	 * @return array<int,array<int,string>> номер строки в файле (с 1) => [индекс колонки с 0 => значение]
	 */
	public static function read(string $path): array
	{
		if (!class_exists(\ZipArchive::class))
		{
			throw new \RuntimeException('Не доступно расширение PHP zip (ZipArchive)');
		}
		if (!is_file($path))
		{
			throw new \RuntimeException('Файл не найден: ' . $path);
		}

		$zip = new \ZipArchive();
		if ($zip->open($path) !== true)
		{
			throw new \RuntimeException('Файл не открывается как .xlsx (повреждён или это другой формат)');
		}

		try
		{
			$sheetPath = self::firstSheetPath($zip);
			$sheetXml = self::entry($zip, $sheetPath);
			if ($sheetXml === null)
			{
				throw new \RuntimeException('В файле нет листа с данными');
			}
			$shared = self::sharedStrings(self::entry($zip, 'xl/sharedStrings.xml'));
		}
		finally
		{
			$zip->close();
		}

		return self::rows($sheetXml, $shared);
	}

	/**
	 * Первый лист целиком для таблиц «из файла»: значения, объединения, скрытые строки/столбцы и формат чисел.
	 *
	 * @return array{
	 *   rows: array<int,array<int,string>>,
	 *   formats: array<int,array<int,string>>,
	 *   merges: array<int,array{r1:int,c1:int,r2:int,c2:int}>,
	 *   hidden_rows: array<int,bool>,
	 *   hidden_cols: array<int,bool>
	 * }
	 * Индексы: строки с 1 (как в Excel), столбцы с 0. formats — код формата числа ячейки (только для непустых, не General).
	 */
	public static function readSheet(string $path): array
	{
		if (!class_exists(\ZipArchive::class))
		{
			throw new \RuntimeException('Не доступно расширение PHP zip (ZipArchive)');
		}
		if (!is_file($path))
		{
			throw new \RuntimeException('Файл не найден: ' . $path);
		}
		$zip = new \ZipArchive();
		if ($zip->open($path) !== true)
		{
			throw new \RuntimeException('Файл не открывается как .xlsx (повреждён или это другой формат)');
		}
		try
		{
			$sheetXml = self::entry($zip, self::firstSheetPath($zip));
			if ($sheetXml === null)
			{
				throw new \RuntimeException('В файле нет листа с данными');
			}
			$shared = self::sharedStrings(self::entry($zip, 'xl/sharedStrings.xml'));
			$styles = self::styleFormats(self::entry($zip, 'xl/styles.xml'));
		}
		finally
		{
			$zip->close();
		}

		$out = ['rows' => self::rows($sheetXml, $shared), 'formats' => [], 'merges' => [], 'hidden_rows' => [], 'hidden_cols' => []];
		$x = self::xml($sheetXml);

		if (isset($x->cols))
		{
			foreach ($x->cols->col as $col)
			{
				if ((string)$col['hidden'] === '1' || (string)$col['hidden'] === 'true')
				{
					for ($i = (int)$col['min']; $i <= (int)$col['max'] && $i <= 16384; $i++)
					{
						$out['hidden_cols'][$i - 1] = true;
					}
				}
			}
		}
		if (isset($x->mergeCells))
		{
			foreach ($x->mergeCells->mergeCell as $m)
			{
				$ref = explode(':', (string)$m['ref']);
				if (count($ref) !== 2)
				{
					continue;
				}
				$out['merges'][] = [
					'r1' => (int)preg_replace('/\D/', '', $ref[0]), 'c1' => self::columnIndex($ref[0]),
					'r2' => (int)preg_replace('/\D/', '', $ref[1]), 'c2' => self::columnIndex($ref[1]),
				];
			}
		}
		if (isset($x->sheetData))
		{
			$rowNo = 0;
			foreach ($x->sheetData->row as $row)
			{
				$rowNo = isset($row['r']) ? (int)$row['r'] : $rowNo + 1;
				if ((string)$row['hidden'] === '1' || (string)$row['hidden'] === 'true')
				{
					$out['hidden_rows'][$rowNo] = true;
				}
				$col = -1;
				foreach ($row->c as $c)
				{
					$col = isset($c['r']) ? self::columnIndex((string)$c['r']) : $col + 1;
					$type = (string)$c['t'];
					if (isset($c['s']) && ($type === '' || $type === 'n') && isset($c->v))
					{
						$code = $styles[(int)$c['s']] ?? '';
						if ($code !== '' && strcasecmp($code, 'General') !== 0)
						{
							$out['formats'][$rowNo][$col] = $code;
						}
					}
				}
			}
		}

		return $out;
	}

	/** Встроенные форматы Excel, которые встречаются в ведомостях. */
	private const BUILTIN_FORMATS = [
		0 => 'General', 1 => '0', 2 => '0.00', 3 => '#,##0', 4 => '#,##0.00', 9 => '0%', 10 => '0.00%',
		11 => '0.00E+00', 14 => 'dd.mm.yyyy', 15 => 'd-mmm-yy', 16 => 'd-mmm', 17 => 'mmm-yy', 18 => 'h:mm AM/PM',
		19 => 'h:mm:ss AM/PM', 20 => 'h:mm', 21 => 'h:mm:ss', 22 => 'dd.mm.yyyy h:mm', 37 => '#,##0 ;(#,##0)',
		38 => '#,##0 ;[Red](#,##0)', 39 => '#,##0.00;(#,##0.00)', 40 => '#,##0.00;[Red](#,##0.00)', 49 => '@',
	];

	/** @return array<int,string> индекс стиля ячейки (атрибут s) => код формата числа */
	private static function styleFormats(?string $data): array
	{
		if ($data === null)
		{
			return [];
		}
		$x = self::xml($data);
		$custom = [];
		if (isset($x->numFmts))
		{
			foreach ($x->numFmts->numFmt as $f)
			{
				$custom[(int)$f['numFmtId']] = (string)$f['formatCode'];
			}
		}
		$out = [];
		if (isset($x->cellXfs))
		{
			$i = 0;
			foreach ($x->cellXfs->xf as $xf)
			{
				$id = (int)$xf['numFmtId'];
				$out[$i++] = $custom[$id] ?? (self::BUILTIN_FORMATS[$id] ?? 'General');
			}
		}

		return $out;
	}

	/** Индекс колонки по ссылке «AB12» -> 27. */
	public static function columnIndex(string $ref): int
	{
		$letters = preg_replace('/[^A-Za-z]/', '', $ref) ?? '';
		$n = 0;
		foreach (str_split(strtoupper($letters)) as $ch)
		{
			$n = $n * 26 + (ord($ch) - 64);
		}

		return max(0, $n - 1);
	}

	private static function entry(\ZipArchive $zip, string $name): ?string
	{
		$stat = $zip->statName($name);
		if ($stat === false)
		{
			return null;
		}
		if ($stat['size'] > self::MAX_XML_BYTES)
		{
			throw new \RuntimeException('Файл слишком большой для разбора: ' . $name);
		}
		$data = $zip->getFromName($name);

		return $data === false ? null : $data;
	}

	private static function firstSheetPath(\ZipArchive $zip): string
	{
		$workbook = self::entry($zip, 'xl/workbook.xml');
		$rels = self::entry($zip, 'xl/_rels/workbook.xml.rels');
		if ($workbook !== null && $rels !== null)
		{
			$wb = self::xml($workbook);
			$wb->registerXPathNamespace('m', 'http://schemas.openxmlformats.org/spreadsheetml/2006/main');
			$sheets = $wb->xpath('//m:sheets/m:sheet');
			if ($sheets)
			{
				$rid = (string)$sheets[0]->attributes('http://schemas.openxmlformats.org/officeDocument/2006/relationships')->id;
				$rx = self::xml($rels);
				foreach ($rx->Relationship as $rel)
				{
					if ((string)$rel['Id'] === $rid)
					{
						$target = (string)$rel['Target'];
						$target = ltrim($target, '/');

						return strpos($target, 'xl/') === 0 ? $target : 'xl/' . $target;
					}
				}
			}
		}

		return 'xl/worksheets/sheet1.xml';
	}

	private static function xml(string $data): \SimpleXMLElement
	{
		if (stripos($data, '<!DOCTYPE') !== false || stripos($data, '<!ENTITY') !== false)
		{
			throw new \RuntimeException('Файл содержит недопустимую XML-разметку');
		}
		$prev = libxml_use_internal_errors(true);
		try
		{
			$x = simplexml_load_string($data, \SimpleXMLElement::class, LIBXML_NONET | LIBXML_COMPACT);
		}
		finally
		{
			libxml_clear_errors();
			libxml_use_internal_errors($prev);
		}
		if ($x === false)
		{
			throw new \RuntimeException('XML внутри файла не разобран');
		}

		return $x;
	}

	/** @return string[] */
	private static function sharedStrings(?string $data): array
	{
		if ($data === null)
		{
			return [];
		}
		$x = self::xml($data);
		$out = [];
		foreach ($x->si as $si)
		{
			$out[] = self::stringItem($si);
		}

		return $out;
	}

	/** Текст элемента si/is: либо <t>, либо набор <r><t>…</t></r> (форматированный текст). */
	private static function stringItem(\SimpleXMLElement $si): string
	{
		if (isset($si->t))
		{
			return (string)$si->t;
		}
		$text = '';
		foreach ($si->r as $run)
		{
			$text .= (string)$run->t;
		}

		return $text;
	}

	/** @param string[] $shared */
	private static function rows(string $sheetXml, array $shared): array
	{
		$x = self::xml($sheetXml);
		$out = [];
		if (!isset($x->sheetData))
		{
			return $out;
		}

		$rowNo = 0;
		foreach ($x->sheetData->row as $row)
		{
			$rowNo = isset($row['r']) ? (int)$row['r'] : $rowNo + 1;
			if ($rowNo > self::MAX_ROWS)
			{
				throw new \RuntimeException('В файле больше ' . self::MAX_ROWS . ' строк');
			}
			$cells = [];
			$col = -1;
			foreach ($row->c as $c)
			{
				$col = isset($c['r']) ? self::columnIndex((string)$c['r']) : $col + 1;
				$type = (string)$c['t'];
				if ($type === 's')
				{
					$value = $shared[(int)$c->v] ?? '';
				}
				elseif ($type === 'inlineStr')
				{
					$value = isset($c->is) ? self::stringItem($c->is) : '';
				}
				elseif ($type === 'b')
				{
					$value = ((string)$c->v === '1') ? '1' : '0';
				}
				else
				{
					$value = isset($c->v) ? (string)$c->v : '';
				}
				if ($value !== '')
				{
					$cells[$col] = $value;
				}
			}
			if ($cells)
			{
				$out[$rowNo] = $cells;
			}
		}

		return $out;
	}
}
