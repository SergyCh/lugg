<?php

namespace Luggar\DocGen\Positions;

/**
 * Представления списка позиций: HTML для карточки, BB-код для задания, строки для Word.
 * Позиции без суммы выделяются нейтральным светлым фоном, в сумме для них прочерк.
 */
final class PositionsTable
{
	public const DASH = '—';
	public const SHADE_HEX = 'EDEDED';

	/**
	 * Строки для таблицы Word (метки {{№}}, {{Позиция}}, {{Кол-во}}, {{Сумма}}).
	 *
	 * @param array<int,array{n:int,name:string,qty:float,sum:?float}> $items
	 * @return array<int,array{cells:array<string,string>,shade:bool}>
	 */
	public static function wordRows(array $items, string $style = Money::STYLE_PLAIN, string $currency = 'RUB'): array
	{
		$rows = [];
		foreach ($items as $it)
		{
			$hasSum = $it['sum'] !== null;
			$rows[] = [
				'cells' => [
					'№' => (string)$it['n'],
					'Позиция' => (string)$it['name'],
					'Кол-во' => Money::qty((float)$it['qty']),
					'Сумма' => $hasSum ? Money::amount((float)$it['sum'], $currency, $style) : self::DASH,
				],
				'shade' => !$hasSum,
			];
		}

		return $rows;
	}

	/** «Итого» для Word: сумма по позициям, у которых она указана. */
	public static function totalText(float $total, string $style = Money::STYLE_PLAIN, string $currency = 'RUB'): string
	{
		return Money::amount($total, $currency, $style);
	}

	/** Пометка под таблицей: «Цена не указана у N позиций». Пусто, если все цены указаны. */
	public static function missingNote(int $missing): string
	{
		if ($missing <= 0)
		{
			return '';
		}
		$mod10 = $missing % 10;
		$mod100 = $missing % 100;
		$word = ($mod10 === 1 && $mod100 !== 11) ? 'позиции' : 'позиций';

		return 'Цена не указана у ' . $missing . ' ' . $word;
	}

	/** HTML для read-only поля карточки. */
	public static function html(array $items, float $total, int $missing, string $style = Money::STYLE_SPACED, string $currency = 'RUB'): string
	{
		$th = 'style="border:1px solid #bbb;padding:4px 8px;background:#f5f5f5;text-align:left"';
		$td = 'style="border:1px solid #bbb;padding:4px 8px;vertical-align:top"';
		$out = '<table style="border-collapse:collapse;font-size:13px"><tr>'
			. "<th $th>№</th><th $th>Позиция</th><th $th>Кол-во</th><th $th>Сумма</th></tr>";
		foreach ($items as $it)
		{
			$hasSum = $it['sum'] !== null;
			$bg = $hasSum ? '' : ' background:#ededed;';
			$tdr = 'style="border:1px solid #bbb;padding:4px 8px;vertical-align:top;' . $bg . '"';
			$out .= '<tr>'
				. "<td $tdr>" . (int)$it['n'] . '</td>'
				. "<td $tdr>" . htmlspecialchars((string)$it['name'], ENT_QUOTES, 'UTF-8') . '</td>'
				. "<td $tdr>" . Money::qty((float)$it['qty']) . '</td>'
				. "<td $tdr>" . ($hasSum ? Money::amount((float)$it['sum'], $currency, $style) : self::DASH) . '</td>'
				. '</tr>';
		}
		$out .= "<tr><td $td colspan=\"3\"><b>Итого</b></td><td $td><b>" . Money::amount($total, $currency, $style) . '</b></td></tr>';
		$note = self::missingNote($missing);
		if ($note !== '')
		{
			$out .= "<tr><td $td colspan=\"4\"><i>" . htmlspecialchars($note, ENT_QUOTES, 'UTF-8') . '</i></td></tr>';
		}

		return $out . '</table>';
	}

	/**
	 * BB-код таблицы для описания задания. ПРОВЕРИТЬ на портале: поддержку [TABLE] в описании задания БП и отображение 70+ строк.
	 */
	public static function bb(array $items, float $total, int $missing, string $style = Money::STYLE_SPACED, string $currency = 'RUB'): string
	{
		$clean = static fn(string $s): string => str_replace(['[', ']'], ['(', ')'], $s);
		$out = "[TABLE]\n[TR][TD][B]№[/B][/TD][TD][B]Позиция[/B][/TD][TD][B]Кол-во[/B][/TD][TD][B]Сумма[/B][/TD][/TR]\n";
		foreach ($items as $it)
		{
			$hasSum = $it['sum'] !== null;
			$out .= '[TR][TD]' . (int)$it['n'] . '[/TD][TD]' . $clean((string)$it['name']) . '[/TD][TD]'
				. Money::qty((float)$it['qty']) . '[/TD][TD]'
				. ($hasSum ? Money::amount((float)$it['sum'], $currency, $style) : '[COLOR=#999999]' . self::DASH . '[/COLOR]') . "[/TD][/TR]\n";
		}
		$out .= '[TR][TD][/TD][TD][B]Итого[/B][/TD][TD][/TD][TD][B]' . Money::amount($total, $currency, $style) . "[/B][/TD][/TR]\n[/TABLE]";
		$note = self::missingNote($missing);

		return $out . ($note !== '' ? "\n" . $note : '');
	}
}
