<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

/**
 * Активность «Список присутствовавших (Word)».
 *
 * Заполняет шаблон .docx: метки {{Заголовок}}, {{Дата}}, {{Секретарь}} и строку-образец
 * таблицы с метками {{Должность}}, {{ФИО}}, {{Статус}}; результат кладёт в папку Диска.
 * Сначала идут подписавшие, затем не подписавшие, внутри групп порядок как в поле участников.
 * По умолчанию результат переводится в PDF через LibreOffice (soffice) на сервере;
 * если перевести не удалось, на Диск кладётся Word, а причина пишется в журнал и в ErrorText.
 * Не зависит от классов модуля: нужны ZipArchive, модуль «Диск» и, для PDF, LibreOffice.
 */
class CBPLuggarAttendeesList extends CBPActivity
{
	const DEFAULT_TEMPLATE = '/local/modules/luggar.docgen/templates/attendees_list.docx';
	const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
	const PDF_MIME = 'application/pdf';
	const CONVERT_TIMEOUT = 120;

	public function __construct($name)
	{
		parent::__construct($name);
		$this->arProperties = [
			'Title' => '',
			'Participants' => null,
			'Signed' => null,
			'AlwaysSigned' => null,
			'DocTitle' => '',
			'DocDate' => '',
			'SecretaryLine' => '',
			'SignedText' => 'Подписан',
			'NotSignedText' => 'Не подписан',
			'DiskFolderId' => '',
			'FileNameText' => '',
			'TemplatePath' => '',
			'OutputFormat' => 'pdf',
			'SofficePath' => '',
			'CreatedBy' => null,

			'ObjectId' => 0,
			'FileName' => '',
			'RowsCount' => 0,
			'ErrorText' => '',
		];

		$this->SetPropertiesTypes([
			'ObjectId' => ['Type' => 'int'],
			'FileName' => ['Type' => 'string'],
			'RowsCount' => ['Type' => 'int'],
			'ErrorText' => ['Type' => 'string'],
		]);
	}

	public function ReInitialize()
	{
		parent::ReInitialize();
		$this->ObjectId = 0;
		$this->FileName = '';
		$this->RowsCount = 0;
		$this->ErrorText = '';
	}

	public function Execute()
	{
		try
		{
			$this->run();
		}
		catch (\Throwable $e)
		{
			$this->ErrorText = $e->getMessage();
			$this->WriteToTrackingService(
				'Список присутствовавших не сформирован: ' . $e->getMessage(),
				0,
				CBPTrackingType::Error
			);
		}

		return CBPActivityExecutionStatus::Closed;
	}

	protected function run()
	{
		$documentId = $this->GetDocumentId();

		$participantIds = self::extractUserIds($this->Participants, $documentId);
		if (!$participantIds)
		{
			throw new \RuntimeException('не указаны участники');
		}
		$signedIds = array_merge(
			self::extractUserIds($this->Signed, $documentId),
			self::extractUserIds($this->AlwaysSigned, $documentId)
		);

		$rows = self::buildRows(
			$participantIds,
			$signedIds,
			self::loadUsers($participantIds),
			(string)$this->SignedText !== '' ? (string)$this->SignedText : 'Подписан',
			(string)$this->NotSignedText !== '' ? (string)$this->NotSignedText : 'Не подписан'
		);

		$date = self::formatDate($this->DocDate);
		$labels = [
			'Заголовок' => self::toText($this->DocTitle),
			'Дата' => $date,
			'Секретарь' => self::toText($this->SecretaryLine),
		];

		$templatePath = trim((string)$this->TemplatePath);
		if ($templatePath === '')
		{
			$templatePath = self::DEFAULT_TEMPLATE;
		}
		$templateAbs = $_SERVER['DOCUMENT_ROOT'] . $templatePath;
		if (!is_file($templateAbs))
		{
			throw new \RuntimeException('не найден шаблон ' . $templatePath);
		}

		$tmpPath = CTempFile::GetFileName('attendees_' . uniqid('', true) . '.docx');
		CheckDirPath($tmpPath);
		self::fillDocx($templateAbs, $tmpPath, $labels, $rows);

		$resultPath = $tmpPath;
		$extension = 'docx';
		if (mb_strtolower(trim((string)$this->OutputFormat)) !== 'docx')
		{
			try
			{
				$resultPath = self::convertToPdf($tmpPath, trim((string)$this->SofficePath));
				$extension = 'pdf';
			}
			catch (\Throwable $e)
			{
				$this->ErrorText = 'PDF не сформирован, сохранён Word: ' . $e->getMessage();
				$this->WriteToTrackingService($this->ErrorText, 0, CBPTrackingType::Error);
			}
		}

		$fileName = self::makeFileName(self::toText($this->FileNameText), $labels['Заголовок'], $date, $extension);

		$createdBy = self::extractUserIds($this->CreatedBy, $documentId);
		$fileId = self::uploadToDisk(
			$resultPath,
			$fileName,
			$extension === 'pdf' ? self::PDF_MIME : self::DOCX_MIME,
			(int)$this->DiskFolderId,
			$createdBy ? (int)$createdBy[0] : 1
		);
		@unlink($tmpPath);
		if ($resultPath !== $tmpPath)
		{
			@unlink($resultPath);
		}

		$this->ObjectId = $fileId;
		$this->FileName = $fileName;
		$this->RowsCount = count($rows);
	}

	// ---------- данные ----------

	protected static function extractUserIds($value, $documentId)
	{
		if ($value === null || $value === '' || $value === [])
		{
			return [];
		}

		return array_values(array_unique(array_map('intval', (array)CBPHelper::ExtractUsers($value, $documentId, false))));
	}

	protected static function loadUsers(array $ids)
	{
		$users = [];
		$result = \Bitrix\Main\UserTable::getList([
			'filter' => ['@ID' => $ids],
			'select' => ['ID', 'NAME', 'LAST_NAME', 'SECOND_NAME', 'WORK_POSITION'],
		]);
		while ($row = $result->fetch())
		{
			$users[(int)$row['ID']] = $row;
		}

		return $users;
	}

	/**
	 * Строки таблицы: сначала подписавшие, затем не подписавшие.
	 * @return array[] [['Должность' => ..., 'ФИО' => ..., 'Статус' => ...], ...]
	 */
	public static function buildRows(array $participantIds, array $signedIds, array $users, $signedText, $notSignedText)
	{
		$signed = [];
		$notSigned = [];
		foreach (array_values(array_unique(array_map('intval', $participantIds))) as $id)
		{
			if ($id <= 0)
			{
				continue;
			}
			$user = isset($users[$id]) ? $users[$id] : [];
			$fio = trim(preg_replace('/\s+/u', ' ', implode(' ', [
				isset($user['LAST_NAME']) ? $user['LAST_NAME'] : '',
				isset($user['NAME']) ? $user['NAME'] : '',
				isset($user['SECOND_NAME']) ? $user['SECOND_NAME'] : '',
			])));
			$isSigned = in_array($id, $signedIds, false);
			$row = [
				'Должность' => isset($user['WORK_POSITION']) ? trim((string)$user['WORK_POSITION']) : '',
				'ФИО' => $fio !== '' ? $fio : 'Пользователь ' . $id,
				'Статус' => $isSigned ? $signedText : $notSignedText,
			];
			if ($isSigned)
			{
				$signed[] = $row;
			}
			else
			{
				$notSigned[] = $row;
			}
		}

		return array_merge($signed, $notSigned);
	}

	protected static function toText($value)
	{
		if (is_array($value))
		{
			$value = implode(', ', array_filter(array_map('strval', $value), 'strlen'));
		}

		return trim((string)$value, "\r\n");
	}

	/** Дата без времени, ДД.ММ.ГГГГ; непонятное значение возвращается как есть. */
	public static function formatDate($value)
	{
		if (is_array($value))
		{
			$value = reset($value);
		}
		if (is_object($value) && method_exists($value, 'format'))
		{
			return $value->format('d.m.Y');
		}
		$value = trim((string)$value);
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

	public static function makeFileName($mask, $title, $date, $extension = 'docx')
	{
		$name = $mask !== '' ? $mask : trim($title . ' ' . $date);
		$name = preg_replace('/\.(docx|pdf)$/iu', '', $name);
		$name = trim(preg_replace('/\s+/u', ' ', preg_replace('#[\\\\/:*?"<>|\r\n\t]+#u', ' ', $name)), " .");
		if ($name === '')
		{
			$name = 'Список присутствовавших';
		}
		if (function_exists('mb_substr'))
		{
			$name = mb_substr($name, 0, 150);
		}

		return $name . '.' . $extension;
	}

	// ---------- заполнение шаблона ----------

	/**
	 * @param string $templateAbs путь к шаблону .docx
	 * @param string $outPath куда записать результат
	 * @param array $labels метки вне таблицы: имя => значение
	 * @param array[] $rows строки таблицы
	 */
	public static function fillDocx($templateAbs, $outPath, array $labels, array $rows)
	{
		if (!class_exists('ZipArchive'))
		{
			throw new \RuntimeException('на сервере нет расширения zip (ZipArchive)');
		}
		if (!@copy($templateAbs, $outPath))
		{
			throw new \RuntimeException('не удалось скопировать шаблон во временный файл');
		}

		$zip = new \ZipArchive();
		if ($zip->open($outPath) !== true)
		{
			throw new \RuntimeException('шаблон не открывается как .docx');
		}
		$xml = $zip->getFromName('word/document.xml');
		if ($xml === false)
		{
			$zip->close();
			throw new \RuntimeException('в шаблоне нет word/document.xml');
		}

		$xml = self::fillXml($xml, $labels, $rows);

		$zip->addFromString('word/document.xml', $xml);
		$zip->close();
	}

	public static function fillXml($xml, array $labels, array $rows)
	{
		$marker = '{{ФИО}}';
		$pos = strpos($xml, $marker);
		if ($pos === false)
		{
			throw new \RuntimeException('в шаблоне нет строки-образца с меткой ' . $marker);
		}

		// границы строки-образца: ближайший <w:tr> или <w:tr ...> слева и </w:tr> справа
		$start = false;
		$offset = $pos;
		while ($offset > 0)
		{
			$candidate = strrpos(substr($xml, 0, $offset), '<w:tr');
			if ($candidate === false)
			{
				break;
			}
			$next = substr($xml, $candidate + 5, 1);
			if ($next === '>' || $next === ' ')
			{
				$start = $candidate;
				break;
			}
			$offset = $candidate;
		}
		$end = strpos($xml, '</w:tr>', $pos);
		if ($start === false || $end === false)
		{
			throw new \RuntimeException('метка ' . $marker . ' должна стоять в строке таблицы');
		}
		$end += strlen('</w:tr>');

		$sample = substr($xml, $start, $end - $start);
		$filled = '';
		foreach ($rows as $row)
		{
			$filled .= self::replaceLabels($sample, $row);
		}

		$head = self::replaceLabels(substr($xml, 0, $start), $labels);
		$tail = self::replaceLabels(substr($xml, $end), $labels);

		return $head . $filled . $tail;
	}

	protected static function replaceLabels($xml, array $values)
	{
		$replace = [];
		foreach ($values as $name => $value)
		{
			$replace['{{' . $name . '}}'] = htmlspecialchars((string)$value, ENT_XML1 | ENT_QUOTES, 'UTF-8');
		}

		return strtr($xml, $replace);
	}

	// ---------- PDF ----------

	/**
	 * Переводит .docx в PDF через LibreOffice. Возвращает путь к PDF рядом с исходным файлом.
	 * @param string $docxPath
	 * @param string $binary путь к soffice; пусто: поиск в стандартных местах
	 */
	public static function convertToPdf($docxPath, $binary = '')
	{
		if (!function_exists('exec') || in_array('exec', array_map('trim', explode(',', (string)ini_get('disable_functions'))), true))
		{
			throw new \RuntimeException('в PHP отключена функция exec');
		}
		$binary = self::findSoffice($binary);
		$dir = dirname($docxPath);
		$profile = $dir . '/lo_profile_' . uniqid('', true);

		@mkdir($profile, 0700, true);

		$command = 'HOME=' . escapeshellarg($profile) . ' ';
		if (is_executable('/usr/bin/timeout'))
		{
			$command .= '/usr/bin/timeout ' . self::CONVERT_TIMEOUT . ' ';
		}
		$command .= escapeshellarg($binary)
			. ' ' . escapeshellarg('-env:UserInstallation=file://' . $profile)
			. ' --headless --norestore --nolockcheck --convert-to pdf'
			. ' --outdir ' . escapeshellarg($dir)
			. ' ' . escapeshellarg($docxPath) . ' 2>&1';

		$output = [];
		$code = 0;
		exec($command, $output, $code);
		self::removeDir($profile);

		$pdfPath = preg_replace('/\.docx$/i', '', $docxPath) . '.pdf';
		if (!is_file($pdfPath) || filesize($pdfPath) === 0)
		{
			$tail = trim(implode(' ', array_slice($output, -3)));
			throw new \RuntimeException('LibreOffice не создал PDF (код ' . $code . ($tail !== '' ? ': ' . $tail : '') . ')');
		}

		return $pdfPath;
	}

	protected static function findSoffice($binary)
	{
		$candidates = $binary !== '' ? [$binary] : array_merge(
			['/usr/bin/soffice', '/usr/bin/libreoffice', '/usr/local/bin/soffice', '/usr/lib64/libreoffice/program/soffice', '/usr/lib/libreoffice/program/soffice'],
			(array)glob('/opt/libreoffice*/program/soffice')
		);
		foreach ($candidates as $candidate)
		{
			if ($candidate && is_executable($candidate))
			{
				return $candidate;
			}
		}
		throw new \RuntimeException($binary !== '' ? 'не найден ' . $binary : 'не найден LibreOffice (soffice), укажите путь в настройках действия');
	}

	protected static function removeDir($dir)
	{
		if (!is_dir($dir) || is_link($dir))
		{
			return;
		}
		foreach ((array)scandir($dir) as $item)
		{
			if ($item === '.' || $item === '..')
			{
				continue;
			}
			$path = $dir . '/' . $item;
			if (is_dir($path) && !is_link($path))
			{
				self::removeDir($path);
			}
			else
			{
				@unlink($path);
			}
		}
		@rmdir($dir);
	}

	// ---------- Диск ----------

	protected static function uploadToDisk($path, $fileName, $mimeType, $folderId, $userId)
	{
		if (!\Bitrix\Main\Loader::includeModule('disk'))
		{
			throw new \RuntimeException('не установлен модуль «Диск»');
		}
		if ($folderId <= 0)
		{
			throw new \RuntimeException('не указана папка Диска');
		}
		$folder = \Bitrix\Disk\Folder::loadById($folderId);
		if (!$folder)
		{
			throw new \RuntimeException('не найдена папка Диска ' . $folderId);
		}

		$fileArray = \CFile::MakeFileArray($path);
		if (!$fileArray)
		{
			throw new \RuntimeException('не удалось прочитать временный файл');
		}
		$fileArray['name'] = $fileName;
		$fileArray['type'] = $mimeType;

		$file = $folder->uploadFile($fileArray, ['NAME' => $fileName, 'CREATED_BY' => $userId], [], true);
		if (!$file)
		{
			$messages = [];
			foreach ($folder->getErrors() as $error)
			{
				$messages[] = $error->getMessage();
			}
			throw new \RuntimeException('файл не загружен на Диск: ' . implode('; ', $messages));
		}

		return (int)$file->getId();
	}

	// ---------- настройки в конструкторе ----------

	protected static function getPropertiesMap(array $documentType, array $context = []): array
	{
		return [
			'Participants' => [
				'Name' => 'Участники (все строки списка)',
				'FieldName' => 'participants',
				'Type' => 'user',
				'Multiple' => true,
				'Required' => true,
			],
			'Signed' => [
				'Name' => 'Подписали',
				'FieldName' => 'signed',
				'Type' => 'user',
				'Multiple' => true,
			],
			'AlwaysSigned' => [
				'Name' => 'Всегда «Подписан» (если есть среди участников)',
				'FieldName' => 'always_signed',
				'Type' => 'user',
				'Multiple' => true,
			],
			'DocTitle' => [
				'Name' => 'Заголовок документа',
				'FieldName' => 'doc_title',
				'Type' => 'string',
			],
			'DocDate' => [
				'Name' => 'Дата совещания',
				'FieldName' => 'doc_date',
				'Type' => 'string',
			],
			'SecretaryLine' => [
				'Name' => 'Строка секретаря',
				'FieldName' => 'secretary_line',
				'Type' => 'string',
			],
			'SignedText' => [
				'Name' => 'Текст статуса «подписал»',
				'FieldName' => 'signed_text',
				'Type' => 'string',
				'Default' => 'Подписан',
			],
			'NotSignedText' => [
				'Name' => 'Текст статуса «не подписал»',
				'FieldName' => 'not_signed_text',
				'Type' => 'string',
				'Default' => 'Не подписан',
			],
			'DiskFolderId' => [
				'Name' => 'ID папки Диска',
				'FieldName' => 'disk_folder_id',
				'Type' => 'string',
				'Required' => true,
			],
			'FileNameText' => [
				'Name' => 'Имя файла (пусто: заголовок и дата)',
				'FieldName' => 'file_name_text',
				'Type' => 'string',
			],
			'TemplatePath' => [
				'Name' => 'Путь к шаблону от корня сайта (пусто: шаблон модуля)',
				'FieldName' => 'template_path',
				'Type' => 'string',
			],
			'OutputFormat' => [
				'Name' => 'Формат файла',
				'FieldName' => 'output_format',
				'Type' => 'select',
				'Options' => ['pdf' => 'PDF', 'docx' => 'Word'],
				'Default' => 'pdf',
			],
			'SofficePath' => [
				'Name' => 'Путь к soffice для PDF (пусто: автопоиск)',
				'FieldName' => 'soffice_path',
				'Type' => 'string',
			],
			'CreatedBy' => [
				'Name' => 'Автор файла на Диске',
				'FieldName' => 'created_by',
				'Type' => 'user',
			],
		];
	}

	public static function GetPropertiesDialog(
		$documentType,
		$activityName,
		$arWorkflowTemplate,
		$arWorkflowParameters,
		$arWorkflowVariables,
		$arCurrentValues = null,
		$formName = '',
		$popupWindow = null,
		$siteId = ''
	)
	{
		$dialog = new \Bitrix\Bizproc\Activity\PropertiesDialog(__FILE__, [
			'documentType' => $documentType,
			'activityName' => $activityName,
			'workflowTemplate' => $arWorkflowTemplate,
			'workflowParameters' => $arWorkflowParameters,
			'workflowVariables' => $arWorkflowVariables,
			'currentValues' => $arCurrentValues,
			'formName' => $formName,
			'siteId' => $siteId,
		]);
		$dialog->setMap(static::getPropertiesMap($documentType));

		return $dialog;
	}

	public static function GetPropertiesDialogValues(
		$documentType,
		$activityName,
		&$arWorkflowTemplate,
		&$arWorkflowParameters,
		&$arWorkflowVariables,
		$arCurrentValues,
		&$errors
	)
	{
		$errors = [];
		$properties = [];
		$documentService = CBPRuntime::GetRuntime(true)->GetService('DocumentService');

		foreach (static::getPropertiesMap($documentType) as $id => $property)
		{
			$value = $documentService->GetFieldInputValue(
				$documentType,
				$property,
				$property['FieldName'],
				$arCurrentValues,
				$errors
			);
			$properties[$id] = $value;
		}

		$errors = self::ValidateProperties(
			$properties,
			new CBPWorkflowTemplateUser(CBPWorkflowTemplateUser::CurrentUser)
		);
		if ($errors)
		{
			return false;
		}

		$activity = &CBPWorkflowTemplateLoader::FindActivityByName($arWorkflowTemplate, $activityName);
		$activity['Properties'] = $properties;

		return true;
	}

	public static function ValidateProperties($testProperties = [], CBPWorkflowTemplateUser $user = null)
	{
		$errors = [];
		if (empty($testProperties['Participants']))
		{
			$errors[] = [
				'code' => 'NotExist',
				'parameter' => 'Participants',
				'message' => 'Не указаны участники',
			];
		}
		if (!isset($testProperties['DiskFolderId']) || trim((string)$testProperties['DiskFolderId']) === '')
		{
			$errors[] = [
				'code' => 'NotExist',
				'parameter' => 'DiskFolderId',
				'message' => 'Не указан ID папки Диска',
			];
		}

		return array_merge($errors, parent::ValidateProperties($testProperties, $user));
	}
}
