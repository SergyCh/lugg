<?php

namespace Luggar\DocGen\ApprovalSheet;

use Bitrix\Main\Loader;
use Bitrix\Main\UserTable;
use Luggar\DocGen\Document\PdfConverter;

/**
 * Лист согласования в формате Word или PDF (format = 'pdf') для любого числа согласующих.
 * Данные: журнал решений (JSON, его ведёт активити «Согласование (динамический состав)») и состав согласующих.
 * Файл собирается из шаблона templates/approval_sheet.docx и сохраняется на Диск.
 */
final class SheetBuilder
{
	public const DEFAULT_TEMPLATE = 'templates/approval_sheet.docx';

	/**
	 * @param array{
	 *   log_json?:string, approvers?:int[], header_lines?:string, title?:string, doc_number?:string,
	 *   doc_date?:string, initiator_id?:int, folder_id?:int, template_path?:string, created_by?:int, file_name?:string,
	 *   format?:string
	 * } $in
	 * @return array{ObjectId:int,FileName:string,RowsCount:int,ErrorText:string,Warning:string}
	 */
	public static function build(array $in): array
	{
		$tmp = '';
		$result = ['ObjectId' => 0, 'FileName' => '', 'RowsCount' => 0, 'ErrorText' => '', 'Warning' => ''];

		try
		{
			foreach (['disk'] as $module)
			{
				if (!Loader::includeModule($module))
				{
					throw new \RuntimeException('Не подключается модуль ' . $module);
				}
			}

			$folderId = (int)($in['folder_id'] ?? 0);
			if ($folderId <= 0)
			{
				throw new \RuntimeException('Не указан ID папки на Диске');
			}

			$data = self::prepare($in);

			$template = trim((string)($in['template_path'] ?? ''));
			if ($template === '')
			{
				$template = dirname(__DIR__, 2) . '/' . self::DEFAULT_TEMPLATE;
			}

			$tmp = tempnam(sys_get_temp_dir(), 'lsheet');
			if ($tmp === false)
			{
				throw new \RuntimeException('Не удалось создать временный файл');
			}
			DocxFiller::fill($template, $tmp, $data['scalars'], $data['header'], $data['rows']);

			$name = self::fileName((string)($in['file_name'] ?? ''), (string)($in['doc_number'] ?? ''));
			$userId = (int)($in['created_by'] ?? 0);

			$pdf = '';
			if (($in['format'] ?? '') === 'pdf')
			{
				try
				{
					$pdf = PdfConverter::convert($tmp);
					$pdfName = preg_replace('/\.docx$/u', '', $name) . '.pdf';
					$result['ObjectId'] = self::upload($pdf, $pdfName, $folderId, $userId, 'application/pdf');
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
			if ($result['ObjectId'] === 0)
			{
				$result['ObjectId'] = self::upload($tmp, $name, $folderId, $userId);
				$result['FileName'] = $name;
			}
			$result['RowsCount'] = count($data['rows']);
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
	 * Данные для шаблона. Не зависит от файла и Диска, поэтому проверяется отдельно.
	 *
	 * @param array<string,mixed> $in
	 * @param array<int,array{name:string,position:string}>|null $users справочник пользователей (null: берётся из базы)
	 * @return array{scalars:array<string,string>,header:array,rows:array}
	 */
	public static function prepare(array $in, ?array $users = null): array
	{
		$log = self::decodeLog((string)($in['log_json'] ?? ''));
		$approvers = array_values(array_unique(array_map('intval', (array)($in['approvers'] ?? []))));
		if (!$approvers)
		{
			$approvers = array_keys($log);
		}
		$initiatorId = (int)($in['initiator_id'] ?? 0);

		$ids = $approvers;
		foreach ($log as $entry)
		{
			$ids[] = (int)$entry['by'];
		}
		if ($initiatorId > 0)
		{
			$ids[] = $initiatorId;
		}
		$users ??= self::loadUsers($ids);

		$rows = [];
		foreach ($approvers as $i => $userId)
		{
			$entry = $log[$userId] ?? null;
			$actor = $entry ? (int)$entry['by'] : $userId;
			$u = $users[$actor] ?? $users[$userId] ?? ['name' => 'user_' . $userId, 'position' => ''];

			if (!$entry)
			{
				$status = 'Не рассмотрено';
			}
			else
			{
				$status = $entry['d'] === 'approved' ? 'Согласовано' : 'Отправлено на доработку';
				if ($entry['c'] !== '')
				{
					$status .= "\nКомментарий: " . $entry['c'];
				}
			}

			$rows[] = [
				'n' => (string)($i + 1),
				'position' => $u['position'],
				'fio' => $u['name'],
				'status' => $status,
				'date' => $entry ? self::dateOnly($entry['t']) : '',
			];
		}

		$date = self::dateOnly((string)($in['doc_date'] ?? ''));
		if ($date === '')
		{
			$date = date('d.m.Y');
		}
		$number = trim((string)($in['doc_number'] ?? ''));
		$title = trim((string)($in['title'] ?? ''));
		if ($title === '')
		{
			$title = 'Лист согласования' . ($number !== '' ? ' № ' . $number : '') . ' от ' . $date;
		}

		$ini = $users[$initiatorId] ?? ['name' => '', 'position' => ''];

		return [
			'scalars' => [
				'title' => $title,
				'doc_number' => $number,
				'doc_date' => $date,
				'initiator' => $ini['name'],
				'initiator_position' => $ini['position'],
			],
			'header' => self::headerLines((string)($in['header_lines'] ?? '')),
			'rows' => $rows,
		];
	}

	/** @return array<int,array{u:int,by:int,d:string,t:string,c:string}> userId => запись */
	public static function decodeLog(string $json): array
	{
		$json = trim($json);
		if ($json === '')
		{
			return [];
		}
		$list = json_decode($json, true);
		if (!is_array($list))
		{
			throw new \RuntimeException('Журнал решений не разобран как JSON: ' . mb_substr($json, 0, 80));
		}

		$out = [];
		foreach ($list as $e)
		{
			if (!is_array($e) || (int)($e['u'] ?? 0) <= 0)
			{
				continue;
			}
			$u = (int)$e['u'];
			$out[$u] = [
				'u' => $u,
				'by' => (int)($e['by'] ?? 0) > 0 ? (int)$e['by'] : $u,
				'd' => ($e['d'] ?? '') === 'approved' ? 'approved' : 'rework',
				't' => (string)($e['t'] ?? ''),
				'c' => trim((string)($e['c'] ?? '')),
			];
		}

		return $out;
	}

	/**
	 * «Контрагент: ООО Ромашка» -> label «Контрагент: », value «ООО Ромашка». Пустые строки пропускаются.
	 * Пустое значение выводится как «—», число в строке «Сумма…» — с разрядами и копейками.
	 */
	public static function headerLines(string $text): array
	{
		$lines = [];
		foreach (preg_split('/\R/u', $text) ?: [] as $line)
		{
			$line = trim($line);
			if ($line === '')
			{
				continue;
			}
			$p = mb_strpos($line, ':');
			if ($p !== false && $p < 60)
			{
				$value = trim(mb_substr($line, $p + 1));
				if ($value === '')
				{
					$value = '—';
				}
				elseif (is_numeric($value) && mb_strpos($line, 'Сумма') === 0)
				{
					$value = number_format((float)$value, 2, ',', "\u{a0}");
				}
				$lines[] = [
					'label' => mb_substr($line, 0, $p + 1) . ' ',
					'value' => $value,
				];
			}
			else
			{
				$lines[] = ['label' => '', 'value' => $line];
			}
		}

		return $lines;
	}

	private static function dateOnly(string $value): string
	{
		$value = trim($value);
		if ($value === '')
		{
			return '';
		}
		if (preg_match('/^(\d{2}\.\d{2}\.\d{4})/', $value, $m))
		{
			return $m[1];
		}
		$ts = strtotime($value);

		return $ts ? date('d.m.Y', $ts) : $value;
	}

	/** @param int[] $ids @return array<int,array{name:string,position:string}> */
	private static function loadUsers(array $ids): array
	{
		$ids = array_values(array_filter(array_unique(array_map('intval', $ids))));
		if (!$ids)
		{
			return [];
		}
		$out = [];
		$res = UserTable::getList([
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

	public static function fileName(string $name, string $number): string
	{
		$name = trim($name);
		if ($name === '')
		{
			$name = 'Лист согласования' . (trim($number) !== '' ? ' ' . trim($number) : '');
		}
		$name = trim(preg_replace('~[\\\\/:*?"<>|\r\n]+~u', '_', $name) ?? '');
		if ($name === '')
		{
			$name = 'Лист согласования';
		}

		return $name . '.docx';
	}

	public static function upload(string $path, string $name, int $folderId, int $userId, string $mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'): int
	{
		$folder = \Bitrix\Disk\Folder::loadById($folderId);
		if (!$folder)
		{
			throw new \RuntimeException('Папка Диска не найдена: ' . $folderId);
		}

		$file = $folder->uploadFile(
			[
				'name' => $name,
				'tmp_name' => $path,
				'type' => $mime,
				'size' => filesize($path),
			],
			['CREATED_BY' => $userId > 0 ? $userId : 1],
			[],
			true
		);
		if (!$file)
		{
			$errors = [];
			foreach ($folder->getErrors() as $error)
			{
				$errors[] = $error->getMessage();
			}
			throw new \RuntimeException('Файл не загружен на Диск' . ($errors ? ': ' . implode('; ', $errors) : ''));
		}

		return (int)$file->getId();
	}
}
