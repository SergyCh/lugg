<?php

namespace Luggar\DocGen\Document;

use Luggar\DocGen\Positions\TableRender;

/**
 * Замена таблицы позиций в готовом .docx на таблицу «из файла» (столбцы как в Excel пользователя).
 * Оформление (шрифт, границы, выравнивание) берётся из таблицы шаблона: заголовок — из первой строки,
 * ячейки — из второй, «Итого» — из последней. Объединённые ячейки Excel переносятся (gridSpan/vMerge).
 */
final class DocxTable
{
	/**
	 * @param array $table результат TableParser::parse (или TableParser::fromJson)
	 * @param string $anchor текст ячейки в первой строке, по которой находится таблица позиций
	 */
	public static function replace(string $docxPath, array $table, string $anchor = '№'): void
	{
		$zip = new \ZipArchive();
		if ($zip->open($docxPath) !== true)
		{
			throw new \RuntimeException('Не открывается документ Word для вставки таблицы позиций');
		}
		try
		{
			$xml = $zip->getFromName('word/document.xml');
			if ($xml === false)
			{
				throw new \RuntimeException('В документе нет word/document.xml');
			}
			$new = self::replaceXml($xml, $table, $anchor);
			$zip->addFromString('word/document.xml', $new);
		}
		finally
		{
			$zip->close();
		}
	}

	public static function replaceXml(string $xml, array $table, string $anchor = '№'): string
	{
		[$start, $end] = self::findTable($xml, $anchor);
		if ($start === null)
		{
			throw new \RuntimeException('В шаблоне не найдена таблица позиций (первая строка с «' . $anchor . '»)');
		}
		$old = substr($xml, $start, $end - $start);

		return substr($xml, 0, $start) . self::build($old, $table) . substr($xml, $end);
	}

	/** @return array{0:?int,1:?int} */
	private static function findTable(string $xml, string $anchor): array
	{
		$offset = 0;
		while (($s = strpos($xml, '<w:tbl>', $offset)) !== false)
		{
			$e = self::tableEnd($xml, $s);
			$tbl = substr($xml, $s, $e - $s);
			$rows = self::rows($tbl);
			if ($rows)
			{
				foreach (self::cells($rows[0]) as $tc)
				{
					if (trim(self::text($tc)) === $anchor)
					{
						return [$s, $e];
					}
				}
			}
			$offset = $e;
		}

		return [null, null];
	}

	/** Конец таблицы с учётом вложенных таблиц. */
	private static function tableEnd(string $xml, int $start): int
	{
		$depth = 0;
		$pos = $start;
		while (preg_match('~<w:tbl>|</w:tbl>~', $xml, $m, PREG_OFFSET_CAPTURE, $pos))
		{
			$pos = $m[0][1] + strlen($m[0][0]);
			$depth += $m[0][0] === '<w:tbl>' ? 1 : -1;
			if ($depth === 0)
			{
				return $pos;
			}
		}

		return strlen($xml);
	}

	private static function build(string $old, array $table): string
	{
		$cols = array_values((array)$table['columns']);
		$n = count($cols);
		if ($n === 0)
		{
			throw new \RuntimeException('В таблице позиций нет столбцов');
		}
		$rows = self::rows($old);
		$hdr = self::sample($rows[0] ?? '', 0);
		$dataRow = $rows[1] ?? ($rows[0] ?? '');
		$txt = self::sample($dataRow, 1);
		$num = self::sample($dataRow, count(self::cells($dataRow)) - 1);
		$lastRow = count($rows) > 2 ? $rows[count($rows) - 1] : $dataRow;
		$tot = self::sample($lastRow, 0);

		// размер шрифта: 12 pt до 5 столбцов, 11 pt — 6–7, 10 pt — 8 и больше
		$size = $n <= 5 ? null : ($n <= 7 ? 22 : 20);
		foreach ([&$hdr, &$txt, &$num, &$tot] as &$s)
		{
			if ($size !== null)
			{
				$s['rPr'] = preg_replace('~<w:sz w:val="\d+"/>~', '<w:sz w:val="' . $size . '"/>', $s['rPr']) ?? $s['rPr'];
				$s['rPr'] = preg_replace('~<w:szCs w:val="\d+"/>~', '<w:szCs w:val="' . $size . '"/>', $s['rPr']) ?? $s['rPr'];
				$s['pPr'] = preg_replace('~<w:sz w:val="\d+"/>~', '<w:sz w:val="' . $size . '"/>', $s['pPr']) ?? $s['pPr'];
				$s['pPr'] = preg_replace('~<w:szCs w:val="\d+"/>~', '<w:szCs w:val="' . $size . '"/>', $s['pPr']) ?? $s['pPr'];
			}
		}
		unset($s);
		$txt['pPr'] = self::align($txt['pPr'], '');       // текст — по левому краю
		$num['pPr'] = self::align($num['pPr'], 'center'); // числа — по центру, как в шаблоне

		// свойства таблицы: фиксированная раскладка
		$tblPr = preg_match('~<w:tblPr>.*?</w:tblPr>~s', $old, $m) ? $m[0] : '<w:tblPr><w:tblW w:w="0" w:type="auto"/></w:tblPr>';
		$width = 0;
		if (preg_match('~<w:tblW w:w="(\d+)" w:type="dxa"/>~', $tblPr, $m))
		{
			$width = (int)$m[1];
		}
		if ($width <= 0 && preg_match_all('~<w:gridCol w:w="(\d+)"~', $old, $mm))
		{
			$width = array_sum(array_map('intval', $mm[1]));
		}
		if ($width <= 0)
		{
			$width = 9288;
		}
		$tblPr = preg_replace('~<w:tblLayout[^>]*/>~', '', $tblPr) ?? $tblPr;
		$tblPr = preg_replace('~<w:tblW [^>]*/>~', '<w:tblW w:w="' . $width . '" w:type="dxa"/>', $tblPr) ?? $tblPr;
		$tblPr = strpos($tblPr, '<w:tblCellMar') !== false
			? str_replace('<w:tblCellMar', '<w:tblLayout w:type="fixed"/><w:tblCellMar', $tblPr)
			: (strpos($tblPr, '<w:tblLook') !== false
				? str_replace('<w:tblLook', '<w:tblLayout w:type="fixed"/><w:tblLook', $tblPr)
				: str_replace('</w:tblPr>', '<w:tblLayout w:type="fixed"/></w:tblPr>', $tblPr));

		$widths = self::widths($table, $width, $size ?? self::baseSize($txt['rPr']));
		$grid = '<w:tblGrid>';
		foreach ($widths as $w)
		{
			$grid .= '<w:gridCol w:w="' . $w . '"/>';
		}
		$grid .= '</w:tblGrid>';

		$span = static function (int $from, int $cs) use ($widths): int {
			return array_sum(array_slice($widths, $from, $cs));
		};

		// заголовок (повторяется на каждой странице)
		$out = '<w:tbl>' . $tblPr . $grid . '<w:tr><w:trPr><w:tblHeader/></w:trPr>';
		foreach ($cols as $i => $col)
		{
			$out .= self::tc($hdr, (string)$col['title'], $widths[$i], 1, '');
		}
		$out .= '</w:tr>';

		// строки
		$vm = [];
		foreach ((array)$table['rows'] as $tr)
		{
			$cells = array_values((array)$tr['cells']);
			$out .= '<w:tr><w:trPr><w:cantSplit/></w:trPr>';
			$i = 0;
			while ($i < $n)
			{
				$cell = $cells[$i] ?? null;
				if ($cell !== null)
				{
					$cs = max(1, min((int)$cell['cs'], $n - $i));
					$rs = max(1, (int)$cell['rs']);
					$st = !empty($cols[$i]['num']) ? $num : $txt;
					$out .= self::tc($st, (string)$cell['t'], $span($i, $cs), $cs, $rs > 1 ? 'restart' : '');
					if ($rs > 1)
					{
						$vm[$i] = ['left' => $rs - 1, 'cs' => $cs];
					}
					$i += $cs;
				}
				elseif (isset($vm[$i]) && $vm[$i]['left'] > 0)
				{
					$cs = $vm[$i]['cs'];
					$st = !empty($cols[$i]['num']) ? $num : $txt;
					$out .= self::tc($st, '', $span($i, $cs), $cs, 'continue');
					if (--$vm[$i]['left'] <= 0)
					{
						unset($vm[$i]);
					}
					$i += $cs;
				}
				else
				{
					$out .= self::tc($txt, '', $widths[$i], 1, ''); // на всякий случай: таблица не должна «поехать»
					$i++;
				}
			}
			$out .= '</w:tr>';
		}

		// итог
		$total = $table['total'] ?? null;
		if ($total !== null)
		{
			$col = min(max(0, (int)$total['col']), $n - 1);
			$value = TableRender::totalText($total, (string)($table['currency'] ?? 'RUB'));
			$out .= '<w:tr><w:trPr><w:cantSplit/></w:trPr>';
			if ($col > 0)
			{
				$out .= self::tc($tot, (string)$total['label'], $span(0, $col), $col, '');
				$out .= self::tc($tot, $value, $widths[$col], 1, '');
			}
			else
			{
				$out .= self::tc($tot, $total['label'] . ': ' . $value, $widths[0], 1, '');
			}
			if ($n - $col - 1 > 0)
			{
				$out .= self::tc($tot, '', $span($col + 1, $n - $col - 1), $n - $col - 1, '');
			}
			$out .= '</w:tr>';
		}

		return $out . '</w:tbl>';
	}

	/**
	 * Ширины столбцов: каждому — не меньше самого длинного слова заголовка (и самого длинного числа для числовых),
	 * остаток ширины — текстовым столбцам по длине их содержимого. @return int[]
	 */
	private static function widths(array $table, int $total, int $halfPoints = 24): array
	{
		$cols = array_values((array)$table['columns']);
		$charW = (int)round($halfPoints * 5.6);  // ширина буквы с запасом, twips (12 pt -> 134)
		$pad = 260;                           // поля ячейки слева и справа
		$min = [];
		$extra = [];
		foreach ($cols as $i => $col)
		{
			$longest = 0;
			$longestWord = 0;
			$sumLen = 0;
			$cnt = 0;
			foreach ((array)$table['rows'] as $tr)
			{
				$cell = $tr['cells'][$i] ?? null;
				if ($cell === null || (int)$cell['cs'] > 1)
				{
					continue;
				}
				$t = (string)$cell['t'];
				$len = mb_strlen($t);
				$longest = max($longest, $len);
				foreach (preg_split('/\s+/u', $t) ?: [] as $w)
				{
					$longestWord = max($longestWord, mb_strlen($w));
				}
				$sumLen += $len;
				$cnt++;
			}
			$titleWord = 0;
			foreach (preg_split('/\s+/u', (string)$col['title']) ?: [] as $w)
			{
				$titleWord = max($titleWord, mb_strlen($w));
			}
			$num = !empty($col['num']);
			$chars = max($titleWord, $num ? $longest : min($longestWord, 18), 2);
			$min[$i] = $chars * $charW + $pad;
			$extra[$i] = $num ? 0.0 : max(1.0, min(($sumLen / max(1, $cnt) + $longest) / 2, 60) * $charW + $pad - $min[$i]);
		}
		$sumMin = array_sum($min);
		if ($sumMin >= $total)
		{
			$out = array_map(static fn ($w) => (int)floor($w * $total / $sumMin), $min);
		}
		else
		{
			$rest = $total - $sumMin;
			$sumExtra = array_sum($extra);
			$out = [];
			foreach ($min as $i => $w)
			{
				$out[$i] = (int)floor($w + ($sumExtra > 0 ? $rest * $extra[$i] / $sumExtra : $rest / count($min)));
			}
		}
		$diff = $total - array_sum($out);
		$widest = array_keys($out, max($out))[0];
		$out[$widest] += $diff;

		return array_values($out);
	}

	private static function baseSize(string $rPr): int
	{
		return preg_match('~<w:sz w:val="(\d+)"/>~', $rPr, $m) ? (int)$m[1] : 24;
	}

	/** @param array{tcPr:string,pPr:string,rPr:string} $st */
	private static function tc(array $st, string $text, int $width, int $cs, string $vMerge): string
	{
		$tcPr = '<w:tcW w:w="' . $width . '" w:type="dxa"/>'
			. ($cs > 1 ? '<w:gridSpan w:val="' . $cs . '"/>' : '')
			. ($vMerge === 'restart' ? '<w:vMerge w:val="restart"/>' : ($vMerge === 'continue' ? '<w:vMerge/>' : ''))
			. $st['tcPr'];
		$runs = '';
		if ($vMerge !== 'continue' && $text !== '')
		{
			$lines = explode("\n", $text);
			foreach ($lines as $k => $line)
			{
				$runs .= '<w:r>' . $st['rPr'] . ($k > 0 ? '<w:br/>' : '')
					. '<w:t xml:space="preserve">' . htmlspecialchars($line, ENT_XML1 | ENT_QUOTES, 'UTF-8') . '</w:t></w:r>';
			}
		}

		return '<w:tc><w:tcPr>' . $tcPr . '</w:tcPr><w:p>' . $st['pPr'] . $runs . '</w:p></w:tc>';
	}

	/**
	 * Оформление ячейки-образца: границы/заливка/выравнивание по вертикали, свойства абзаца и текста.
	 * @return array{tcPr:string,pPr:string,rPr:string}
	 */
	private static function sample(string $row, int $index): array
	{
		$cells = self::cells($row);
		$tc = $cells[max(0, min($index, count($cells) - 1))] ?? '';
		$tcPr = '';
		if (preg_match('~<w:tcPr>(.*?)</w:tcPr>~s', $tc, $m))
		{
			foreach (['tcBorders', 'shd', 'noWrap', 'tcMar', 'textDirection', 'tcFitText', 'vAlign'] as $tag)
			{
				if (preg_match('~<w:' . $tag . '\b[^>]*/>|<w:' . $tag . '\b[^>]*>.*?</w:' . $tag . '>~s', $m[1], $mm))
				{
					$tcPr .= $mm[0];
				}
			}
		}
		$pPr = preg_match('~<w:pPr>.*?</w:pPr>~s', $tc, $m) ? $m[0] : '';
		$rPr = preg_match('~<w:r\b[^>]*>\s*(<w:rPr>.*?</w:rPr>)~s', $tc, $m) ? $m[1] : '';
		$rPr = preg_replace('~<w:lang [^>]*/>~', '', $rPr) ?? $rPr;

		return ['tcPr' => $tcPr, 'pPr' => $pPr, 'rPr' => $rPr];
	}

	private static function align(string $pPr, string $jc): string
	{
		if ($pPr === '')
		{
			return $jc === '' ? '' : '<w:pPr><w:jc w:val="' . $jc . '"/></w:pPr>';
		}
		$pPr = preg_replace('~<w:jc w:val="[^"]*"/>~', '', $pPr) ?? $pPr;
		if ($jc === '')
		{
			return $pPr;
		}
		// jc стоит перед rPr абзаца (порядок элементов pPr важен для Word)
		return strpos($pPr, '<w:rPr>') !== false
			? preg_replace('~<w:rPr>~', '<w:jc w:val="' . $jc . '"/><w:rPr>', $pPr, 1)
			: str_replace('</w:pPr>', '<w:jc w:val="' . $jc . '"/></w:pPr>', $pPr);
	}

	/** @return string[] строки верхнего уровня таблицы */
	private static function rows(string $tbl): array
	{
		$inner = preg_replace('~^<w:tbl>|</w:tbl>$~', '', $tbl) ?? $tbl;
		$out = [];
		$depth = 0;
		$start = null;
		$pos = 0;
		while (preg_match('~<w:tbl>|</w:tbl>|<w:tr[ >]|</w:tr>~', $inner, $m, PREG_OFFSET_CAPTURE, $pos))
		{
			$tag = $m[0][0];
			$at = $m[0][1];
			$pos = $at + strlen($tag);
			if ($tag === '<w:tbl>')
			{
				$depth++;
			}
			elseif ($tag === '</w:tbl>')
			{
				$depth--;
			}
			elseif ($depth === 0 && $tag !== '</w:tr>')
			{
				$start = $at;
			}
			elseif ($depth === 0 && $tag === '</w:tr>' && $start !== null)
			{
				$out[] = substr($inner, $start, $pos - $start);
				$start = null;
			}
		}

		return $out;
	}

	/** @return string[] */
	private static function cells(string $tr): array
	{
		preg_match_all('~<w:tc>.*?</w:tc>~s', $tr, $m);

		return $m[0];
	}

	private static function text(string $xml): string
	{
		preg_match_all('~<w:t(?:\s[^>]*)?>([^<]*)</w:t>~', $xml, $m);

		return html_entity_decode(implode('', $m[1]), ENT_QUOTES | ENT_XML1, 'UTF-8');
	}
}
