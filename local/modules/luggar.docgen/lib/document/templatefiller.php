<?php

namespace Luggar\DocGen\Document;

/**
 * Заполнение Word-шаблона с именованными метками {{Имя}} без сторонних библиотек (ZipArchive + DOM).
 * К Битрикс API не обращается, поэтому проверяется без портала (tests/run_fill.php).
 *
 * Что умеет:
 *  - метки, разбитые Word на несколько фрагментов текста (runs), заменяются целиком, форматирование первого фрагмента сохраняется;
 *  - перенос строки в значении: внутри абзаца превращается в разрыв строки; если абзац состоит только из метки
 *    (например {{Текст}}), каждая строка значения становится отдельным абзацем с тем же оформлением;
 *  - таблицы: строка-образец (в ней стоит метка-якорь) размножается по списку строк; у строки можно включить заливку,
 *    объединение ячеек по вертикали (vMerge) в размноженных строках снимается;
 *  - метки заменяются и в колонтитулах;
 *  - неизвестные метки заменяются пустой строкой, их список возвращается.
 *
 * Формат таблицы: ['anchor' => 'Должность', 'rows' => [['cells' => ['Должность' => '…', 'ФИО' => '…'], 'shade' => false], …]].
 */
final class TemplateFiller
{
	private const NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
	public const SHADE_FILL = 'EDEDED';

	/** @var string[] */
	private array $unknown = [];
	private int $replaced = 0;

	/**
	 * @param array<string,string> $labels имя метки => значение
	 * @param array<int,array{anchor:string,rows:array<int,array{cells:array<string,string>,shade?:bool}>}> $tables
	 * @return array{replaced:int,unknown:string[]}
	 */
	public static function fill(string $templatePath, string $outPath, array $labels, array $tables = []): array
	{
		$self = new self();

		return $self->run($templatePath, $outPath, $labels, $tables);
	}

	/** Список меток шаблона (для проверки при настройке). @return string[] */
	public static function listLabels(string $templatePath): array
	{
		$zip = self::openZip($templatePath);
		$found = [];
		try
		{
			foreach (self::partNames($zip) as $name)
			{
				$dom = self::loadDom((string)$zip->getFromName($name));
				$xp = self::xpath($dom);
				foreach ($xp->query('//w:p') as $p)
				{
					if (preg_match_all('/\{\{([^{}]+)\}\}/u', self::paragraphText($xp, $p), $m))
					{
						foreach ($m[1] as $label)
						{
							$found[trim($label)] = true;
						}
					}
				}
			}
		}
		finally
		{
			$zip->close();
		}

		return array_keys($found);
	}

	private function run(string $templatePath, string $outPath, array $labels, array $tables): array
	{
		$zip = self::openZip($templatePath);
		$tmp = null;
		try
		{
			$parts = [];
			foreach (self::partNames($zip) as $name)
			{
				$parts[$name] = (string)$zip->getFromName($name);
			}
			if (!isset($parts['word/document.xml']))
			{
				throw new \RuntimeException('В шаблоне нет word/document.xml');
			}
		}
		finally
		{
			$zip->close();
		}

		$result = [];
		foreach ($parts as $name => $xml)
		{
			$dom = self::loadDom($xml);
			$xp = self::xpath($dom);
			if ($name === 'word/document.xml')
			{
				foreach ($tables as $table)
				{
					$this->expandTable($dom, $xp, $table);
				}
			}
			$this->replaceAll($dom, $xp, $labels);
			$result[$name] = $dom->saveXML();
		}

		if (!@copy($templatePath, $outPath))
		{
			throw new \RuntimeException('Не удалось создать файл: ' . $outPath);
		}
		$out = new \ZipArchive();
		if ($out->open($outPath) !== true)
		{
			throw new \RuntimeException('Не удалось открыть созданный файл как .docx');
		}
		try
		{
			foreach ($result as $name => $xml)
			{
				if (!$out->addFromString($name, $xml))
				{
					throw new \RuntimeException('Не удалось записать ' . $name);
				}
			}
		}
		finally
		{
			$out->close();
		}

		return ['replaced' => $this->replaced, 'unknown' => array_values(array_unique($this->unknown))];
	}

	// ------------------------------------------------------------------ таблицы

	private function expandTable(\DOMDocument $dom, \DOMXPath $xp, array $table): void
	{
		$anchor = '{{' . trim((string)$table['anchor']) . '}}';
		$proto = null;
		foreach ($xp->query('//w:tr') as $tr)
		{
			foreach ($xp->query('.//w:p', $tr) as $p)
			{
				if (strpos($this->normalizeBraces(self::paragraphText($xp, $p)), $anchor) !== false)
				{
					$proto = $tr;
					break 2;
				}
			}
		}
		if ($proto === null)
		{
			throw new \RuntimeException('В шаблоне не найдена строка таблицы с меткой ' . $anchor);
		}

		if (!empty($table['remove']))
		{
			$this->removeTableWithHeading($xp, $proto, (string)($table['heading'] ?? ''));

			return;
		}

		foreach ($table['rows'] as $row)
		{
			$clone = $proto->cloneNode(true);
			foreach ($xp->query('.//w:vMerge', $clone) as $vm)
			{
				$vm->parentNode->removeChild($vm);
			}
			$cells = $row['cells'] ?? [];
			foreach ($xp->query('.//w:p', $clone) as $p)
			{
				$this->replaceInParagraph($xp, $p, $cells, false);
			}
			if (!empty($row['shade']))
			{
				foreach ($xp->query('./w:tc', $clone) as $tc)
				{
					$this->shadeCell($dom, $xp, $tc);
				}
			}
			$proto->parentNode->insertBefore($clone, $proto);
		}
		$proto->parentNode->removeChild($proto);
	}

	/** Убрать всю таблицу и заголовок над ней (абзацы выше таблицы, пока не встретится $heading). */
	private function removeTableWithHeading(\DOMXPath $xp, \DOMElement $tr, string $heading): void
	{
		$tbl = $tr;
		while ($tbl !== null && $tbl->nodeName !== 'w:tbl')
		{
			$tbl = $tbl->parentNode;
		}
		if ($tbl === null)
		{
			return;
		}
		if ($heading !== '')
		{
			$prev = $tbl->previousSibling;
			$steps = 0;
			$found = false;
			$candidates = [];
			while ($prev !== null && $steps < 6)
			{
				if ($prev->nodeType === XML_ELEMENT_NODE)
				{
					$candidates[] = $prev;
					if ($prev->nodeName === 'w:p' && mb_stripos(self::paragraphText($xp, $prev), $heading) !== false)
					{
						$found = true;
						break;
					}
					$steps++;
				}
				$prev = $prev->previousSibling;
			}
			if ($found)
			{
				foreach ($candidates as $node)
				{
					$node->parentNode->removeChild($node);
				}
			}
		}
		$tbl->parentNode->removeChild($tbl);
	}

	private function shadeCell(\DOMDocument $dom, \DOMXPath $xp, \DOMElement $tc): void
	{
		$tcPr = $xp->query('./w:tcPr', $tc)->item(0);
		if (!$tcPr)
		{
			$tcPr = $dom->createElementNS(self::NS, 'w:tcPr');
			$tc->insertBefore($tcPr, $tc->firstChild);
		}
		foreach ($xp->query('./w:shd', $tcPr) as $old)
		{
			$tcPr->removeChild($old);
		}
		$shd = $dom->createElementNS(self::NS, 'w:shd');
		$shd->setAttributeNS(self::NS, 'w:val', 'clear');
		$shd->setAttributeNS(self::NS, 'w:color', 'auto');
		$shd->setAttributeNS(self::NS, 'w:fill', self::SHADE_FILL);

		// порядок элементов tcPr по схеме: shd идёт перед noWrap, tcMar, textDirection, tcFitText, vAlign, hideMark
		$before = null;
		foreach ($tcPr->childNodes as $child)
		{
			if ($child instanceof \DOMElement && in_array($child->localName, ['noWrap', 'tcMar', 'textDirection', 'tcFitText', 'vAlign', 'hideMark'], true))
			{
				$before = $child;
				break;
			}
		}
		$before ? $tcPr->insertBefore($shd, $before) : $tcPr->appendChild($shd);
	}

	// ------------------------------------------------------------------ метки

	private function replaceAll(\DOMDocument $dom, \DOMXPath $xp, array $labels): void
	{
		// сначала абзацы-блоки с многострочным значением, затем обычная замена
		foreach (iterator_to_array($xp->query('//w:p')) as $p)
		{
			$text = self::paragraphText($xp, $p);
			if (strpos($text, '{{') === false)
			{
				continue;
			}
			if (preg_match('/^\s*\{\{([^{}]+)\}\}\s*$/u', $text, $m) !== 1)
			{
				continue;
			}
			$name = trim($m[1]);
			$value = $labels[$name] ?? null;
			if ($value === null || strpos(self::normalizeNewlines($value), "\n") === false)
			{
				continue;
			}
			$lines = explode("\n", self::normalizeNewlines($value));
			foreach ($lines as $line)
			{
				$clone = $p->cloneNode(true);
				$this->replaceInParagraph($xp, $clone, [$name => $line], true);
				$p->parentNode->insertBefore($clone, $p);
			}
			$p->parentNode->removeChild($p);
		}

		foreach ($xp->query('//w:p') as $p)
		{
			$this->replaceInParagraph($xp, $p, $labels, true);
		}
	}

	/**
	 * Замена меток в одном абзаце. Метка может быть разбита на несколько w:t.
	 *
	 * @param array<string,string> $map значения
	 * @param bool $blankUnknown true: метка без значения заменяется пустой строкой (и попадает в unknown)
	 */
	private function replaceInParagraph(\DOMXPath $xp, \DOMElement $p, array $map, bool $blankUnknown): void
	{
		$nodes = $this->textNodes($xp, $p);
		if (!$nodes)
		{
			return;
		}
		$full = '';
		$starts = [];
		foreach ($nodes as $i => $node)
		{
			$starts[$i] = strlen($full);
			$full .= $node->nodeValue;
		}
		if (strpos($full, '{{') === false || !preg_match_all('/\{\{([^{}]+)\}\}/u', $full, $m, PREG_OFFSET_CAPTURE | PREG_SET_ORDER))
		{
			return;
		}

		for ($k = count($m) - 1; $k >= 0; $k--)
		{
			$whole = $m[$k][0][0];
			$offset = $m[$k][0][1];
			$name = trim($m[$k][1][0]);
			$end = $offset + strlen($whole);

			if (array_key_exists($name, $map))
			{
				$value = (string)$map[$name];
			}
			elseif ($blankUnknown)
			{
				$value = '';
				$this->unknown[] = $name;
			}
			else
			{
				continue;
			}
			$value = self::cleanValue($value);

			$s = $this->nodeAt($starts, $nodes, $offset);
			$e = $this->nodeAt($starts, $nodes, $end - 1);
			$sText = $nodes[$s]->nodeValue;
			$prefix = substr($sText, 0, $offset - $starts[$s]);
			$suffix = substr($nodes[$e]->nodeValue, $end - $starts[$e]);

			$lines = explode("\n", self::normalizeNewlines($value));
			$this->setText($nodes[$s], $prefix . $lines[0]);
			$anchorNode = $nodes[$s];
			for ($li = 1; $li < count($lines); $li++)
			{
				$br = $nodes[$s]->ownerDocument->createElementNS(self::NS, 'w:br');
				$t = $nodes[$s]->ownerDocument->createElementNS(self::NS, 'w:t');
				$t->setAttribute('xml:space', 'preserve');
				$t->appendChild($nodes[$s]->ownerDocument->createTextNode($lines[$li]));
				$run = $anchorNode->parentNode;
				$next = $anchorNode->nextSibling;
				$next ? $run->insertBefore($br, $next) : $run->appendChild($br);
				$br->parentNode->insertBefore($t, $br->nextSibling);
				$anchorNode = $t;
			}

			if ($e === $s)
			{
				$this->setText($anchorNode, $anchorNode->nodeValue . $suffix);
			}
			else
			{
				for ($i = $s + 1; $i < $e; $i++)
				{
					$this->setText($nodes[$i], '');
				}
				$this->setText($nodes[$e], $suffix);
			}
			$this->dropHighlight($xp, $nodes[$s]);
			$this->replaced++;
		}
	}

	private function setText(\DOMElement $t, string $text): void
	{
		while ($t->firstChild)
		{
			$t->removeChild($t->firstChild);
		}
		$t->appendChild($t->ownerDocument->createTextNode($text));
		$t->setAttribute('xml:space', 'preserve');
	}

	private function dropHighlight(\DOMXPath $xp, \DOMElement $t): void
	{
		foreach ($xp->query('../w:rPr/w:highlight', $t) as $h)
		{
			$h->parentNode->removeChild($h);
		}
	}

	private function nodeAt(array $starts, array $nodes, int $pos): int
	{
		$idx = 0;
		foreach ($starts as $i => $start)
		{
			if ($start <= $pos && $pos < $start + strlen($nodes[$i]->nodeValue))
			{
				return $i;
			}
			if ($start <= $pos)
			{
				$idx = $i;
			}
		}

		return $idx;
	}

	/** @return \DOMElement[] w:t абзаца в порядке документа, без вложенных абзацев (надписи) */
	private function textNodes(\DOMXPath $xp, \DOMElement $p): array
	{
		$out = [];
		foreach ($xp->query('.//w:t', $p) as $t)
		{
			$owner = $t->parentNode;
			while ($owner && !($owner instanceof \DOMElement && $owner->localName === 'p' && $owner->namespaceURI === self::NS))
			{
				$owner = $owner->parentNode;
			}
			if ($owner === $p)
			{
				$out[] = $t;
			}
		}

		return $out;
	}

	private static function paragraphText(\DOMXPath $xp, \DOMElement $p): string
	{
		$text = '';
		foreach ($xp->query('.//w:t', $p) as $t)
		{
			$text .= $t->nodeValue;
		}

		return $text;
	}

	private function normalizeBraces(string $text): string
	{
		return preg_replace_callback('/\{\{([^{}]+)\}\}/u', static fn(array $m): string => '{{' . trim($m[1]) . '}}', $text) ?? $text;
	}

	private static function normalizeNewlines(string $value): string
	{
		return str_replace(["\r\n", "\r"], "\n", $value);
	}

	private static function cleanValue(string $value): string
	{
		return preg_replace('/[^\x{9}\x{A}\x{D}\x{20}-\x{D7FF}\x{E000}-\x{FFFD}\x{10000}-\x{10FFFF}]/u', '', $value) ?? '';
	}

	// ------------------------------------------------------------------ служебное

	private static function openZip(string $path): \ZipArchive
	{
		if (!class_exists(\ZipArchive::class))
		{
			throw new \RuntimeException('Не доступно расширение PHP zip (ZipArchive)');
		}
		if (!is_file($path))
		{
			throw new \RuntimeException('Шаблон не найден: ' . $path);
		}
		$zip = new \ZipArchive();
		if ($zip->open($path) !== true)
		{
			throw new \RuntimeException('Шаблон не открывается как .docx: ' . $path);
		}

		return $zip;
	}

	/** @return string[] части, где могут стоять метки */
	private static function partNames(\ZipArchive $zip): array
	{
		$names = [];
		for ($i = 0; $i < $zip->numFiles; $i++)
		{
			$name = (string)$zip->getNameIndex($i);
			if ($name === 'word/document.xml' || preg_match('~^word/(header|footer)\d*\.xml$~', $name))
			{
				$names[] = $name;
			}
		}

		return $names;
	}

	private static function loadDom(string $xml): \DOMDocument
	{
		if (stripos($xml, '<!DOCTYPE') !== false || stripos($xml, '<!ENTITY') !== false)
		{
			throw new \RuntimeException('Шаблон содержит недопустимую XML-разметку');
		}
		$dom = new \DOMDocument();
		$dom->preserveWhiteSpace = true;
		$prev = libxml_use_internal_errors(true);
		try
		{
			$ok = $dom->loadXML($xml, LIBXML_NONET);
		}
		finally
		{
			libxml_clear_errors();
			libxml_use_internal_errors($prev);
		}
		if (!$ok)
		{
			throw new \RuntimeException('XML шаблона не разобран');
		}

		return $dom;
	}

	private static function xpath(\DOMDocument $dom): \DOMXPath
	{
		$xp = new \DOMXPath($dom);
		$xp->registerNamespace('w', self::NS);

		return $xp;
	}
}
