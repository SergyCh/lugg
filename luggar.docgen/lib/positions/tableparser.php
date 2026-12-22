<?php

namespace Luggar\DocGen\Positions;

/**
 * Таблица позиций «из файла»: столбцы и их порядок берутся из Excel пользователя.
 *
 * Правила (решения заказчика):
 *  - строка заголовков — первая видимая строка, где заполнены хотя бы две ячейки;
 *  - столбец без заголовка не переносится (если в нём есть данные — предупреждение);
 *  - скрытые строки и столбцы не переносятся;
 *  - таблица заканчивается на первой пустой строке; строка «Итого»/«Всего» — итог, а не позиция;
 *  - объединённые ячейки сохраняются (по вертикали и по горизонтали);
 *  - режим file_recalc: стоимость = количество × цена, итог — сумма стоимостей;
 *    если нет столбца количества или цены — значения как в файле, с предупреждением;
 *  - режим file_asis: всё как в файле, итог из строки «Итого»; расчёт сверяется, расхождения — предупреждения;
 *  - режим file_plain (выдача со склада): таблица как в файле, без сумм и итога; строка «Итого/Всего» остаётся строкой таблицы
 *    (в позиции и счётчик не входит); итог не нужен, ошибки — только нет заголовков или нет строк.
 * Предупреждения не останавливают процесс, ошибки (нет заголовков, нет строк, нет итога) — останавливают.
 */
final class TableParser
{
	public const MODE_STANDARD = 'standard';
	public const MODE_RECALC = 'file_recalc';
	public const MODE_ASIS = 'file_asis';
	public const MODE_PLAIN = 'file_plain';

	public const MAX_WARNINGS = 15;

	/** Начала заголовков (после нормализации), по которым узнаются роли столбцов. Порядок проверки важен: цена раньше суммы. */
	private const ROLES = [
		'qty' => ['количество', 'кол-во', 'кол.', 'колво', 'кол ', 'кол-во,'],
		'price' => ['цена', 'стоимость за ед', 'стоимость единиц', 'стоимость 1 '],
		'sum' => ['сумма', 'стоимость', 'ориент', 'всего'],
		'name' => ['наименование', 'позиция', 'номенклатур', 'название'],
	];

	/** Режим из значения поля процесса (код варианта и/или его название). Пусто/неизвестно — стандартная таблица. */
	public static function mode(string $text): string
	{
		$t = mb_strtolower(trim($text));
		if ($t === '')
		{
			return self::MODE_STANDARD;
		}
		if (strpos($t, self::MODE_ASIS) !== false || mb_strpos($t, 'как в файле') !== false)
		{
			return self::MODE_ASIS;
		}
		if (strpos($t, self::MODE_RECALC) !== false || (mb_strpos($t, 'файл') !== false && mb_strpos($t, 'пересчит') !== false))
		{
			return self::MODE_RECALC;
		}
		if (strpos($t, self::MODE_PLAIN) !== false || mb_strpos($t, 'из файла') !== false)
		{
			return self::MODE_PLAIN;
		}

		return self::MODE_STANDARD;
	}

	/** Позиции из JSON поля: таблица «из файла» (объект с v=2) или null для обычного списка позиций. */
	public static function fromJson($data): ?array
	{
		if (is_string($data))
		{
			$data = json_decode($data, true);
		}

		return (is_array($data) && (int)($data['v'] ?? 0) === 2 && isset($data['columns'], $data['rows'])) ? $data : null;
	}

	public static function parseFile(string $path, string $mode, string $currency = 'RUB'): array
	{
		return self::parse(XlsxReader::readSheet($path), $mode, $currency);
	}

	/**
	 * @param array{rows:array,formats?:array,merges?:array,hidden_rows?:array,hidden_cols?:array} $sheet
	 * @return array{
	 *   v:int, mode:string, recalc:bool, currency:string,
	 *   columns: array<int,array{title:string,role:string,num:bool,added?:bool}>,
	 *   rows: array<int,array{row:int,cells:array<int,?array{t:string,n:?float,rs:int,cs:int}>}>,
	 *   total: ?array{label:string,value:float,col:int},
	 *   items: array, count:int, missing_sum:int, total_value:float,
	 *   warnings: string[], errors: string[]
	 * }
	 */
	public static function parse(array $sheet, string $mode, string $currency = 'RUB'): array
	{
		$mode = in_array($mode, [self::MODE_ASIS, self::MODE_PLAIN], true) ? $mode : self::MODE_RECALC;
		$plain = $mode === self::MODE_PLAIN;
		$summary = []; // строки «Итого/Всего» в режиме file_plain: остаются в таблице, но не позиции
		$res = [
			'v' => 2, 'mode' => $mode, 'recalc' => $mode === self::MODE_RECALC, 'currency' => $currency,
			'columns' => [], 'rows' => [], 'total' => null, 'items' => [], 'count' => 0, 'missing_sum' => 0,
			'total_value' => 0.0, 'warnings' => [], 'errors' => [],
		];

		$rows = (array)($sheet['rows'] ?? []);
		$formats = (array)($sheet['formats'] ?? []);
		$hiddenR = (array)($sheet['hidden_rows'] ?? []);
		$hiddenC = (array)($sheet['hidden_cols'] ?? []);

		// объединения: ячейка-начало и покрытые ячейки
		$origin = [];
		$cover = [];
		$maxRow = $rows ? max(array_keys($rows)) : 0;
		$maxCol = 0;
		foreach ($rows as $cells)
		{
			$maxCol = max($maxCol, $cells ? max(array_keys($cells)) : 0);
		}
		foreach ((array)($sheet['merges'] ?? []) as $m)
		{
			$origin[$m['r1']][$m['c1']] = $m;
			for ($r = $m['r1']; $r <= $m['r2']; $r++)
			{
				for ($c = $m['c1']; $c <= $m['c2']; $c++)
				{
					if ($r !== $m['r1'] || $c !== $m['c1'])
					{
						$cover[$r][$c] = $m;
					}
				}
			}
			$maxRow = max($maxRow, $m['r2']);
			$maxCol = max($maxCol, $m['c2']);
		}

		$text = static function (int $r, int $c) use ($rows, $formats): string {
			$raw = (string)($rows[$r][$c] ?? '');

			return $raw === '' ? '' : self::display($raw, (string)($formats[$r][$c] ?? ''));
		};

		// строка заголовков
		$header = null;
		$checked = 0;
		foreach (array_keys($rows) as $r)
		{
			if (++$checked > 20)
			{
				break;
			}
			if (!empty($hiddenR[$r]))
			{
				continue;
			}
			$filled = 0;
			foreach ($rows[$r] as $c => $v)
			{
				if (empty($hiddenC[$c]) && !isset($cover[$r][$c]) && $text($r, $c) !== '')
				{
					$filled++;
				}
			}
			if ($filled >= 2)
			{
				$header = $r;
				break;
			}
		}
		if ($header === null)
		{
			$res['errors'][] = 'В файле не найдена строка заголовков: в первой строке таблицы должны быть названия столбцов (хотя бы два).';

			return $res;
		}

		// столбцы: видимые, с заголовком
		$cols = [];
		$dataStart = $header + 1;
		for ($c = 0; $c <= $maxCol; $c++)
		{
			if (!empty($hiddenC[$c]) || isset($cover[$header][$c]))
			{
				continue;
			}
			$title = $text($header, $c);
			if ($title === '')
			{
				continue;
			}
			$cols[$c] = ['title' => $title, 'role' => '', 'num' => false];
			if (isset($origin[$header][$c]))
			{
				$dataStart = max($dataStart, $origin[$header][$c]['r2'] + 1); // заголовок на две строки
			}
		}
		$colIdx = array_keys($cols);

		// строки данных: до первой пустой строки или строки «Итого»
		$dataRows = [];
		$totalRow = null;
		for ($r = $dataStart; $r <= $maxRow; $r++)
		{
			if (!empty($hiddenR[$r]))
			{
				continue;
			}
			$hasValue = false;
			$first = null;
			foreach ($colIdx as $c)
			{
				$coveredFromAbove = isset($cover[$r][$c]) && $cover[$r][$c]['r1'] < $r && $cover[$r][$c]['r1'] >= $dataStart;
				$t = isset($cover[$r][$c]) ? '' : $text($r, $c);
				if ($t !== '' || $coveredFromAbove)
				{
					$hasValue = true;
				}
				if ($first === null && $t !== '')
				{
					$first = $t;
				}
			}
			if (!$hasValue)
			{
				break;
			}
			if ($first !== null && preg_match('/^\s*(итого|всего)\b/iu', $first))
			{
				if ($plain)
				{
					$summary[$r] = true;
					$dataRows[] = $r;
					continue;
				}
				$totalRow = $r;
				break;
			}
			$dataRows[] = $r;
		}
		if (!$dataRows)
		{
			$res['errors'][] = 'В таблице под строкой заголовков нет ни одной строки.';

			return $res;
		}
		$inData = array_flip($dataRows);

		// столбцы без заголовка, в которых есть данные
		for ($c = 0; $c <= $maxCol; $c++)
		{
			if (isset($cols[$c]) || !empty($hiddenC[$c]))
			{
				continue;
			}
			$n = 0;
			foreach ($dataRows as $r)
			{
				if (!isset($cover[$r][$c]) && $text($r, $c) !== '')
				{
					$n++;
				}
			}
			if ($n > 0)
			{
				$res['warnings'][] = 'Столбец ' . self::letter($c) . ' без заголовка не перенесён (заполнено ячеек: ' . $n . ').';
			}
		}

		// ячейки таблицы
		$colPos = array_flip($colIdx);
		$table = [];
		foreach ($dataRows as $r)
		{
			$cells = [];
			foreach ($colIdx as $c)
			{
				$cv = $cover[$r][$c] ?? null;
				if ($cv !== null && isset($inData[$cv['r1']]) && isset($colPos[$cv['c1']]))
				{
					$cells[] = null; // продолжение объединённой ячейки
					continue;
				}
				$t = $cv !== null ? '' : $text($r, $c);
				$rs = 1;
				$cs = 1;
				if ($cv === null && isset($origin[$r][$c]))
				{
					$m = $origin[$r][$c];
					$rs = 0;
					foreach ($dataRows as $dr)
					{
						if ($dr >= $m['r1'] && $dr <= $m['r2'])
						{
							$rs++;
						}
					}
					$cs = 0;
					foreach ($colIdx as $cc)
					{
						if ($cc >= $m['c1'] && $cc <= $m['c2'])
						{
							$cs++;
						}
					}
					$rs = max(1, $rs);
					$cs = max(1, $cs);
				}
				$raw = $cv !== null ? '' : (string)($rows[$r][$c] ?? '');
				$cells[] = ['t' => $t, 'n' => self::numeric($raw), 'rs' => $rs, 'cs' => $cs];
			}
			$table[] = ['row' => $r, 'cells' => $cells];
		}
		$cols = array_values($cols);

		// роли столбцов и числовые столбцы
		$role = [];
		foreach (self::ROLES as $key => $prefixes)
		{
			foreach ($cols as $i => $col)
			{
				if ($cols[$i]['role'] !== '')
				{
					continue;
				}
				$norm = self::normalize($col['title']);
				foreach ($prefixes as $p)
				{
					if (mb_strpos($norm, $p) === 0)
					{
						$cols[$i]['role'] = $key;
						$role[$key] = $i;
						break 2;
					}
				}
			}
		}
		if (!isset($role['name']))
		{
			foreach ($cols as $i => $col)
			{
				if ($col['role'] === '')
				{
					$cols[$i]['role'] = 'name';
					$role['name'] = $i;
					break;
				}
			}
		}
		foreach ($cols as $i => $col)
		{
			$filled = 0;
			$nums = 0;
			foreach ($table as $tr)
			{
				$cell = $tr['cells'][$i];
				if ($cell !== null && $cell['t'] !== '')
				{
					$filled++;
					$nums += $cell['n'] !== null ? 1 : 0;
				}
			}
			$cols[$i]['num'] = $filled > 0 && $nums === $filled && $col['role'] !== 'name';
		}

		// пересчёт
		$recalc = $mode === self::MODE_RECALC;
		if ($recalc && !(isset($role['qty'], $role['price'])))
		{
			$miss = !isset($role['qty']) ? 'количества' : 'цены';
			$res['warnings'][] = 'Суммы не пересчитаны: в таблице нет столбца ' . $miss
				. ' (заголовок должен начинаться со слов «Количество»/«Кол-во» и «Цена»). Значения взяты как в файле.';
			$recalc = false;
		}
		$res['recalc'] = $recalc;
		if ($recalc)
		{
			$qi = $role['qty'];
			$pi = $role['price'];
			if (!isset($role['sum']))
			{
				$cols[] = ['title' => 'Сумма', 'role' => 'sum', 'num' => true, 'added' => true];
				$role['sum'] = count($cols) - 1;
				foreach ($table as $k => $tr)
				{
					$table[$k]['cells'][] = ['t' => '', 'n' => null, 'rs' => 1, 'cs' => 1];
				}
			}
			$si = $role['sum'];
			$skip = 0;
			foreach ($table as $k => $tr)
			{
				if ($skip > 0)
				{
					$skip--;
					$table[$k]['cells'][$si] = null;
					continue;
				}
				if ($tr['cells'][$si] === null && !($cols[$si]['added'] ?? false))
				{
					continue; // ячейка внутри объединения из соседнего столбца (например, строка-раздел)
				}
				$p = $tr['cells'][$pi];
				$q = $tr['cells'][$qi];
				if ($p !== null && $q !== null && $p['n'] !== null && $q['n'] !== null)
				{
					$v = round($q['n'] * $p['n'], 2);
					$rs = max(1, (int)$p['rs']);
					$table[$k]['cells'][$si] = ['t' => Money::number($v, Money::STYLE_SPACED), 'n' => $v, 'rs' => $rs, 'cs' => 1];
					$skip = $rs - 1;
				}
				else
				{
					$table[$k]['cells'][$si] = ['t' => '', 'n' => null, 'rs' => 1, 'cs' => 1];
					if ($p !== null && $q !== null && ($p['t'] !== '' || $q['t'] !== ''))
					{
						$res['missing_sum']++;
					}
				}
			}
			$cols[$si]['num'] = true;
		}

		if (!$plain)
		{
			// итог
			$sumCol = $role['sum'] ?? null;
			$columnTotal = null;
			if ($sumCol !== null)
			{
				$columnTotal = 0.0;
				foreach ($table as $tr)
				{
					$cell = $tr['cells'][$sumCol];
					if ($cell !== null && $cell['n'] !== null)
					{
						$columnTotal += $cell['n'];
					}
				}
				$columnTotal = round($columnTotal, 2);
			}
			$fileTotal = null;
			$fileTotalCol = $sumCol;
			if ($totalRow !== null)
			{
				if ($sumCol !== null && !($cols[$sumCol]['added'] ?? false))
				{
					$fileTotal = self::numeric((string)($rows[$totalRow][$colIdx[$sumCol]] ?? ''));
				}
				if ($fileTotal === null)
				{
					foreach (array_reverse($colIdx, true) as $i => $c)
					{
						$v = self::numeric((string)($rows[$totalRow][$c] ?? ''));
						if ($v !== null)
						{
							$fileTotal = $v;
							$fileTotalCol = $i;
							break;
						}
					}
				}
			}
			$label = $totalRow !== null ? self::cleanText((string)($rows[$totalRow][$colIdx[0]] ?? '')) : '';
			$label = $label !== '' && preg_match('/^\s*(итого|всего)/iu', $label) ? rtrim($label, ': ') : 'Итого';

			if ($recalc)
			{
				$res['total'] = ['label' => $label, 'value' => (float)$columnTotal, 'col' => (int)$sumCol];
				if ($fileTotal !== null && abs($fileTotal - (float)$columnTotal) > 0.01)
				{
					$res['warnings'][] = 'Итого в файле ' . Money::number($fileTotal, Money::STYLE_SPACED)
						. ', после пересчёта ' . Money::number((float)$columnTotal, Money::STYLE_SPACED) . '. В документ попадёт пересчитанное.';
				}
			}
			elseif ($fileTotal !== null)
			{
				$res['total'] = ['label' => $label, 'value' => $fileTotal, 'col' => (int)$fileTotalCol];
				if ($columnTotal !== null && $fileTotalCol === $sumCol && abs($fileTotal - $columnTotal) > 0.01)
				{
					$res['warnings'][] = 'Итого в файле ' . Money::number($fileTotal, Money::STYLE_SPACED)
						. ' не совпадает с суммой столбца «' . $cols[$sumCol]['title'] . '»: ' . Money::number($columnTotal, Money::STYLE_SPACED) . '.';
				}
			}
			elseif ($columnTotal !== null)
			{
				$res['total'] = ['label' => 'Итого', 'value' => $columnTotal, 'col' => (int)$sumCol];
			}

			// без итога записка дальше не идёт (решение заказчика для обоих режимов «из файла»)
			if ($res['total'] === null)
			{
				$res['errors'][] = $mode === self::MODE_RECALC
					? 'В таблице нет итога: не удалось пересчитать суммы. Добавьте столбцы «Количество» и «Цена» (тогда итог посчитается сам) '
						. 'или строку «Итого» с суммой под таблицей.'
					: 'В таблице нет итога. Добавьте под таблицей строку «Итого» с суммой '
						. 'или столбец «Сумма»/«Стоимость» — тогда итог посчитается по нему.';
			}
		}

		// сверка «как в файле»: количество × цена = сумма
		if (!$plain && !$recalc && isset($role['qty'], $role['price'], $role['sum']))
		{
			foreach ($table as $tr)
			{
				$q = $tr['cells'][$role['qty']];
				$p = $tr['cells'][$role['price']];
				$s = $tr['cells'][$role['sum']];
				if ($q === null || $p === null || $s === null || $q['n'] === null || $p['n'] === null || $s['n'] === null)
				{
					continue;
				}
				$calc = round($q['n'] * $p['n'], 2);
				if (abs($calc - $s['n']) > 0.01)
				{
					$res['warnings'][] = 'Строка ' . $tr['row'] . ': ' . $q['t'] . ' × ' . $p['t'] . ' = '
						. Money::number($calc, Money::STYLE_SPACED) . ', в файле «' . $s['t'] . '».';
				}
			}
		}

		if ($plain && !isset($role['qty']))
		{
			$res['warnings'][] = 'В таблице не найден столбец количества (заголовок должен начинаться со слов «Количество»/«Кол-во»). Таблица перенесена как в файле.';
		}

		// позиции в прежнем формате: для счётчиков карточки и будущего распределения по счетам
		$ni = $role['name'];
		$last = [];
		$n = 0;
		foreach ($table as $tr)
		{
			foreach ($tr['cells'] as $i => $cell)
			{
				if ($cell !== null)
				{
					$last[$i] = $cell;
				}
			}
			if (isset($summary[$tr['row']]))
			{
				continue; // строка «Итого» в таблице есть, позицией не считается
			}
			$val = static function (?string $key) use ($role, $tr) {
				if ($key === null || !isset($role[$key]))
				{
					return null;
				}
				$cell = $tr['cells'][$role[$key]];

				return $cell === null ? null : $cell['n'];
			};
			$res['items'][] = [
				'n' => ++$n,
				'row' => $tr['row'],
				'name' => (string)($last[$ni]['t'] ?? ''),
				'qty' => $val('qty'),
				'price' => $val('price'),
				'sum' => $val('sum'),
			];
		}

		if (count($res['warnings']) > self::MAX_WARNINGS)
		{
			$more = count($res['warnings']) - self::MAX_WARNINGS;
			$res['warnings'] = array_slice($res['warnings'], 0, self::MAX_WARNINGS);
			$res['warnings'][] = 'И ещё замечаний: ' . $more . '.';
		}

		$res['columns'] = $cols;
		$res['rows'] = $table;
		$res['count'] = $n;
		$res['total_value'] = $res['total'] !== null ? (float)$res['total']['value'] : 0.0;

		return $res;
	}

	/** То, что сохраняется в поле «Позиции (JSON)»: без служебных сообщений. */
	public static function toJson(array $table): string
	{
		$keep = array_intersect_key($table, array_flip(['v', 'mode', 'recalc', 'currency', 'columns', 'rows', 'total', 'items', 'count', 'total_value']));

		return (string)json_encode($keep, JSON_UNESCAPED_UNICODE);
	}

	/** Значение ячейки как в Excel: число по формату ячейки, текст без лишних пробелов. */
	public static function display(string $raw, string $format): string
	{
		if (!preg_match('/^-?\d+(\.\d+)?([eE][+-]?\d+)?$/', $raw))
		{
			return self::cleanText($raw);
		}
		$code = trim(explode(';', $format)[0]);
		if ($code === '' || strcasecmp($code, 'General') === 0 || $code === '@')
		{
			if (preg_match('/^-?\d+$/', $raw))
			{
				return $raw; // целые (в т.ч. длинные артикулы) — как есть
			}
			$v = (float)$raw;
			$s = rtrim(rtrim(sprintf('%.10F', round($v, 10 - (int)floor(log10(max(abs($v), 1e-10))) - 1)), '0'), '.');

			return str_replace('.', ',', $s);
		}
		$plain = preg_replace('/"[^"]*"|\\\\.|\[[^\]]*\]|_.|\*./u', '', $code) ?? $code;
		$v = (float)$raw;
		if (!preg_match('/[0#?]/', $plain) && preg_match('/[dmy]/i', $plain))
		{
			$ts = (int)round(($v - 25569) * 86400);

			return gmdate(preg_match('/[hs]/i', $plain) ? 'd.m.Y H:i' : 'd.m.Y', $ts);
		}
		if (strpos($plain, '%') !== false)
		{
			$v *= 100;
		}
		$decimals = preg_match('/\.([0#]+)/', $plain, $m) ? strlen($m[1]) : 0;
		$thousands = preg_match('/[#0],[#0]/', $plain) ? "\u{00A0}" : '';
		$out = number_format($v, $decimals, ',', $thousands);
		if (strpos($plain, '%') !== false)
		{
			$out .= '%';
		}
		// подписи из формата: "руб." и т.п.
		if (preg_match('/^"([^"]*)"/u', $code, $m))
		{
			$out = $m[1] . $out;
		}
		if (preg_match('/"([^"]*)"\s*$/u', $code, $m))
		{
			$out .= $m[1];
		}

		return $out;
	}

	/** Число из значения ячейки (как хранит Excel или «1 234,50»), иначе null. */
	public static function numeric(string $raw): ?float
	{
		$raw = trim($raw);
		if ($raw === '')
		{
			return null;
		}
		if (preg_match('/^-?\d+(\.\d+)?([eE][+-]?\d+)?$/', $raw))
		{
			return (float)$raw;
		}

		return PositionsParser::number($raw);
	}

	public static function letter(int $c): string
	{
		$s = '';
		for ($c++; $c > 0; $c = intdiv($c - 1, 26))
		{
			$s = chr(65 + ($c - 1) % 26) . $s;
		}

		return $s;
	}

	private static function normalize(string $value): string
	{
		$value = mb_strtolower(trim($value));
		$value = str_replace('ё', 'е', $value);

		return trim(preg_replace('/[\s\x{00A0}]+/u', ' ', $value) ?? $value) . ' ';
	}

	private static function cleanText(string $value): string
	{
		$value = str_replace("\r", '', $value);
		$lines = array_map(static fn ($l) => trim(preg_replace('/[\t\x{00A0} ]+/u', ' ', $l) ?? $l), explode("\n", $value));

		return trim(implode("\n", array_filter($lines, static fn ($l) => $l !== '')));
	}
}
