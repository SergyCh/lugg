<?php
namespace Luggar\DocGen\Scan;

/**
 * Раскладывает распознанные части скана по процессам: файл кладётся в поле документа процесса
 * (поле типа «Файл»), после чего процессу отправляется внешнее событие для активности «Ожидание скана».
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
	 * @return array{document_id:array,document_name:string,field:string}
	 * @throws \RuntimeException
	 */
	public static function deliver(array $code, string $path, string $fileName, array $map, int $pages, bool $append, int $userId): array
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

		$name = self::putFile($documentId, $field, $path, $fileName, $append, $userId);

		// продолжить процесс, если он стоит в «Ожидании скана»; не ждёт — событие просто игнорируется
		try
		{
			$errors = [];
			\CBPDocument::SendExternalEvent($code['workflow_id'], self::EVENT, [
				'tag' => $code['tag'],
				'field' => $field,
				'file_name' => $fileName,
				'pages' => $pages,
			], $errors);
		}
		catch (\Throwable $e)
		{
			// процесс завершён или занят: файл уже в поле, этого достаточно
		}

		return ['document_id' => $documentId, 'document_name' => $name, 'field' => $field];
	}

	/**
	 * Записать файл в поле «Файл» документа (для множественного поля — добавить к имеющимся, если $append).
	 * @return string название документа (для отчёта)
	 */
	public static function putFile(array $documentId, string $field, string $path, string $fileName, bool $append, int $userId): string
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
		if (($fields[$field]['Type'] ?? '') !== 'file')
		{
			throw new \RuntimeException('поле ' . $field . ' должно быть типа «Файл»');
		}

		$file = \CFile::MakeFileArray($path, self::mime($fileName));
		if (!is_array($file))
		{
			throw new \RuntimeException('не удалось подготовить файл ' . $fileName);
		}
		$file['name'] = $fileName;

		$doc = $ds->GetDocument($documentId, $docType);
		$value = $file;
		if (!empty($fields[$field]['Multiple']))
		{
			$value = [];
			if ($append)
			{
				$old = $doc[$field] ?? [];
				foreach (is_array($old) ? $old : [$old] as $id)
				{
					if ((int)$id > 0)
					{
						$value[] = (int)$id;
					}
				}
			}
			$value[] = $file;
		}

		$ds->UpdateDocument($documentId, [$field => $value], $userId > 0 ? $userId : null);

		return trim((string)($doc['NAME'] ?? $doc['TITLE'] ?? ''));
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
