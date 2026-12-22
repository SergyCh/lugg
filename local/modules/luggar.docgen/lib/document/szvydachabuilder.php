<?php

namespace Luggar\DocGen\Document;

use Luggar\DocGen\ApprovalSheet\SheetBuilder;
use Luggar\DocGen\Positions\Money;
use Luggar\DocGen\Positions\TableParser;

/**
 * Служебная записка на выдачу со склада (BP-018), PDF на Диск. Два шаблона, выбор по виду позиций:
 * - по номенклатуре: templates/sz_vydacha.docx, таблица (№, Наименование, Ед, Кол-во);
 * - по УПД (у позиций есть ключ upd): templates/sz_vydacha_upd.docx, таблица (№, Номер УПД, Дата УПД, Количество, Направление расхода);
 * - номенклатура «из файла» (в позициях JSON-таблица v2 от TableParser, режим file_plain): шаблон sz_vydacha.docx, но таблица
 *   позиций целиком заменяется на таблицу с теми столбцами, что в Excel (DocxTable::replace после заполнения шаблона).
 * Метки шаблона: Дата, Номер, Проект, Кому_Должность, Кому_ФИО, Инициатор_Должность, Инициатор_ФИО;
 * лист согласования (Должность, ФИО, Статус = «Согласовано», без даты).
 * Не зависит от СЗ НИОКР: SzBuilder не меняется.
 */
final class SzVydachaBuilder
{
	public const DEFAULT_TEMPLATE = 'templates/sz_vydacha.docx';
	public const UPD_TEMPLATE = 'templates/sz_vydacha_upd.docx';
	public const STATUS = 'Согласовано';

	/**
	 * @param array{
	 *   template_path?:string, items?:array, number?:string, doc_date?:string,
	 *   recipient_id?:int, initiator_id?:int, approvers?:int[], with_sheet?:bool,
	 *   folder_id?:int, file_name?:string, created_by?:int
	 * } $in
	 * @return array{ObjectId:int,PdfObjectId:int,DocxObjectId:int,FileName:string,RowsCount:int,Unknown:string,ErrorText:string,Warning:string}
	 */
	public static function build(array $in): array
	{
		$result = ['ObjectId' => 0, 'PdfObjectId' => 0, 'DocxObjectId' => 0, 'FileName' => '', 'RowsCount' => 0, 'Unknown' => '', 'ErrorText' => '', 'Warning' => ''];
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

			$template = self::templatePath((string)($in['template_path'] ?? ''), self::isUpd((array)($in['items'] ?? [])));
			$data = self::prepare($in);

			$tmp = tempnam(sys_get_temp_dir(), 'lsv');
			if ($tmp === false)
			{
				throw new \RuntimeException('Не удалось создать временный файл');
			}
			$fill = TemplateFiller::fill($template, $tmp, $data['labels'], $data['tables']);
			if ($data['file_table'] !== null)
			{
				// строка-заглушка уже в шаблоне: таблицу позиций целиком заменяем на таблицу «из файла»
				DocxTable::replace($tmp, $data['file_table'], '№');
			}

			$name = SheetBuilder::fileName((string)($in['file_name'] ?? '') ?: 'Служебная записка', '');
			$userId = (int)($in['created_by'] ?? 0);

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
				$docxId = SheetBuilder::upload($tmp, $name, $folderId, $userId);
				$result['DocxObjectId'] = $docxId;
				$result['ObjectId'] = $docxId;
				$result['FileName'] = $name;
			}
			finally
			{
				if ($pdf !== '')
				{
					PdfConverter::cleanup($pdf);
				}
			}
			$result['RowsCount'] = $data['file_table'] !== null ? (int)($data['file_table']['count'] ?? 0) : count($data['tables'][0]['rows']);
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
	 * Метки и таблицы без обращения к Диску. $users: справочник [id => [name, position]] (null: из базы).
	 *
	 * @param array<int,array{name:string,position:string,position_dp?:string}>|null $users
	 * @return array{labels:array<string,string>,tables:array,file_table:?array}
	 */
	public static function prepare(array $in, ?array $users = null): array
	{
		$recipientId = (int)($in['recipient_id'] ?? 0);
		$initiatorId = (int)($in['initiator_id'] ?? 0);
		$sheetIds = self::sheetUsers((array)($in['approvers'] ?? []), $initiatorId);

		$ids = array_values(array_unique(array_filter(array_merge([$recipientId], $sheetIds))));
		$users ??= $ids ? self::loadUsers($ids) : [];

		$labels = [
			'Дата' => self::dateOnly((string)($in['doc_date'] ?? '')),
			'Номер' => trim((string)($in['number'] ?? '')),
			'Проект' => trim((string)($in['project'] ?? '')),
			'Кому_Должность' => '',
			'Кому_ФИО' => '',
			'Инициатор_Должность' => '',
			'Инициатор_ФИО' => '',
		];
		if ($initiatorId > 0 && isset($users[$initiatorId]))
		{
			$labels['Инициатор_Должность'] = trim($users[$initiatorId]['position']);
			$labels['Инициатор_ФИО'] = SzBuilder::shortName($users[$initiatorId]['name']);
		}
		if ($recipientId > 0 && isset($users[$recipientId]))
		{
			// должность — из пользовательского свойства UF_POSITION_DP (дательный падеж),
			// если оно пустое или не создано — как в профиле; фамилия склоняется в дательный падеж
			$dative = trim((string)($users[$recipientId]['position_dp'] ?? ''));
			$labels['Кому_Должность'] = $dative !== '' ? $dative : trim($users[$recipientId]['position']);
			$labels['Кому_ФИО'] = SzBuilder::lastFirst($users[$recipientId]['name'], 'дат');
		}

		$items = [];
		$fileTable = TableParser::fromJson($in['items'] ?? null);
		$isUpd = self::isUpd((array)($in['items'] ?? []));
		$positions = $fileTable !== null ? [] : array_values((array)($in['items'] ?? []));
		foreach ($positions as $i => $it)
		{
			$items[] = $isUpd
				? ['cells' => [
					'№' => (string)($it['n'] ?? ($i + 1)),
					'Номер УПД' => (string)($it['upd'] ?? ''),
					'Дата УПД' => (string)($it['date'] ?? ''),
					'Количество' => (string)($it['qty'] ?? ''),
					'Направление расхода' => (string)($it['direction'] ?? ''),
				]]
				: ['cells' => [
					'№' => (string)($it['n'] ?? ($i + 1)),
					'Наименование' => (string)($it['name'] ?? ''),
					'Ед' => (string)($it['unit'] ?? ''),
					'Кол-во' => Money::qty((float)($it['qty'] ?? 0)),
				]];
		}

		$sheetRows = [];
		foreach ($sheetIds as $id)
		{
			if (!isset($users[$id]))
			{
				continue;
			}
			$sheetRows[] = ['cells' => [
				'Должность' => trim($users[$id]['position']),
				'ФИО' => SzBuilder::shortName($users[$id]['name']),
				'Статус' => self::STATUS,
			]];
		}

		if ($fileTable !== null)
		{
			// строка-заглушка: таблицу целиком заменит DocxTable после заполнения шаблона
			$items = [['cells' => ['№' => '', 'Наименование' => '', 'Ед' => '', 'Кол-во' => '']]];
		}

		$withSheet = !empty($in['with_sheet']);

		return [
			'file_table' => $fileTable,
			'labels' => $labels,
			'tables' => [
				['anchor' => '№', 'rows' => $items],
				$withSheet
					? ['anchor' => 'Должность', 'rows' => $sheetRows]
					: ['anchor' => 'Должность', 'rows' => [], 'remove' => true, 'heading' => 'Лист согласования'],
			],
		];
	}

	/**
	 * Порядок строк листа: согласовавшие в том порядке, в каком они накоплены, инициатор последним.
	 * Повторы убираются (инициатор, он же согласующий, остаётся одной строкой в конце).
	 *
	 * @param int[] $approvers @return int[]
	 */
	public static function sheetUsers(array $approvers, int $initiatorId): array
	{
		$out = [];
		foreach ($approvers as $id)
		{
			$id = (int)$id;
			if ($id > 0 && $id !== $initiatorId && !in_array($id, $out, true))
			{
				$out[] = $id;
			}
		}
		if ($initiatorId > 0)
		{
			$out[] = $initiatorId;
		}

		return $out;
	}

	/** «17.11.2026 10:15:00», «2026-11-17 10:15:00» или «17.11.2026» -> «17.11.2026». Нераспознанное возвращается как есть. */
	public static function dateOnly(string $value): string
	{
		$value = trim($value);
		if (preg_match('/^(\d{2}\.\d{2}\.\d{4})/', $value, $m))
		{
			return $m[1];
		}
		if (preg_match('/^(\d{4})-(\d{2})-(\d{2})/', $value, $m))
		{
			return $m[3] . '.' . $m[2] . '.' . $m[1];
		}

		return $value;
	}

	/** @param int[] $ids @return array<int,array{name:string,position:string,position_dp:string}> */
	private static function loadUsers(array $ids): array
	{
		$select = ['ID', 'NAME', 'LAST_NAME', 'SECOND_NAME', 'WORK_POSITION'];
		try
		{
			$res = \Bitrix\Main\UserTable::getList([
				'select' => array_merge($select, ['UF_POSITION_DP']),
				'filter' => ['@ID' => $ids],
			]);
		}
		catch (\Throwable $e)
		{
			// свойство UF_POSITION_DP не создано: берём должность из профиля
			$res = \Bitrix\Main\UserTable::getList([
				'select' => $select,
				'filter' => ['@ID' => $ids],
			]);
		}

		$out = [];
		while ($u = $res->fetch())
		{
			$out[(int)$u['ID']] = [
				'name' => trim(implode(' ', array_filter([$u['LAST_NAME'], $u['NAME'], $u['SECOND_NAME']]))),
				'position' => (string)$u['WORK_POSITION'],
				'position_dp' => (string)($u['UF_POSITION_DP'] ?? ''),
			];
		}

		return $out;
	}

	/** Позиции по УПД (из UpdRowsParser) отличаются от номенклатуры ключом upd. */
	public static function isUpd(array $items): bool
	{
		if (TableParser::fromJson($items) !== null)
		{
			return false;
		}
		$first = reset($items);

		return is_array($first) && array_key_exists('upd', $first);
	}

	/** Явно заданный путь (свойство активити TemplatePath) важнее; иначе шаблон по виду позиций. */
	private static function templatePath(string $path, bool $upd = false): string
	{
		$path = trim($path);
		if ($path === '')
		{
			$path = dirname(__DIR__, 2) . '/' . ($upd ? self::UPD_TEMPLATE : self::DEFAULT_TEMPLATE);
		}
		if (!is_file($path))
		{
			throw new \RuntimeException('Шаблон не найден: ' . $path);
		}

		return $path;
	}
}
