<?php

namespace Luggar\DocGen\Positions;

/** Представления списка номенклатуры: HTML для карточки, BB-код для задания, простой текст. */
final class NomenclatureTable
{
	/** @param array<int,array{n:int,name:string,unit:string,qty:float}> $items */
	public static function html(array $items): string
	{
		$th = 'style="border:1px solid #bbb;padding:4px 8px;background:#f5f5f5;text-align:left"';
		$td = 'style="border:1px solid #bbb;padding:4px 8px;vertical-align:top"';
		$out = '<table style="border-collapse:collapse;font-size:13px"><tr>'
			. "<th $th>№</th><th $th>Наименование</th><th $th>Ед.</th><th $th>Кол-во</th></tr>";
		foreach ($items as $it)
		{
			$out .= '<tr>'
				. "<td $td>" . (int)$it['n'] . '</td>'
				. "<td $td>" . htmlspecialchars((string)$it['name'], ENT_QUOTES, 'UTF-8') . '</td>'
				. "<td $td>" . htmlspecialchars((string)$it['unit'], ENT_QUOTES, 'UTF-8') . '</td>'
				. "<td $td>" . Money::qty((float)$it['qty']) . '</td>'
				. '</tr>';
		}

		return $out . '</table>';
	}

	/** BB-код таблицы для описания задания. */
	public static function bb(array $items): string
	{
		$clean = static fn(string $s): string => str_replace(['[', ']'], ['(', ')'], $s);
		$out = "[TABLE]\n[TR][TD][B]№[/B][/TD][TD][B]Наименование[/B][/TD][TD][B]Ед.[/B][/TD][TD][B]Кол-во[/B][/TD][/TR]\n";
		foreach ($items as $it)
		{
			$out .= '[TR][TD]' . (int)$it['n'] . '[/TD][TD]' . $clean((string)$it['name']) . '[/TD][TD]'
				. $clean((string)$it['unit']) . '[/TD][TD]' . Money::qty((float)$it['qty']) . "[/TD][/TR]\n";
		}

		return $out . '[/TABLE]';
	}

	/** Одна позиция на строку: «1. Наименование — 10 кг». */
	public static function text(array $items): string
	{
		$lines = [];
		foreach ($items as $it)
		{
			$lines[] = (int)$it['n'] . '. ' . $it['name'] . ' — ' . Money::qty((float)$it['qty'])
				. ($it['unit'] !== '' ? ' ' . $it['unit'] : '');
		}

		return implode("\n", $lines);
	}
}
