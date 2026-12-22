<?php

namespace Luggar\DocGen\Positions;

/** Представления таблицы «из файла» (TableParser) для карточки (HTML) и описания задания (BB-код). */
final class TableRender
{
	public static function totalText(?array $total, string $currency): string
	{
		return $total === null ? '' : Money::amount((float)$total['value'], $currency, Money::STYLE_SPACED);
	}

	public static function html(array $table): string
	{
		$currency = (string)($table['currency'] ?? 'RUB');
		$cols = (array)$table['columns'];
		$n = count($cols);
		$st = 'border:1px solid #bbb;padding:4px 8px;vertical-align:top;';
		$out = '<table style="border-collapse:collapse;font-size:13px"><tr>';
		foreach ($cols as $col)
		{
			$out .= '<th style="' . $st . 'background:#f5f5f5;text-align:left">' . self::h((string)$col['title']) . '</th>';
		}
		$out .= '</tr>';
		foreach ((array)$table['rows'] as $tr)
		{
			$out .= '<tr>';
			foreach ($tr['cells'] as $i => $cell)
			{
				if ($cell === null)
				{
					continue;
				}
				$span = ((int)$cell['rs'] > 1 ? ' rowspan="' . (int)$cell['rs'] . '"' : '') . ((int)$cell['cs'] > 1 ? ' colspan="' . (int)$cell['cs'] . '"' : '');
				$align = !empty($cols[$i]['num']) ? 'text-align:right;white-space:nowrap;' : '';
				$out .= '<td style="' . $st . $align . '"' . $span . '>' . nl2br(self::h((string)$cell['t'])) . '</td>';
			}
			$out .= '</tr>';
		}
		$total = $table['total'] ?? null;
		if ($total !== null && $n > 0)
		{
			$col = min(max(0, (int)$total['col']), $n - 1);
			$out .= '<tr>';
			if ($col > 0)
			{
				$out .= '<td style="' . $st . '" colspan="' . $col . '"><b>' . self::h((string)$total['label']) . '</b></td>';
			}
			$out .= '<td style="' . $st . 'text-align:right;white-space:nowrap"><b>' . ($col === 0 ? self::h((string)$total['label']) . ': ' : '')
				. self::h(self::totalText($total, $currency)) . '</b></td>';
			if ($n - $col - 1 > 0)
			{
				$out .= '<td style="' . $st . '" colspan="' . ($n - $col - 1) . '"></td>';
			}
			$out .= '</tr>';
		}

		return $out . '</table>';
	}

	/** BB-код: объединения в [TABLE] не поддерживаются — значение в первой строке, ниже пусто. */
	public static function bb(array $table): string
	{
		$currency = (string)($table['currency'] ?? 'RUB');
		$clean = static fn (string $s): string => str_replace(['[', ']', "\n"], ['(', ')', ' '], $s);
		$cols = (array)$table['columns'];
		$out = "[TABLE]\n[TR]";
		foreach ($cols as $col)
		{
			$out .= '[TD][B]' . $clean((string)$col['title']) . '[/B][/TD]';
		}
		$out .= "[/TR]\n";
		foreach ((array)$table['rows'] as $tr)
		{
			$out .= '[TR]';
			$skip = 0;
			foreach ($tr['cells'] as $cell)
			{
				if ($skip > 0)
				{
					$skip--;
					continue;
				}
				$text = $cell === null ? '' : $clean((string)$cell['t']);
				$out .= '[TD]' . $text . '[/TD]';
				if ($cell !== null && (int)$cell['cs'] > 1)
				{
					$out .= str_repeat('[TD][/TD]', (int)$cell['cs'] - 1);
					$skip = (int)$cell['cs'] - 1;
				}
			}
			$out .= "[/TR]\n";
		}
		$total = $table['total'] ?? null;
		if ($total !== null)
		{
			$out .= '[TR]';
			foreach ($cols as $i => $col)
			{
				if ($i === (int)$total['col'])
				{
					$out .= '[TD][B]' . self::totalText($total, $currency) . '[/B][/TD]';
				}
				elseif ($i === 0)
				{
					$out .= '[TD][B]' . $clean((string)$total['label']) . '[/B][/TD]';
				}
				else
				{
					$out .= '[TD][/TD]';
				}
			}
			$out .= "[/TR]\n";
		}

		return $out . '[/TABLE]';
	}

	/** Простой текст: заголовок и строки, значения через « | » (для журнала и текстовых полей). */
	public static function text(array $table): string
	{
		$lines = [implode(' | ', array_map(static fn ($c) => (string)$c['title'], (array)$table['columns']))];
		foreach ((array)$table['rows'] as $tr)
		{
			$lines[] = implode(' | ', array_map(
				static fn ($cell) => $cell === null ? '' : str_replace(["\r", "\n"], ' ', (string)$cell['t']),
				(array)$tr['cells']
			));
		}

		return implode("\n", $lines);
	}

	/** Текст предупреждений для задания инициатору (пусто, если замечаний нет). */
	public static function warningsText(array $warnings): string
	{
		if (!$warnings)
		{
			return '';
		}

		return "Замечания к таблице позиций (документ сформирован, проверьте):\n• " . implode("\n• ", $warnings);
	}

	private static function h(string $s): string
	{
		return htmlspecialchars($s, ENT_QUOTES, 'UTF-8');
	}
}
