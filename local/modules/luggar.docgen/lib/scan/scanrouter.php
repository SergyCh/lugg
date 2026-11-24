<?php
namespace Luggar\DocGen\Scan;

/**
 * Раскладывает распознанные части скана по процессам: файл кладётся в поле документа процесса
 * («Файл» — сам файл; «Файл (Диск)» — файл в папку Диска процесса и ссылка в поле),
 * после чего процессу отправляется внешнее событие для активности «Ожидание скана».
 */
final class ScanRouter
{
	public const EVENT = 'LuggarScanReceived';

	/**
	 * Строки «МЕТКА=КОД_ПОЛЯ»; «*=КОД_ПОЛЯ» — для любой метки, которой нет в списке.
	 * @return array<string,string>
	 */
	public static function parseMap(string $text): array
	{
		$map = [];
		foreach (preg_split('/\R/u', $text) ?: [] as $line)
		{
			$p = mb_strpos($line, '=');
			if ($p === false)
			{
				continue;
			}
			$tag = trim(mb_substr($line, 0, $p));
			$field = trim(mb_substr($line, $p + 1));
			if ($field === '')
			{
				continue;
			}
			$map[$tag === '*' ? '*' : ScanCode::tag($tag)] = $field;
		}

		return $map;
	}

	/**
	 * @param array{workflow_id:string,tag:string} $code
	 * @param array<string,string> $map
	 * @param array{folder_field?:string,fallback_folder?:int} $disk откуда брать папку Диска для полей «Файл (Диск)»
	 * @return array{document_id:array,document_name:string,field:string,object_id:int,folder_id:int}
	 * @throws \RuntimeException
	 */
	public static function deliver(array $code, string $path, string $fileName, array $map, int $pages, bool $append, int $userId, array $disk = []): array
	{
		$state = \CBPStateService::GetWorkflowState($code['workflow_id']);
		if (!is_array($state) || empty($state['DOCUMENT_ID']) || !is_array($state['DOCUMENT_ID']))
		{
			throw new \RuntimeException('процесс ' . $code['workflow_id'] . ' не найден на портале');
		}
		$documentId = $state['DOCUMENT_ID'];

		$field = $map[$code['tag']] ?? $map['*'] ?? '';
		if ($field === '')
		{
			throw new \RuntimeException('для метки «' . $code['tag'] . '» не задано поле в настройке активности');
		}

		$put = self::putFile($documentId, $field, $path, $fileName, $append, $userId, $disk);

		// продолжить процесс, если он стоит в «Ожидании скана»; не ждёт — событие просто игнорируется
		try
		{
			$errors = [];
			\CBPDocument::SendExternalEvent($code['workflow_id'], self::EVENT, [
				'tag' => $code['tag'],
				'field' => $field,
				'file_name' => $fileName,
				'pages' => $pages,
				'object_id' => $put['object_id'],
			], $errors);
		}
		catch (\Throwable $e)
		{
			// процесс завершён или занят: файл уже в поле, этого достаточно
		}

		return ['document_id' => $documentId, 'field' => $field] + $put;
	}

	/**
	 * Записать файл в поле документа.
	 * Поле «Файл»: файл кладётся в поле. Поле «Файл (Диск)»: файл загружается в папку Диска
	 * (ID папки из поля документа $disk['folder_field'], иначе $disk['fallback_folder']), в поле пишется ссылка.
	 * Для множественного поля при $append файл добавляется к имеющимся.
	 *
	 * @param array{folder_field?:string,fallback_folder?:int} $disk
	 * @return array{document_name:string,object_id:int,folder_id:int}
	 */
	public static function putFile(array $documentId, string $field, string $path, string $fileName, bool $append, int $userId, array $disk = []): array
	{
		$runtime = \CBPRuntime::GetRuntime();
		$runtime->StartRuntime();
		/** @var \CBPDocumentService $ds */
		$ds = $runtime->GetService('DocumentService');
		$docType = $ds->GetDocumentType($documentId);
		$fields = $ds->GetDocumentFields($docType);
		if (!isset($fields[$field]))
		{
			throw new \RuntimeException('в документе нет поля ' . $field);
		}
		$type = (string)($fields[$field]['Type'] ?? '');
		$multiple = !empty($fields[$field]['Multiple']);
		$doc = $ds->GetDocument($documentId, $docType);
		$docName = trim((string)($doc['NAME'] ?? $doc['TITLE'] ?? ''));
		$by = $userId > 0 ? $userId : null;

		if ($type === 'file')
		{
			$file = \CFile::MakeFileArray($path, self::mime($fileName));
			if (!is_array($file))
			{
				throw new \RuntimeException('не удалось подготовить файл ' . $fileName);
			}
			$file['name'] = $fileName;
			$value = $file;
			if ($multiple)
			{
				$value = $append ? self::ids($doc[$field] ?? null) : [];
				$value[] = $file;
			}
			$ds->UpdateDocument($documentId, [$field => $value], $by);

			return ['document_name' => $docName, 'object_id' => 0, 'folder_id' => 0];
		}

		if ($type !== 'S:DiskFile')
		{
			throw new \RuntimeException('поле ' . $field . ' должно быть типа «Файл» или «Файл (Диск)»');
		}

		$folderId = self::folderId($doc, (string)($disk['folder_field'] ?? ''));
		if ($folderId <= 0)
		{
			$folderId = (int)($disk['fallback_folder'] ?? 0);
		}
		if ($folderId <= 0)
		{
			throw new \RuntimeException('не задана папка на Диске: поле '
				. (($disk['folder_field'] ?? '') !== '' ? $disk['folder_field'] . ' в процессе пустое' : 'с папкой не выбрано')
				. ', запасная папка не указана');
		}
		if (!\Bitrix\Main\Loader::includeModule('disk'))
		{
			throw new \RuntimeException('не подключается модуль disk');
		}
		$objectId = \Luggar\DocGen\ApprovalSheet\SheetBuilder::upload($path, $fileName, $folderId, $userId, self::mime($fileName));

		// Поле «Файл (Диск)» в разных версиях принимает новый файл как «n<ID>» или как ID: пробуем оба и проверяем результат
		$old = $doc[$field] ?? null;
		$oldValues = $multiple && $append ? self::values($old) : [];
		foreach (['n' . $objectId, $objectId] as $new)
		{
			$value = $multiple ? array_merge($oldValues, [$new]) : $new;
			$ds->UpdateDocument($documentId, [$field => $value], $by);
			$after = $ds->GetDocument($documentId, $docType);
			$afterValues = self::values($after[$field] ?? null);
			if ($afterValues && $afterValues !== self::values($old) && count($afterValues) >= count($oldValues) + 1)
			{
				return ['document_name' => $docName, 'object_id' => $objectId, 'folder_id' => $folderId];
			}
		}

		throw new \RuntimeException('файл загружен на Диск (ID ' . $objectId . '), но ссылка в поле ' . $field . ' не записалась');
	}

	/** ID папки из поля документа: число, «123», «папка 123» или массив из одного значения. */
	private static function folderId(array $doc, string $field): int
	{
		if ($field === '')
		{
			return 0;
		}
		$v = $doc[$field] ?? '';
		if (is_array($v))
		{
			$v = reset($v);
		}

		return preg_match('/\d+/', (string)$v, $m) ? (int)$m[0] : 0;
	}

	/** @return int[] */
	private static function ids($value): array
	{
		$out = [];
		foreach (is_array($value) ? $value : [$value] as $id)
		{
			if ((int)$id > 0)
			{
				$out[] = (int)$id;
			}
		}

		return $out;
	}

	/** @return array<int,string|int> непустые значения поля */
	private static function values($value): array
	{
		$out = [];
		foreach (is_array($value) ? $value : [$value] as $v)
		{
			if (is_scalar($v) && trim((string)$v) !== '' && (string)$v !== '0')
			{
				$out[] = $v;
			}
		}

		return $out;
	}

	private static function mime(string $fileName): string
	{
		switch (strtolower(pathinfo($fileName, PATHINFO_EXTENSION)))
		{
			case 'jpg':
			case 'jpeg':
				return 'image/jpeg';
			case 'png':
				return 'image/png';
			default:
				return 'application/pdf';
		}
	}

	/** [1,2,3,7,9,10] → «1–3, 7, 9–10» */
	public static function pagesText(array $pages): string
	{
		sort($pages);
		$out = [];
		$start = $prev = null;
		foreach ($pages as $p)
		{
			if ($start === null)
			{
				$start = $prev = $p;
				continue;
			}
			if ($p === $prev + 1)
			{
				$prev = $p;
				continue;
			}
			$out[] = $start === $prev ? (string)$start : $start . '–' . $prev;
			$start = $prev = $p;
		}
		if ($start !== null)
		{
			$out[] = $start === $prev ? (string)$start : $start . '–' . $prev;
		}

		return implode(', ', $out);
	}
}
