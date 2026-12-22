<?php
namespace Luggar\DocGen\Document;

/**
 * Ставит QR-код в колонтитул docx: картинка «плавает» в углу страницы и печатается на каждом листе,
 * вёрстку документа не сдвигает. Существующие колонтитулы шаблона сохраняются, QR добавляется к ним;
 * если колонтитула нет, создаётся пустой. Повторный вызов заменяет старый QR новым.
 */
final class DocxQrStamp
{
	private const NS_W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
	private const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
	private const NS_PR = 'http://schemas.openxmlformats.org/package/2006/relationships';
	private const NS_CT = 'http://schemas.openxmlformats.org/package/2006/content-types';
	private const NS_WP = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
	private const T_HEADER = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/header';
	private const T_IMAGE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image';
	private const CT_HEADER = 'application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml';

	private const MEDIA = 'word/media/luggar_qr.png';
	private const IMG_REL_ID = 'rIdLuggarQr';
	private const SHAPE_NAME = 'LuggarQR';

	public const CORNERS = ['tr' => 'справа сверху', 'tl' => 'слева сверху', 'br' => 'справа снизу', 'bl' => 'слева снизу'];

	/**
	 * @param array{corner?:string,size_mm?:float,margin_mm?:float} $opt
	 * @return int сколько колонтитулов получили QR
	 * @throws \RuntimeException
	 */
	public static function stamp(string $docxPath, string $payload, array $opt = []): int
	{
		$corner = isset(self::CORNERS[$opt['corner'] ?? '']) ? $opt['corner'] : 'tr';
		$sizeEmu = (int)round((float)($opt['size_mm'] ?? 16) * 36000);
		$marginEmu = (int)round((float)($opt['margin_mm'] ?? 8) * 36000);

		$png = QrCode::png($payload, 10, 2);

		$zip = new \ZipArchive();
		if ($zip->open($docxPath) !== true)
		{
			throw new \RuntimeException('Не удалось открыть docx для QR-кода');
		}

		try
		{
			$doc = self::load($zip, 'word/document.xml');
			$docRels = self::loadOrCreateRels($zip, 'word/_rels/document.xml.rels');
			$types = self::load($zip, '[Content_Types].xml');

			$relTargets = self::relTargets($docRels, 'word');
			$even = self::evenAndOdd($zip);

			$xp = self::xpath($doc);
			$targets = [];   // путь части колонтитула => [ширина, высота] страницы в twips
			$newParts = [];  // путь => xml новых колонтитулов
			$hasType = [];
			$n = 0;

			foreach ($xp->query('//w:sectPr[not(parent::w:sectPrChange)]') as $sect)
			{
				/** @var \DOMElement $sect */
				$size = self::pageSize($xp, $sect);
				$need = ['default'];
				if (self::flagOn($xp, $sect, 'w:titlePg'))
				{
					$need[] = 'first';
				}
				if ($even)
				{
					$need[] = 'even';
				}

				foreach ($need as $type)
				{
					$ref = $xp->query('w:headerReference[@w:type="' . $type . '"]', $sect)->item(0);
					if ($ref instanceof \DOMElement)
					{
						$path = $relTargets[$ref->getAttributeNS(self::NS_R, 'id')] ?? '';
						if ($path !== '' && !isset($targets[$path]))
						{
							$targets[$path] = $size;
						}
						$hasType[$type] = true;
						continue;
					}
					if (!empty($hasType[$type]))
					{
						continue; // раздел наследует колонтитул предыдущего раздела, QR там уже есть
					}

					// колонтитула этого типа ещё нет: создаём пустой с одним абзацем
					$n++;
					$name = 'luggar_qr_header' . $n . '.xml';
					while ($zip->locateName('word/' . $name) !== false)
					{
						$n++;
						$name = 'luggar_qr_header' . $n . '.xml';
					}
					$path = 'word/' . $name;
					$rid = self::addRel($docRels, self::T_HEADER, $name);
					$el = $doc->createElementNS(self::NS_W, 'w:headerReference');
					$el->setAttributeNS(self::NS_W, 'w:type', $type);
					$el->setAttributeNS(self::NS_R, 'r:id', $rid);
					$sect->insertBefore($el, $sect->firstChild);

					$newParts[$path] = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
						. '<w:hdr xmlns:w="' . self::NS_W . '" xmlns:r="' . self::NS_R . '">'
						. '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/><w:rPr><w:sz w:val="2"/></w:rPr></w:pPr></w:p>'
						. '</w:hdr>';
					self::addOverride($types, '/' . $path, self::CT_HEADER);
					$targets[$path] = $size;
					$hasType[$type] = true;
				}
			}

			if (!$targets)
			{
				throw new \RuntimeException('В документе не найдено ни одного раздела (w:sectPr)');
			}

			$shapeId = 77100;
			foreach ($targets as $path => [$pageW, $pageH])
			{
				$xml = $newParts[$path] ?? $zip->getFromName($path);
				if ($xml === false)
				{
					continue;
				}
				$hdr = self::loadXml($xml, $path);
				$hxp = self::xpath($hdr);

				// убираем QR от прошлого запуска
				foreach (iterator_to_array($hxp->query('//w:r[.//wp:docPr[@name="' . self::SHAPE_NAME . '"]]')) as $old)
				{
					$old->parentNode->removeChild($old);
				}

				$p = $hxp->query('/w:hdr/w:p[1]')->item(0) ?? $hxp->query('//w:p[1]')->item(0);
				if (!$p)
				{
					$p = $hdr->createElementNS(self::NS_W, 'w:p');
					$hdr->documentElement->appendChild($p);
				}

				[$x, $y] = self::position($corner, $pageW * 635, $pageH * 635, $sizeEmu, $marginEmu);
				$frag = $hdr->createDocumentFragment();
				$frag->appendXML(self::runXml(++$shapeId, $x, $y, $sizeEmu));
				$p->appendChild($frag);

				$zip->addFromString($path, $hdr->saveXML());

				$relsPath = dirname($path) . '/_rels/' . basename($path) . '.rels';
				$rels = self::loadOrCreateRels($zip, $relsPath);
				$rxp = new \DOMXPath($rels);
				$rxp->registerNamespace('pr', self::NS_PR);
				foreach (iterator_to_array($rxp->query('//pr:Relationship[@Id="' . self::IMG_REL_ID . '"]')) as $old)
				{
					$old->parentNode->removeChild($old);
				}
				$rel = $rels->createElementNS(self::NS_PR, 'Relationship');
				$rel->setAttribute('Id', self::IMG_REL_ID);
				$rel->setAttribute('Type', self::T_IMAGE);
				$rel->setAttribute('Target', dirname($path) === 'word' ? 'media/luggar_qr.png' : '/' . self::MEDIA);
				$rels->documentElement->appendChild($rel);
				$zip->addFromString($relsPath, $rels->saveXML());
			}

			self::addDefault($types, 'png', 'image/png');
			$zip->addFromString(self::MEDIA, $png);
			$zip->addFromString('word/document.xml', $doc->saveXML());
			$zip->addFromString('word/_rels/document.xml.rels', $docRels->saveXML());
			$zip->addFromString('[Content_Types].xml', $types->saveXML());
		}
		catch (\Throwable $e)
		{
			$zip->close();
			throw $e instanceof \RuntimeException ? $e : new \RuntimeException($e->getMessage(), 0, $e);
		}

		if (!$zip->close())
		{
			throw new \RuntimeException('Не удалось сохранить docx с QR-кодом');
		}

		return count($targets);
	}

	/** @return array{0:int,1:int} смещение левого верхнего угла картинки от края страницы, EMU */
	private static function position(string $corner, int $pageW, int $pageH, int $size, int $margin): array
	{
		$x = $corner[1] === 'l' ? $margin : $pageW - $size - $margin;
		$y = $corner[0] === 't' ? $margin : $pageH - $size - $margin;

		return [max(0, $x), max(0, $y)];
	}

	private static function runXml(int $id, int $x, int $y, int $size): string
	{
		$a = 'http://schemas.openxmlformats.org/drawingml/2006/main';
		$pic = 'http://schemas.openxmlformats.org/drawingml/2006/picture';

		return '<w:r xmlns:w="' . self::NS_W . '" xmlns:r="' . self::NS_R . '" xmlns:wp="' . self::NS_WP . '">'
			. '<w:drawing>'
			. '<wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="251659264" behindDoc="0" locked="1" layoutInCell="0" allowOverlap="1">'
			. '<wp:simplePos x="0" y="0"/>'
			. '<wp:positionH relativeFrom="page"><wp:posOffset>' . $x . '</wp:posOffset></wp:positionH>'
			. '<wp:positionV relativeFrom="page"><wp:posOffset>' . $y . '</wp:posOffset></wp:positionV>'
			. '<wp:extent cx="' . $size . '" cy="' . $size . '"/>'
			. '<wp:effectExtent l="0" t="0" r="0" b="0"/>'
			. '<wp:wrapNone/>'
			. '<wp:docPr id="' . $id . '" name="' . self::SHAPE_NAME . '" descr="QR"/>'
			. '<wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="' . $a . '" noChangeAspect="1"/></wp:cNvGraphicFramePr>'
			. '<a:graphic xmlns:a="' . $a . '"><a:graphicData uri="' . $pic . '">'
			. '<pic:pic xmlns:pic="' . $pic . '">'
			. '<pic:nvPicPr><pic:cNvPr id="' . $id . '" name="luggar_qr.png"/><pic:cNvPicPr/></pic:nvPicPr>'
			. '<pic:blipFill><a:blip r:embed="' . self::IMG_REL_ID . '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'
			. '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' . $size . '" cy="' . $size . '"/></a:xfrm>'
			. '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>'
			. '</pic:pic></a:graphicData></a:graphic>'
			. '</wp:anchor></w:drawing></w:r>';
	}

	/** @return array{0:int,1:int} */
	private static function pageSize(\DOMXPath $xp, \DOMElement $sect): array
	{
		$pg = $xp->query('w:pgSz', $sect)->item(0);
		$w = $pg instanceof \DOMElement ? (int)$pg->getAttributeNS(self::NS_W, 'w') : 0;
		$h = $pg instanceof \DOMElement ? (int)$pg->getAttributeNS(self::NS_W, 'h') : 0;

		return [$w > 0 ? $w : 11906, $h > 0 ? $h : 16838]; // по умолчанию A4
	}

	private static function flagOn(\DOMXPath $xp, \DOMElement $ctx, string $q): bool
	{
		$el = $xp->query($q, $ctx)->item(0);
		if (!$el instanceof \DOMElement)
		{
			return false;
		}
		$v = strtolower($el->getAttributeNS(self::NS_W, 'val'));

		return !in_array($v, ['0', 'false', 'off'], true);
	}

	private static function evenAndOdd(\ZipArchive $zip): bool
	{
		$xml = $zip->getFromName('word/settings.xml');
		if ($xml === false)
		{
			return false;
		}
		$d = self::loadXml($xml, 'settings.xml');
		$xp = self::xpath($d);

		return self::flagOn($xp, $d->documentElement, 'w:evenAndOddHeaders');
	}

	/** @return array<string,string> rId => путь части в архиве */
	private static function relTargets(\DOMDocument $rels, string $baseDir): array
	{
		$out = [];
		foreach ($rels->getElementsByTagNameNS(self::NS_PR, 'Relationship') as $r)
		{
			/** @var \DOMElement $r */
			if ($r->getAttribute('TargetMode') === 'External')
			{
				continue;
			}
			$t = $r->getAttribute('Target');
			$out[$r->getAttribute('Id')] = $t !== '' && $t[0] === '/' ? ltrim($t, '/') : self::normalize($baseDir . '/' . $t);
		}

		return $out;
	}

	private static function normalize(string $path): string
	{
		$parts = [];
		foreach (explode('/', $path) as $p)
		{
			if ($p === '..')
			{
				array_pop($parts);
			}
			elseif ($p !== '' && $p !== '.')
			{
				$parts[] = $p;
			}
		}

		return implode('/', $parts);
	}

	private static function addRel(\DOMDocument $rels, string $type, string $target): string
	{
		$ids = [];
		foreach ($rels->getElementsByTagNameNS(self::NS_PR, 'Relationship') as $r)
		{
			$ids[$r->getAttribute('Id')] = true;
		}
		$i = 1;
		while (isset($ids['rIdLuggarHdr' . $i]))
		{
			$i++;
		}
		$id = 'rIdLuggarHdr' . $i;
		$el = $rels->createElementNS(self::NS_PR, 'Relationship');
		$el->setAttribute('Id', $id);
		$el->setAttribute('Type', $type);
		$el->setAttribute('Target', $target);
		$rels->documentElement->appendChild($el);

		return $id;
	}

	private static function addDefault(\DOMDocument $types, string $ext, string $ct): void
	{
		foreach ($types->getElementsByTagNameNS(self::NS_CT, 'Default') as $d)
		{
			if (strtolower($d->getAttribute('Extension')) === $ext)
			{
				return;
			}
		}
		$el = $types->createElementNS(self::NS_CT, 'Default');
		$el->setAttribute('Extension', $ext);
		$el->setAttribute('ContentType', $ct);
		$types->documentElement->insertBefore($el, $types->documentElement->firstChild);
	}

	private static function addOverride(\DOMDocument $types, string $part, string $ct): void
	{
		foreach ($types->getElementsByTagNameNS(self::NS_CT, 'Override') as $o)
		{
			if ($o->getAttribute('PartName') === $part)
			{
				return;
			}
		}
		$el = $types->createElementNS(self::NS_CT, 'Override');
		$el->setAttribute('PartName', $part);
		$el->setAttribute('ContentType', $ct);
		$types->documentElement->appendChild($el);
	}

	private static function load(\ZipArchive $zip, string $name): \DOMDocument
	{
		$xml = $zip->getFromName($name);
		if ($xml === false)
		{
			throw new \RuntimeException('В docx нет части ' . $name);
		}

		return self::loadXml($xml, $name);
	}

	private static function loadOrCreateRels(\ZipArchive $zip, string $name): \DOMDocument
	{
		$xml = $zip->getFromName($name);

		return self::loadXml(
			$xml !== false ? $xml : '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="' . self::NS_PR . '"/>',
			$name
		);
	}

	private static function loadXml(string $xml, string $name): \DOMDocument
	{
		$d = new \DOMDocument();
		$d->preserveWhiteSpace = true;
		if (!@$d->loadXML($xml, LIBXML_NONET | LIBXML_PARSEHUGE))
		{
			throw new \RuntimeException('Не разобран XML ' . $name);
		}

		return $d;
	}

	private static function xpath(\DOMDocument $d): \DOMXPath
	{
		$xp = new \DOMXPath($d);
		$xp->registerNamespace('w', self::NS_W);
		$xp->registerNamespace('r', self::NS_R);
		$xp->registerNamespace('wp', self::NS_WP);

		return $xp;
	}
}
