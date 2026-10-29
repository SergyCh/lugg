<?php

namespace Luggar\DocGen\ApprovalSheet;

/**
 * Заполнение Word-шаблона без сторонних библиотек и без генератора документов Битрикса.
 * Работает только с ZipArchive и строками, к Битрикс API не обращается.
 *
 * Метки шаблона:
 *  - {{header_label}} и {{header_value}} стоят в одном абзаце; абзац размножается на каждую строку шапки;
 *  - {{n}} стоит в строке таблицы; строка размножается на каждого согласующего
 *    ({{n}}, {{position}}, {{fio}}, {{status}}, {{date}});
 *  - остальные {{метки}} (title, initiator, initiator_position и т.д.) заменяются значениями из $scalars,
 *    неизвестные метки заменяются пустой строкой.
 * Перенос строки в значении превращается в разрыв строки Word.
 */
final class DocxFiller
{
	/**
	 * @param array<string,string> $scalars
	 * @param array<int,array{label:string,value:string}> $headerLines
	 * @param array<int,array<string,string>> $rows ключи: n, position, fio, status, date
	 */
	public static function fill(string $templatePath, string $outPath, array $scalars, array $headerLines, array $rows): void
	{
		if (!class_exists(\ZipArchive::class))
		{
			throw new \RuntimeException('Не доступно расширение PHP zip (ZipArchive)');
		}
		if (!is_file($templatePath))
		{
			throw new \RuntimeException('Шаблон листа согласования не найден: ' . $templatePath);
		}
		if (!@copy($templatePath, $outPath))
		{
			throw new \RuntimeException('Не удалось создать временный файл: ' . $outPath);
		}

		$zip = new \ZipArchive();
		if ($zip->open($outPath) !== true)
		{
			throw new \RuntimeException('Шаблон не открывается как .docx: ' . $templatePath);
		}

		try
		{
			$xml = $zip->getFromName('word/document.xml');
			if ($xml === false)
			{
				throw new \RuntimeException('В шаблоне нет word/document.xml');
			}

			$xml = self::expandHeaderLines($xml, $headerLines);
			$xml = self::expandRows($xml, $rows);
			$xml = self::replaceScalars($xml, $scalars);

			if (!$zip->addFromString('word/document.xml', $xml))
			{
				throw new \RuntimeException('Не удалось записать документ');
			}
		}
		finally
		{
			$zip->close();
		}
	}

	/** Значение -> текст внутри <w:t>. Перенос строки -> <w:br/>. */
	public static function text(string $value): string
	{
		$value = preg_replace('/[^\x{9}\x{A}\x{D}\x{20}-\x{D7FF}\x{E000}-\x{FFFD}\x{10000}-\x{10FFFF}]/u', '', $value) ?? '';
		$value = str_replace(["\r\n", "\r"], "\n", $value);
		$value = htmlspecialchars($value, ENT_XML1 | ENT_QUOTES, 'UTF-8');

		return str_replace("\n", '</w:t><w:br/><w:t xml:space="preserve">', $value);
	}

	private static function expandHeaderLines(string $xml, array $lines): string
	{
		$pos = strpos($xml, '{{header_label}}');
		if ($pos === false)
		{
			return $xml;
		}
		[$start, $end] = self::paragraphBounds($xml, $pos);
		$template = substr($xml, $start, $end - $start);

		$out = '';
		foreach ($lines as $line)
		{
			$out .= strtr($template, [
				'{{header_label}}' => self::text($line['label']),
				'{{header_value}}' => self::text($line['value']),
			]);
		}

		return substr($xml, 0, $start) . $out . substr($xml, $end);
	}

	private static function expandRows(string $xml, array $rows): string
	{
		$pos = strpos($xml, '{{n}}');
		if ($pos === false)
		{
			return $xml;
		}
		$start = null;
		if (preg_match_all('/<w:tr(?=[\s>])/', substr($xml, 0, $pos), $m, PREG_OFFSET_CAPTURE) && $m[0])
		{
			$start = end($m[0])[1];
		}
		$endTag = '</w:tr>';
		$end = strpos($xml, $endTag, $pos);
		if ($start === null || $end === false)
		{
			throw new \RuntimeException('В шаблоне метка {{n}} должна стоять внутри строки таблицы');
		}
		$end += strlen($endTag);
		$template = substr($xml, $start, $end - $start);

		$out = '';
		foreach ($rows as $row)
		{
			$out .= strtr($template, [
				'{{n}}' => self::text((string)($row['n'] ?? '')),
				'{{position}}' => self::text((string)($row['position'] ?? '')),
				'{{fio}}' => self::text((string)($row['fio'] ?? '')),
				'{{status}}' => self::text((string)($row['status'] ?? '')),
				'{{date}}' => self::text((string)($row['date'] ?? '')),
			]);
		}

		return substr($xml, 0, $start) . $out . substr($xml, $end);
	}

	private static function replaceScalars(string $xml, array $scalars): string
	{
		return preg_replace_callback(
			'/\{\{([a-z_]+)\}\}/',
			static fn(array $m): string => self::text((string)($scalars[$m[1]] ?? '')),
			$xml
		) ?? $xml;
	}

	/** Границы абзаца <w:p>…</w:p>, внутри которого находится позиция $pos. @return array{int,int} */
	private static function paragraphBounds(string $xml, int $pos): array
	{
		$start = null;
		if (preg_match_all('/<w:p(?=[\s>])/', substr($xml, 0, $pos), $m, PREG_OFFSET_CAPTURE) && $m[0])
		{
			$start = end($m[0])[1];
		}
		$end = strpos($xml, '</w:p>', $pos);
		if ($start === null || $end === false)
		{
			throw new \RuntimeException('Метка шаблона стоит вне абзаца');
		}

		return [$start, $end + strlen('</w:p>')];
	}
}
