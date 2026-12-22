<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

/**
 * Активити «Разбор сканов (QR)».
 * Берёт файлы из поля текущего документа (например, элемент списка «Входящие сканы»), читает QR на каждой странице,
 * режет пачку на документы и кладёт каждый в поле документа своего процесса. Поле выбирается по метке из QR.
 * Страницы без QR сохраняются в поле «Нераспознанные» текущего документа. Ошибки наружу не выбрасываются.
 */
class CBPLuggarScanSplit extends CBPActivity
{
	public function __construct($name)
	{
		parent::__construct($name);

		$this->arProperties = [
			'FilesField' => '',     // поле текущего документа с файлами сканов (тип «Файл»)
			'FieldsMap' => '',      // строки «МЕТКА=КОД_ПОЛЯ», «*=КОД_ПОЛЯ» для остальных
			'Unreadable' => 'manual', // manual | previous
			'ManualField' => '',    // поле текущего документа для нераспознанных страниц
			'Append' => 'Y',        // множественное поле: добавлять к уже загруженным файлам
			'DiskFolderId' => '',   // папка Диска для сканов (поля «Файл (Диск)»), в том числе для нераспознанных
			'DoneCount' => 0,
			'ManualPages' => 0,
			'Report' => '',
			'ErrorText' => '',
		];
		$this->SetPropertiesTypes([
			'DoneCount' => ['Type' => 'int'],
			'ManualPages' => ['Type' => 'int'],
			'Report' => ['Type' => 'text'],
			'ErrorText' => ['Type' => 'text'],
		]);
	}

	public function Execute()
	{
		$done = 0;
		$manualPages = 0;
		$report = [];
		$errors = [];
		$loaded = false;

		try
		{
			$loaded = \Bitrix\Main\Loader::includeModule('luggar.docgen');
			if (!$loaded)
			{
				throw new \RuntimeException('Модуль luggar.docgen не установлен или не подключается');
			}
			$map = \Luggar\DocGen\Scan\ScanRouter::parseMap((string)$this->FieldsMap);
			if (!$map)
			{
				throw new \RuntimeException('Не задано ни одного поля для сканов («МЕТКА=КОД_ПОЛЯ»)');
			}

			$documentId = $this->GetDocumentId();
			$documentType = $this->GetDocumentType();
			/** @var CBPDocumentService $documentService */
			$documentService = $this->workflow->GetService('DocumentService');
			$filesField = (string)$this->FilesField;
			$document = $documentService->getDocument($documentId, $documentType, [$filesField]);

			$fileIds = [];
			$raw = $document[$filesField] ?? [];
			foreach (is_array($raw) ? $raw : [$raw] as $v)
			{
				if ((int)$v > 0)
				{
					$fileIds[] = (int)$v;
				}
			}
			if (!$fileIds)
			{
				throw new \RuntimeException('В поле ' . $filesField . ' нет файлов');
			}

			$userId = (int)\Luggar\DocGen\Settings\Settings::get('SERVICE_USER_ID');
			$reader = new \Luggar\DocGen\Scan\ScanReader();
			$unreadable = (string)$this->Unreadable === 'previous'
				? \Luggar\DocGen\Scan\ScanReader::UNREADABLE_PREVIOUS
				: \Luggar\DocGen\Scan\ScanReader::UNREADABLE_MANUAL;
			$append = (string)$this->Append !== 'N';
			$folderRaw = $this->DiskFolderId;
			$disk = ['fallback_folder' => (int)trim(is_array($folderRaw) ? (string)reset($folderRaw) : (string)$folderRaw)];

			foreach ($fileIds as $fileId)
			{
				$info = \CFile::GetFileArray($fileId);
				$name = (string)($info['ORIGINAL_NAME'] ?? ('file_' . $fileId));
				$src = \CFile::MakeFileArray($fileId);
				$work = '';
				try
				{
					if (!is_array($src) || empty($src['tmp_name']))
					{
						throw new \RuntimeException('файл не найден на сервере');
					}
					$res = $reader->split((string)$src['tmp_name'], $name, $unreadable);
					$work = $res['work'];
					$report[] = '«' . $name . '», страниц: ' . $res['pages'];
					$base = pathinfo($name, PATHINFO_FILENAME);
					$single = count($res['parts']) === 1;
					$manual = [];

					foreach ($res['parts'] as $part)
					{
						$pagesText = \Luggar\DocGen\Scan\ScanRouter::pagesText($part['pages']);
						$ext = strtolower(pathinfo($part['path'], PATHINFO_EXTENSION));
						$partName = $base . ($single ? '' : ' (стр. ' . $pagesText . ')') . '.' . $ext;

						if ($part['code'] === null)
						{
							$manual[] = $part + ['name' => $partName, 'reason' => 'нет QR-кода'];
							continue;
						}
						try
						{
							$to = \Luggar\DocGen\Scan\ScanRouter::deliver(
								$part['code'], $part['path'], $partName, $map, count($part['pages']), $append, $userId, $disk
							);
							$done++;
							$report[] = '  ✓ стр. ' . $pagesText . ' → ' . $this->docTitle($to) . ', поле ' . $to['field']
								. ($to['object_id'] > 0 ? ' (Диск: файл ' . $to['object_id'] . ' в папке ' . $to['folder_id'] . ')' : '');
						}
						catch (\Throwable $e)
						{
							$manual[] = $part + ['name' => $partName, 'reason' => $e->getMessage()];
						}
					}

					foreach ($res['foreign'] as $page => $text)
					{
						$report[] = '  ! стр. ' . $page . ': посторонний QR-код «' . mb_substr($text, 0, 40) . '»';
					}

					foreach ($manual as $m)
					{
						$manualPages += count($m['pages']);
						$line = '  ✗ стр. ' . \Luggar\DocGen\Scan\ScanRouter::pagesText($m['pages']) . ': ' . $m['reason'];
						if ((string)$this->ManualField !== '')
						{
							try
							{
								\Luggar\DocGen\Scan\ScanRouter::putFile($documentId, (string)$this->ManualField, $m['path'], $m['name'], true, $userId, ['fallback_folder' => $disk['fallback_folder']]);
								$line .= ' → сохранены в «Нераспознанные»';
							}
							catch (\Throwable $e)
							{
								$line .= ' (не сохранены: ' . $e->getMessage() . ')';
							}
						}
						$report[] = $line;
					}
				}
				catch (\Throwable $e)
				{
					$errors[] = '«' . $name . '»: ' . $e->getMessage();
					$report[] = '«' . $name . '»: ошибка: ' . $e->getMessage();
				}
				finally
				{
					if ($work !== '')
					{
						\Luggar\DocGen\Scan\ScanReader::cleanup($work);
					}
				}
			}
		}
		catch (\Throwable $e)
		{
			if ($loaded && class_exists(\Luggar\DocGen\Support\Logger::class))
			{
				\Luggar\DocGen\Support\Logger::exception($e, 'scan split failed');
			}
			$errors[] = $e->getMessage();
		}

		$this->DoneCount = $done;
		$this->ManualPages = $manualPages;
		$this->Report = implode("\n", $report);
		$this->ErrorText = implode("\n", $errors);

		$this->WriteToTrackingService(
			'Разбор сканов: документов разложено ' . $done . ', нераспознанных страниц ' . $manualPages
			. ($this->ErrorText !== '' ? '. Ошибки: ' . $this->ErrorText : '')
		);

		return CBPActivityExecutionStatus::Closed;
	}

	private function docTitle(array $to): string
	{
		$id = (string)($to['document_id'][2] ?? '');

		return ($to['document_name'] !== '' ? '«' . $to['document_name'] . '»' : 'документ') . ($id !== '' ? ' [' . $id . ']' : '');
	}

	public static function ValidateProperties($arTestProperties = [], ?CBPWorkflowTemplateUser $user = null)
	{
		$errors = [];
		if (empty($arTestProperties['FilesField']))
		{
			$errors[] = ['code' => 'NotExist', 'parameter' => 'FilesField', 'message' => 'Выберите поле с файлами сканов.'];
		}
		if (trim((string)($arTestProperties['FieldsMap'] ?? '')) === '')
		{
			$errors[] = ['code' => 'NotExist', 'parameter' => 'FieldsMap', 'message' => 'Укажите поля для сканов: строки «МЕТКА=КОД_ПОЛЯ».'];
		}
		$folder = trim((string)($arTestProperties['DiskFolderId'] ?? ''));
		if ($folder !== '' && strpos($folder, '{=') === false && !ctype_digit($folder))
		{
			$errors[] = ['code' => 'NotValid', 'parameter' => 'DiskFolderId', 'message' => 'ID папки на Диске должен быть числом.'];
		}

		return array_merge($errors, parent::ValidateProperties($arTestProperties, $user));
	}

	private static function propertyMap(): array
	{
		return [
			'files_field' => 'FilesField',
			'fields_map' => 'FieldsMap',
			'unreadable' => 'Unreadable',
			'manual_field' => 'ManualField',
			'append' => 'Append',
			'disk_folder_id' => 'DiskFolderId',
		];
	}

	public static function GetPropertiesDialog(
		$documentType,
		$activityName,
		$arWorkflowTemplate,
		$arWorkflowParameters,
		$arWorkflowVariables,
		$arCurrentValues = null,
		$formName = ''
	) {
		$runtime = CBPRuntime::GetRuntime();

		if (!is_array($arCurrentValues))
		{
			$arCurrentActivity = &CBPWorkflowTemplateLoader::FindActivityByName($arWorkflowTemplate, $activityName);
			$arCurrentValues = [];
			foreach (self::propertyMap() as $key => $property)
			{
				$arCurrentValues[$key] = $arCurrentActivity['Properties'][$property] ?? '';
			}
		}

		return $runtime->ExecuteResourceFile(__FILE__, 'properties_dialog.php', [
			'arCurrentValues' => $arCurrentValues,
			'arDocumentFields' => $runtime->GetService('DocumentService')->GetDocumentFields($documentType),
			'formName' => $formName,
		]);
	}

	public static function GetPropertiesDialogValues(
		$documentType,
		$activityName,
		&$arWorkflowTemplate,
		&$arWorkflowParameters,
		&$arWorkflowVariables,
		$arCurrentValues,
		&$arErrors
	) {
		$properties = [];
		foreach (self::propertyMap() as $key => $property)
		{
			$properties[$property] = $arCurrentValues[$key] ?? '';
		}

		$arErrors = self::ValidateProperties($properties, new CBPWorkflowTemplateUser(CBPWorkflowTemplateUser::CurrentUser));
		if (count($arErrors) > 0)
		{
			return false;
		}

		$arCurrentActivity = &CBPWorkflowTemplateLoader::FindActivityByName($arWorkflowTemplate, $activityName);
		$arCurrentActivity['Properties'] = $properties;

		return true;
	}
}
