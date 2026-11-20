<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

use Bitrix\Bizproc\FieldType;
use Bitrix\Main\Loader;

/**
 * Активити «Отправить на печать (PDF)».
 * Берёт файл (b_file / Диск), проверяет, что это PDF, и отправляет через `lp` в CUPS.
 *
 * Размещение: /local/activities/custom/luggarprintactivity/
 *
 * @property-read mixed  $FileId      ID файла(ов): одно значение, массив или строка через запятую
 * @property-read string $FileSource  bfile | disk_file | disk_attached
 * @property-read string $Printer     имя очереди CUPS (lpstat -e); пусто — принтер по умолчанию CUPS
 * @property-read int    $Copies
 * @property-read string $Sides       one-sided | two-sided-long-edge | two-sided-short-edge
 * @property-read string $JobTitle    заголовок задания в очереди CUPS
 * @property-read string $StopOnError Y — при ошибке остановить БП, N — продолжить
 *
 * @property string $Printed   Y/N (возвращаемое)
 * @property string $JobId     ID заданий CUPS через запятую (возвращаемое)
 * @property string $ErrorText текст ошибки (возвращаемое)
 */
class CBPLuggarPrintActivity extends CBPActivity
{
	private const LP_BINARY = '/usr/bin/lp';
	private const LPSTAT_BINARY = '/usr/bin/lpstat';
	private const MAX_COPIES = 20;
	private const SIDES = [
		'one-sided' => 'Односторонняя',
		'two-sided-long-edge' => 'Двусторонняя (переплёт по длинному краю)',
		'two-sided-short-edge' => 'Двусторонняя (переплёт по короткому краю)',
	];
	private const SOURCES = [
		'bfile' => 'Файл (ID из b_file — свойство «Файл» списка/инфоблока)',
		'disk_file' => 'Файл Диска (ID объекта Диска)',
		'disk_attached' => 'Вложение Диска (ID прикрепления, поле «Файл (Диск)»)',
	];

	public function __construct($name)
	{
		parent::__construct($name);

		$this->arProperties = [
			'Title' => '',
			'FileId' => null,
			'FileSource' => 'bfile',
			'Printer' => '',
			'Copies' => 1,
			'Sides' => 'one-sided',
			'JobTitle' => '',
			'StopOnError' => 'N',

			// возвращаемые значения
			'Printed' => 'N',
			'JobId' => '',
			'ErrorText' => '',
		];

		$this->SetPropertiesTypes([
			'Printed' => ['Type' => FieldType::BOOL],
			'JobId' => ['Type' => FieldType::STRING],
			'ErrorText' => ['Type' => FieldType::STRING],
		]);
	}

	protected function ReInitialize()
	{
		parent::ReInitialize();
		$this->Printed = 'N';
		$this->JobId = '';
		$this->ErrorText = '';
	}

	public function Execute()
	{
		$this->Printed = 'N';
		$this->JobId = '';
		$this->ErrorText = '';

		try
		{
			$printer = $this->getPrinterName();
			self::assertPrinterReady($printer);
			$copies = max(1, min(self::MAX_COPIES, (int)$this->Copies));
			$sides = array_key_exists((string)$this->Sides, self::SIDES) ? (string)$this->Sides : 'one-sided';
			$title = trim((string)$this->JobTitle);

			$fileIds = $this->getFileIds();
			if (!$fileIds)
			{
				throw new \RuntimeException('Не передан ни один файл для печати');
			}

			$jobs = [];
			foreach ($fileIds as $rawId)
			{
				[$path, $name] = $this->resolveFile($rawId);
				$this->assertPdf($path, $name);
				$jobs[] = $this->sendToPrinter($path, $printer, $copies, $sides, $title !== '' ? $title : $name);
			}

			$this->JobId = implode(', ', $jobs);
			$this->Printed = 'Y';
			$this->WriteToTrackingService(sprintf(
				'Отправлено на печать: принтер %s, копий %d, задания: %s',
				$printer !== '' ? $printer : '(по умолчанию)', $copies, $this->JobId
			));
		}
		catch (\Throwable $e)
		{
			$this->ErrorText = $e->getMessage();
			$this->WriteToTrackingService('Ошибка печати: ' . $e->getMessage(), 0, CBPTrackingType::Error);

			if ($this->StopOnError === 'Y')
			{
				throw $e;
			}
		}

		return CBPActivityExecutionStatus::Closed;
	}

	/* ---------- логика печати ---------- */

	private function getPrinterName(): string
	{
		$printer = trim((string)$this->Printer);
		if ($printer === '')
		{
			return ''; // принтер по умолчанию CUPS
		}
		if (!preg_match('/^[A-Za-z0-9_.\-]{1,127}$/', $printer))
		{
			throw new \RuntimeException('Недопустимое имя принтера: ' . $printer);
		}

		return $printer;
	}

	/**
	 * @return string[]
	 */
	private function getFileIds(): array
	{
		$value = $this->FileId;
		$values = is_array($value)
			? \CBPHelper::MakeArrayFlat($value)
			: preg_split('/[\s,;]+/', (string)$value);

		$ids = [];
		foreach ($values as $v)
		{
			$v = trim((string)$v);
			if ($v !== '')
			{
				$ids[] = $v;
			}
		}

		return array_values(array_unique($ids));
	}

	/**
	 * @return array{0: string, 1: string} [путь к файлу на диске, имя файла]
	 */
	private function resolveFile(string $rawId): array
	{
		$source = (string)$this->FileSource;
		$fileName = '';

		if ($source === 'disk_file' || $source === 'disk_attached')
		{
			if (!Loader::includeModule('disk'))
			{
				throw new \RuntimeException('Модуль «Диск» не установлен');
			}

			// Значение вида "n123" — это ID файла Диска (ещё не прикреплённого)
			$isDiskFileId = $source === 'disk_file' || strncmp($rawId, 'n', 1) === 0;
			$id = (int)ltrim($rawId, 'n');

			if ($isDiskFileId)
			{
				$diskFile = \Bitrix\Disk\File::loadById($id);
			}
			else
			{
				$attached = \Bitrix\Disk\AttachedObject::loadById($id, ['OBJECT']);
				$diskFile = $attached ? $attached->getFile() : null;
			}

			if (!$diskFile)
			{
				throw new \RuntimeException('Файл Диска не найден: ' . $rawId);
			}

			$bFileId = (int)$diskFile->getFileId();
			$fileName = (string)$diskFile->getName();
		}
		else
		{
			$bFileId = (int)$rawId;
		}

		if ($bFileId <= 0)
		{
			throw new \RuntimeException('Некорректный ID файла: ' . $rawId);
		}

		// MakeFileArray отдаёт локальный путь (для облачного хранилища — скачивает во временный файл)
		$file = \CFile::MakeFileArray($bFileId);
		if (!$file || empty($file['tmp_name']) || !is_readable($file['tmp_name']))
		{
			throw new \RuntimeException('Файл не найден или недоступен для чтения: b_file ID ' . $bFileId);
		}

		if ($fileName === '')
		{
			$fileName = (string)($file['name'] ?? ('file-' . $bFileId));
		}

		return [$file['tmp_name'], $fileName];
	}

	private function assertPdf(string $path, string $name): void
	{
		$fh = fopen($path, 'rb');
		$head = $fh ? fread($fh, 5) : '';
		if ($fh)
		{
			fclose($fh);
		}

		if ($head !== '%PDF-')
		{
			throw new \RuntimeException('Файл «' . $name . '» не является PDF');
		}
	}

	private function sendToPrinter(string $path, string $printer, int $copies, string $sides, string $title): string
	{
		$cmd = [self::LP_BINARY];
		if ($printer !== '')
		{
			$cmd[] = '-d';
			$cmd[] = $printer;
		}
		array_push(
			$cmd,
			'-n', (string)$copies,
			'-o', 'sides=' . $sides,
			'-o', 'media=A4',
			'-t', mb_substr($title, 0, 100),
			'--',
			$path
		);

		[$exitCode, $stdout, $stderr] = self::runCommand($cmd);

		if ($exitCode !== 0)
		{
			$message = trim($stderr !== '' ? $stderr : $stdout);
			throw new \RuntimeException('lp вернул код ' . $exitCode . ($message !== '' ? ': ' . $message : ''));
		}

		// Ответ lp: "request id is hp428-12 (1 file(s))"
		if (preg_match('/request id is (\S+)/', $stdout, $m))
		{
			return $m[1];
		}

		return trim($stdout);
	}

	/* ---------- работа с CUPS ---------- */

	/**
	 * Запуск команды без shell (аргументы массивом — экранирование не нужно).
	 *
	 * @return array{0: int, 1: string, 2: string} [код выхода, stdout, stderr]
	 */
	private static function runCommand(array $cmd): array
	{
		// Фиксируем локаль: вывод lpstat/lp на английском, описания принтеров — в UTF-8
		$env = ['LC_ALL' => 'C.UTF-8', 'LANG' => 'C.UTF-8', 'PATH' => '/usr/bin:/bin'];

		$proc = proc_open($cmd, [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, null, $env);
		if (!is_resource($proc))
		{
			throw new \RuntimeException('Не удалось запустить ' . $cmd[0] . ' (проверьте proc_open в disable_functions и SELinux)');
		}

		$stdout = (string)stream_get_contents($pipes[1]);
		$stderr = (string)stream_get_contents($pipes[2]);
		fclose($pipes[1]);
		fclose($pipes[2]);

		return [proc_close($proc), $stdout, $stderr];
	}

	/**
	 * Список очередей CUPS: [имя => «имя — описание (расположение)»].
	 * Берётся из `lpstat -l -p`, описание и расположение задаются при lpadmin (-D, -L).
	 *
	 * @return array<string, string>
	 */
	public static function getPrinters(): array
	{
		try
		{
			[$exitCode, $stdout] = self::runCommand([self::LPSTAT_BINARY, '-l', '-p']);
		}
		catch (\Throwable $e)
		{
			return [];
		}
		if ($exitCode !== 0)
		{
			return [];
		}

		$printers = [];
		$current = null;
		foreach (preg_split('/\R/u', $stdout) as $line)
		{
			if (preg_match('/^printer\s+(\S+)\s+(.*)$/u', $line, $m))
			{
				$current = $m[1];
				$printers[$current] = [
					'description' => '',
					'location' => '',
					'disabled' => stripos($m[2], 'disabled') !== false,
				];
			}
			elseif ($current !== null && preg_match('/^\s+(Description|Описание):\s*(.*)$/u', $line, $m))
			{
				$printers[$current]['description'] = trim($m[2]);
			}
			elseif ($current !== null && preg_match('/^\s+(Location|Расположение):\s*(.*)$/u', $line, $m))
			{
				$printers[$current]['location'] = trim($m[2]);
			}
		}

		$options = [];
		foreach ($printers as $name => $info)
		{
			$label = $name;
			if ($info['description'] !== '' && $info['description'] !== $name)
			{
				$label .= ' — ' . $info['description'];
			}
			if ($info['location'] !== '')
			{
				$label .= ' (' . $info['location'] . ')';
			}
			if ($info['disabled'])
			{
				$label .= ' [отключён]';
			}
			$options[$name] = $label;
		}

		return $options;
	}

	/**
	 * Проверка перед печатью: очередь существует в CUPS и не отключена.
	 */
	private static function assertPrinterReady(string $printer): void
	{
		if ($printer === '')
		{
			return; // принтер по умолчанию — проверит сам lp
		}

		[$exitCode, $stdout, $stderr] = self::runCommand([self::LPSTAT_BINARY, '-p', $printer]);
		if ($exitCode !== 0)
		{
			$available = implode(', ', array_keys(self::getPrinters()));
			throw new \RuntimeException(
				'Принтер «' . $printer . '» не найден в CUPS'
				. ($available !== '' ? '. Доступные: ' . $available : '')
			);
		}

		if (stripos($stdout, 'disabled') !== false)
		{
			throw new \RuntimeException('Принтер «' . $printer . '» отключён в CUPS (cupsenable ' . $printer . ')');
		}
	}

	/* ---------- настройки в дизайнере БП ---------- */

	private static function getDialogMap(array $currentValues = []): array
	{
		$printerOptions = ['' => '— принтер по умолчанию CUPS —'] + self::getPrinters();

		// Если в шаблоне уже выбран принтер, которого больше нет в CUPS, — не теряем значение
		$currentPrinter = $currentValues['Printer'] ?? '';
		if (is_string($currentPrinter) && $currentPrinter !== '' && !isset($printerOptions[$currentPrinter])
			&& !\CBPDocument::IsExpression($currentPrinter))
		{
			$printerOptions[$currentPrinter] = $currentPrinter . ' [не найден в CUPS]';
		}

		return [
			'FileId' => [
				'Name' => 'Файл для печати',
				'Description' => 'ID файла или выражение, напр. {=Document:PROPERTY_FILE}. Несколько — через запятую',
				'FieldName' => 'file_id',
				'Type' => FieldType::STRING,
				'Required' => true,
				'Multiple' => true,
			],
			'FileSource' => [
				'Name' => 'Источник файла',
				'FieldName' => 'file_source',
				'Type' => FieldType::SELECT,
				'Options' => self::SOURCES,
				'Default' => 'bfile',
				'Required' => true,
			],
			'Printer' => [
				'Name' => 'Принтер',
				'Description' => 'Список берётся из CUPS (lpstat). Можно подставить выражение — имя очереди из поля или переменной',
				'FieldName' => 'printer',
				'Type' => FieldType::SELECT,
				'Options' => $printerOptions,
				'Default' => '',
			],
			'Copies' => [
				'Name' => 'Количество копий',
				'FieldName' => 'copies',
				'Type' => FieldType::INT,
				'Default' => 1,
			],
			'Sides' => [
				'Name' => 'Печать',
				'FieldName' => 'sides',
				'Type' => FieldType::SELECT,
				'Options' => self::SIDES,
				'Default' => 'one-sided',
			],
			'JobTitle' => [
				'Name' => 'Название задания',
				'Description' => 'Видно в очереди принтера. По умолчанию — имя файла',
				'FieldName' => 'job_title',
				'Type' => FieldType::STRING,
			],
			'StopOnError' => [
				'Name' => 'Остановить БП при ошибке',
				'Description' => 'Если «Нет» — БП продолжится, результат смотрите в «Отправлено на печать» и «Текст ошибки»',
				'FieldName' => 'stop_on_error',
				'Type' => FieldType::BOOL,
				'Default' => 'N',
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
		$currentProperties = [];
		if (!is_array($arCurrentValues))
		{
			$activity = CBPWorkflowTemplateLoader::FindActivityByName($arWorkflowTemplate, $activityName);
			$currentProperties = is_array($activity['Properties'] ?? null) ? $activity['Properties'] : [];
		}
		$dialog->setMap(self::getDialogMap($currentProperties));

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
		$documentService = CBPRuntime::GetRuntime()->GetService('DocumentService');

		$properties = [];
		foreach (self::getDialogMap() as $propertyId => $field)
		{
			$fieldType = $documentService->getFieldTypeObject($documentType, $field);
			if (!$fieldType)
			{
				continue;
			}
			$properties[$propertyId] = $fieldType->extractValue(
				['Field' => $field['FieldName']],
				$arCurrentValues,
				$errors
			);
		}

		$errors = array_merge(
			$errors,
			self::ValidateProperties($properties, new CBPWorkflowTemplateUser(CBPWorkflowTemplateUser::CurrentUser))
		);
		if ($errors)
		{
			return false;
		}

		$currentActivity = &CBPWorkflowTemplateLoader::FindActivityByName($arWorkflowTemplate, $activityName);
		$currentActivity['Properties'] = $properties;

		return true;
	}

	public static function ValidateProperties($arTestProperties = [], CBPWorkflowTemplateUser $user = null)
	{
		$errors = [];

		$fileId = $arTestProperties['FileId'] ?? null;
		if ($fileId === null || $fileId === '' || $fileId === [])
		{
			$errors[] = ['code' => 'NotExist', 'parameter' => 'FileId', 'message' => 'Не указан файл для печати'];
		}

		$printer = $arTestProperties['Printer'] ?? '';
		if (is_string($printer) && $printer !== '' && !\CBPDocument::IsExpression($printer)
			&& !preg_match('/^[A-Za-z0-9_.\-]{1,127}$/', $printer))
		{
			$errors[] = ['code' => 'ErrorValue', 'parameter' => 'Printer', 'message' => 'Недопустимое имя принтера'];
		}

		return array_merge($errors, parent::ValidateProperties($arTestProperties, $user));
	}
}
