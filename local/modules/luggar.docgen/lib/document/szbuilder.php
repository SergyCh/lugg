<?php

namespace Luggar\DocGen\Document;

use Luggar\DocGen\ApprovalSheet\SheetBuilder;
use Luggar\DocGen\Positions\PositionsTable;
use Luggar\DocGen\Positions\TableParser;
use Luggar\DocGen\Positions\TableRender;

/**
 * Служебная записка НИОКР в Word: шаблон templates/sz_niokr.docx + позиции + строки согласования.
 * prepare() не зависит от Диска и портала (проверяется отдельно), build() дополнительно заполняет файл и грузит его на Диск.
 */
final class SzBuilder
{
	public const DEFAULT_TEMPLATE = 'templates/sz_niokr.docx';

	/**
	 * @param array{
	 *   template_path?:string, labels_text?:string, items?:array, total?:float, missing_sum?:int,
	 *   log_json?:string, approvers?:int[], roles?:string, initiator_id?:int, doc_date?:string,
	 *   folder_id?:int, file_name?:string, created_by?:int,
	 *   qr?:array{payload:string,corner?:string,size_mm?:float,margin_mm?:float}
	 * } $in
	 * @return array{ObjectId:int,FileName:string,RowsCount:int,Unknown:string,ErrorText:string}
	 */
	public static function build(array $in): array
	{
		$result = ['ObjectId' => 0, 'PdfObjectId' => 0, 'DocxObjectId' => 0, 'FileName' => '', 'RowsCount' => 0, 'Unknown' => '', 'ErrorText' => '', 'Warning' => '', 'QrCode' => ''];
		$tmp = '';

		try
		{
			if (!\Bitrix\Main\Loader::includeModule('disk'))
			{
				throw new \RuntimeException('Не подключается модуль disk');
			}
			$folderId = (int)($in['folder_id'] ?? 0);
			if ($folderId <= 0)
			{
				throw new \RuntimeException('Не указан ID папки на Диске');
			}

			$template = self::templatePath((string)($in['template_path'] ?? ''));
			$data = self::prepare($in, $template);

			$tmp = tempnam(sys_get_temp_dir(), 'lsz');
			if ($tmp === false)
			{
				throw new \RuntimeException('Не удалось создать временный файл');
			}
			$fill = TemplateFiller::fill($template, $tmp, $data['labels'], $data['tables']);

			// таблица «из файла»: столбцы как в Excel пользователя вместо стандартной таблицы шаблона
			if (!empty($data['file_table']))
			{
				DocxTable::replace($tmp, $data['file_table']);
			}

			// QR-код с идентификатором процесса в колонтитул каждой страницы (для автоматического разбора сканов)
			$qrWarning = '';
			$qr = (array)($in['qr'] ?? []);
			if (($qr['payload'] ?? '') !== '')
			{
				try
				{
					DocxQrStamp::stamp($tmp, (string)$qr['payload'], $qr);
					$result['QrCode'] = (string)$qr['payload'];
				}
				catch (\Throwable $e)
				{
					$qrWarning = 'QR-код не поставлен: ' . $e->getMessage();
				}
			}

			$name = SheetBuilder::fileName((string)($in['file_name'] ?? '') ?: 'Служебная записка', '');
			$userId = (int)($in['created_by'] ?? 0);
			$format = in_array($in['format'] ?? 'docx', ['docx', 'pdf', 'both'], true) ? $in['format'] : 'docx';

			$pdfId = 0;
			if ($format !== 'docx')
			{
				$pdf = '';
				try
				{
					$pdf = PdfConverter::convert($tmp);
					$pdfName = preg_replace('/\.docx$/u', '', $name) . '.pdf';
					$pdfId = SheetBuilder::upload($pdf, $pdfName, $folderId, $userId, 'application/pdf');
					$result['PdfObjectId'] = $pdfId;
					$result['ObjectId'] = $pdfId;
					$result['FileName'] = $pdfName;
				}
				catch (\Throwable $e)
				{
					// PDF не получился: сохраняем Word, чтобы процесс не остановился
					$result['Warning'] = 'PDF не сформирован, сохранён Word: ' . $e->getMessage();
				}
				finally
				{
					if ($pdf !== '')
					{
						PdfConverter::cleanup($pdf);
					}
				}
			}
			if ($format !== 'pdf' || $pdfId === 0)
			{
				$docxId = SheetBuilder::upload($tmp, $name, $folderId, $userId);
				$result['DocxObjectId'] = $docxId;
				if ($pdfId === 0)
				{
					$result['ObjectId'] = $docxId;
					$result['FileName'] = $name;
				}
			}
			$result['RowsCount'] = !empty($data['file_table']) ? count($data['file_table']['rows']) : count($data['tables'][0]['rows']);
			$result['Unknown'] = implode(', ', $fill['unknown']);
		}
		catch (\Throwable $e)
		{
			$result['ErrorText'] = $e->getMessage();
		}
		finally
		{
			if ($tmp !== '' && is_file($tmp))
			{
				@unlink($tmp);
			}
		}

		return $result;
	}

	/**
	 * @param array<int,array{name:string,position:string}>|null $users справочник пользователей (null: из базы)
	 * @return array{labels:array<string,string>,tables:array,file_table:?array}
	 */
	public static function prepare(array $in, string $template, ?array $users = null): array
	{
		$known = TemplateFiller::listLabels($template);
		// «Валюта» принимается, даже если её нет в шаблоне: от неё зависит формат сумм
		$labels = self::parseLabels((string)($in['labels_text'] ?? ''), array_merge($known, ['Валюта']));

		// процессы, запущенные до появления меток «Инициатор» и «Дата», их не передают: подставляем сами
		$initiatorId = (int)($in['initiator_id'] ?? 0);
		if (in_array('Инициатор', $known, true) && trim((string)($labels['Инициатор'] ?? '')) === '' && $initiatorId > 0)
		{
			$labels['Инициатор'] = 'user_' . $initiatorId;
		}
		if (in_array('Дата', $known, true) && trim((string)($labels['Дата'] ?? '')) === '')
		{
			$labels['Дата'] = trim((string)($in['doc_date'] ?? '')) !== '' ? (string)$in['doc_date'] : date('d.m.Y');
		}

		$labels = self::normalizeLabels($labels, $users);

		$currency = \Luggar\DocGen\Positions\Money::code((string)($labels['Валюта'] ?? ''));
		if (in_array('Валюта', $known, true))
		{
			$labels['Валюта'] = \Luggar\DocGen\Positions\Money::UNITS[$currency] ?? $currency;
		}
		else
		{
			unset($labels['Валюта']);
		}

		$items = (array)($in['items'] ?? []);
		$total = (float)($in['total'] ?? 0);
		$labels['Итого'] = PositionsTable::totalText($total, \Luggar\DocGen\Positions\Money::STYLE_PLAIN, $currency);

		// «Позиции (JSON)» может содержать таблицу «из файла» (вид таблицы позиций в записке)
		$fileTable = TableParser::fromJson($in['table'] ?? null) ?? TableParser::fromJson($in['items'] ?? null);
		if ($fileTable !== null)
		{
			$fileTable['currency'] = $currency;
			$items = (array)($fileTable['items'] ?? []);
			$total = (float)($fileTable['total_value'] ?? 0);
			$labels['Итого'] = TableRender::totalText($fileTable['total'] ?? null, $currency);
		}

		$sheet = SheetBuilder::prepare([
			'log_json' => (string)($in['log_json'] ?? ''),
			'approvers' => (array)($in['approvers'] ?? []),
			'initiator_id' => (int)($in['initiator_id'] ?? 0),
			'doc_date' => (string)($in['doc_date'] ?? ''),
		], $users);

		$roles = array_values(array_map('trim', preg_split('/\R/u', (string)($in['roles'] ?? '')) ?: []));
		$rows = [];

		$iniId = (int)($in['initiator_id'] ?? 0);
		if ($iniId > 0)
		{
			$rows[] = ['cells' => [
				'Должность' => self::withRole('', $sheet['scalars']['initiator_position']),
				'ФИО' => self::shortName($sheet['scalars']['initiator']),
				'Статус' => 'Согласовано ' . $sheet['scalars']['doc_date'],
			]];
		}
		// дополнительные согласующие (до руководителя): сразу после инициатора
		$extra = (array)($in['extra_approvers'] ?? []);
		if ($extra)
		{
			$extraSheet = SheetBuilder::prepare([
				'log_json' => (string)($in['extra_log_json'] ?? ''),
				'approvers' => $extra,
				'initiator_id' => $iniId,
				'doc_date' => (string)($in['doc_date'] ?? ''),
			], $users);
			foreach ($extraSheet['rows'] as $r)
			{
				$rows[] = ['cells' => [
					'Должность' => self::withRole('', $r['position']),
					'ФИО' => self::shortName($r['fio']),
					'Статус' => self::statusWithDate($r['status'], $r['date']),
				]];
			}
		}

		foreach ($sheet['rows'] as $i => $r)
		{
			$rows[] = ['cells' => [
				'Должность' => self::withRole($roles[$i] ?? '', $r['position']),
				'ФИО' => self::shortName($r['fio']),
				'Статус' => self::statusWithDate($r['status'], $r['date']),
			]];
		}

		return [
			'labels' => $labels,
			'tables' => [
				['anchor' => '№', 'rows' => $fileTable !== null
					// строка-заглушка: таблицу целиком заменит DocxTable после заполнения шаблона
					? [['cells' => ['№' => '', 'Позиция' => '', 'Кол-во' => '', 'Сумма' => ''], 'shade' => false]]
					: PositionsTable::wordRows($items, \Luggar\DocGen\Positions\Money::STYLE_PLAIN, $currency)],
				!empty($in['no_sheet'])
					? ['anchor' => 'Должность', 'rows' => [], 'remove' => true, 'heading' => 'Лист согласования']
					: ['anchor' => 'Должность', 'rows' => $rows],
			],
			'file_table' => $fileTable,
		];
	}

	/**
	 * Строки «Метка=значение». Продолжением значения считаются следующие строки, не начинающиеся с «известная_метка=».
	 * Метки, которых нет в шаблоне, не принимаются, поэтому «a=b» внутри текста СЗ значение не рвёт.
	 *
	 * @param string[] $known
	 * @return array<string,string>
	 */
	public static function parseLabels(string $text, array $known): array
	{
		$set = array_flip($known);
		$out = [];
		$current = null;
		foreach (preg_split('/\R/u', $text) ?: [] as $line)
		{
			$p = mb_strpos($line, '=');
			$name = $p !== false ? trim(mb_substr($line, 0, $p)) : '';
			if ($name !== '' && isset($set[$name]) && !isset($out[$name]))
			{
				$current = $name;
				$out[$name] = ltrim(mb_substr($line, $p + 1));
			}
			elseif ($current !== null)
			{
				$out[$current] .= "\n" . $line;
			}
		}

		return array_map(static fn ($v) => rtrim($v), $out);
	}

	/**
	 * Правила для отдельных меток: «Проект» пустой -> «------»; «Срок_поставки» и «Дата» без времени;
	 * «Инициатор» вида user_12 -> «Петров П.П., должность»;
	 * «ГД_ФИО» вида user_12 (так отдаёт БП значение пользователя) -> «Петров П.П.».
	 *
	 * @param array<string,string> $labels
	 * @param array<int,array{name:string,position:string}>|null $users
	 * @return array<string,string>
	 */
	public static function normalizeLabels(array $labels, ?array $users = null): array
	{
		// «Подзаголовок» — поле HTML: Битрикс при переводе в текст режет строки по 70 байт (≈35 русских букв)
		// и оставляет HTML-обозначения вроде &nbsp;. Подзаголовок — один абзац: склеиваем и чистим.
		if (isset($labels['Подзаголовок']))
		{
			$labels['Подзаголовок'] = self::plainParagraph($labels['Подзаголовок']);
		}
		if (array_key_exists('Проект', $labels) && trim($labels['Проект']) === '')
		{
			$labels['Проект'] = '------';
		}
		foreach (['Срок_поставки', 'Дата'] as $dateLabel)
		{
			if (isset($labels[$dateLabel]) && preg_match('/^\s*(\d{2}\.\d{2}\.\d{4})/', $labels[$dateLabel], $m))
			{
				$labels[$dateLabel] = $m[1];
			}
		}
		// «Инициатор=user_12» -> «Петров П.П., инженер-конструктор»
		if (isset($labels['Инициатор']) && preg_match('/^\s*(?:user_)?(\d+)\s*$/u', $labels['Инициатор'], $m))
		{
			$id = (int)$m[1];
			$list = isset($users[$id]) ? $users : self::loadUsers([$id]);
			if (isset($list[$id]))
			{
				$position = trim((string)$list[$id]['position']);
				$labels['Инициатор'] = self::lastFirst($list[$id]['name']) . ($position !== '' ? ', ' . $position : '');
			}
		}
		// «user_12» -> «Петров П.П.»; «user_12:дат» -> «Петрову П.П.» (падежи: род, дат, вин, тв, пр)
		if (isset($labels['ГД_ФИО']) && preg_match('/^\s*(?:user_)?(\d+)\s*(?::\s*(им|род|дат|вин|тв|пр))?\s*$/u', $labels['ГД_ФИО'], $m))
		{
			$id = (int)$m[1];
			$case = $m[2] ?? '';
			$users ??= self::loadUsers([$id]);
			if (isset($users[$id]))
			{
				$labels['ГД_ФИО'] = self::lastFirst($users[$id]['name'], $case);
			}
		}

		return $labels;
	}

	/** HTML или текст с переносами -> один абзац обычного текста. */
	public static function plainParagraph(string $value): string
	{
		$value = preg_replace('~<br\s*/?>|</p>~iu', ' ', $value) ?? $value;
		$value = strip_tags($value);
		$value = html_entity_decode($value, ENT_QUOTES | ENT_HTML5, 'UTF-8');
		$value = str_replace("\u{00A0}", ' ', $value);
		$value = preg_replace('/\s+/u', ' ', $value) ?? $value;

		return trim($value);
	}

	/** «Петров Пётр Петрович» -> «Петров П.П.». */
	public static function lastFirst(string $full, string $case = ''): string
	{
		$parts = preg_split('/\s+/u', trim($full)) ?: [];
		if (count($parts) < 2)
		{
			return trim($full);
		}
		$last = array_shift($parts);
		if ($case !== '' && $case !== 'им')
		{
			$last = Declension::surname($last, $case, Declension::gender($last, $parts[0] ?? '', $parts[1] ?? ''));
		}
		$initials = '';
		foreach ($parts as $p)
		{
			$initials .= mb_strtoupper(mb_substr($p, 0, 1)) . '.';
		}

		return $last . ' ' . $initials;
	}

	/** @param int[] $ids @return array<int,array{name:string,position:string}> */
	private static function loadUsers(array $ids): array
	{
		$out = [];
		$res = \Bitrix\Main\UserTable::getList([
			'select' => ['ID', 'NAME', 'LAST_NAME', 'SECOND_NAME', 'WORK_POSITION'],
			'filter' => ['@ID' => $ids],
		]);
		while ($u = $res->fetch())
		{
			$out[(int)$u['ID']] = [
				'name' => trim(implode(' ', array_filter([$u['LAST_NAME'], $u['NAME'], $u['SECOND_NAME']]))),
				'position' => (string)$u['WORK_POSITION'],
			];
		}

		return $out;
	}

	/** «Руководитель: Директор» или просто должность, если роль уже в ней упомянута. */
	/** «Согласовано» + дату в первую строку статуса, комментарий остаётся ниже. */
	private static function statusWithDate(string $status, string $date): string
	{
		if ($date === '')
		{
			return $status;
		}
		$parts = explode("\n", $status, 2);
		$parts[0] .= ' ' . $date;

		return implode("\n", $parts);
	}

	public static function withRole(string $role, string $position): string
	{
		$role = trim($role);
		$position = trim($position);
		if ($role === '')
		{
			return $position;
		}
		if ($position === '')
		{
			return $role;
		}

		return mb_stripos($position, $role) !== false ? $position : $role . ': ' . $position;
	}

	/** «Иванов Алексей Борисович» -> «А.Б. Иванов» (как в листе согласования заказчика). */
	public static function shortName(string $full): string
	{
		$parts = preg_split('/\s+/u', trim($full)) ?: [];
		if (count($parts) < 2)
		{
			return trim($full);
		}
		$last = array_shift($parts);
		$initials = '';
		foreach ($parts as $p)
		{
			$initials .= mb_strtoupper(mb_substr($p, 0, 1)) . '.';
		}

		return $initials . ' ' . $last;
	}

	private static function templatePath(string $path): string
	{
		$path = trim($path);
		if ($path === '')
		{
			$path = dirname(__DIR__, 2) . '/' . self::DEFAULT_TEMPLATE;
		}
		if (!is_file($path))
		{
			throw new \RuntimeException('Шаблон не найден: ' . $path);
		}

		return $path;
	}
}
