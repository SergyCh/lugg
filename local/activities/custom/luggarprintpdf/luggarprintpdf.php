<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

/**
 * Активити «Печать PDF на принтере (CUPS)».
 * Success = Y: CUPS принял задание (а при WaitSeconds > 0 ещё и закончил его обработку в течение этого времени).
 * Ошибки наружу не выбрасываются: Success = N и ErrorText.
 */
class CBPLuggarPrintPdf extends CBPActivity
{
	public function __construct($name)
	{
		parent::__construct($name);

		$this->arProperties = [
			'File' => '',
			'Printer' => '',
			'Copies' => 1,
			'Sides' => '',
			'JobTitle' => '',
			'WaitSeconds' => 0,
			'Success' => 'N',
			'JobId' => '',
			'PrinterUsed' => '',
			'ErrorText' => '',
		];
		$this->SetPropertiesTypes([
			'Success' => ['Type' => 'bool'],
			'JobId' => ['Type' => 'string'],
			'PrinterUsed' => ['Type' => 'string'],
			'ErrorText' => ['Type' => 'text'],
		]);
	}

	public function Execute()
	{
		$this->Success = 'N';
		$this->JobId = $this->PrinterUsed = $this->ErrorText = '';
		$loaded = false;

		try
		{
			$loaded = \Bitrix\Main\Loader::includeModule('luggar.docgen');
			if (!$loaded)
			{
				throw new \RuntimeException('Модуль luggar.docgen не установлен или не подключается');
			}

			$printer = trim((string)(is_array($this->Printer) ? reset($this->Printer) : $this->Printer));
			if ($printer === '')
			{
				throw new \RuntimeException('Не выбран принтер');
			}
			$this->PrinterUsed = $printer;

			$path = self::resolveFile($this->File);
			if (!\Luggar\DocGen\Printing\CupsPrinter::isPdf($path))
			{
				throw new \RuntimeException('Файл не является PDF');
			}

			$job = \Luggar\DocGen\Printing\CupsPrinter::submit(
				$path,
				$printer,
				(int)$this->Copies,
				trim((string)$this->Sides),
				trim((string)$this->JobTitle)
			);
			if (!$job['ok'])
			{
				throw new \RuntimeException($job['error']);
			}
			$this->JobId = $job['job'];

			$wait = (int)$this->WaitSeconds;
			if ($wait > 0)
			{
				$state = \Luggar\DocGen\Printing\CupsPrinter::waitForJob($job['job'], $printer, min($wait, 600));
				if (!$state['done'])
				{
					throw new \RuntimeException($state['error']);
				}
			}
			$this->Success = 'Y';
		}
		catch (\Throwable $e)
		{
			if ($loaded)
			{
				\Luggar\DocGen\Support\Logger::exception($e, 'print pdf failed');
			}
			$this->ErrorText = $e->getMessage();
		}

		$this->WriteToTrackingService(
			$this->Success === 'Y'
				? 'Печать: задание ' . $this->JobId . ' отправлено на ' . $this->PrinterUsed
				: 'Печать не выполнена: ' . $this->ErrorText
		);

		return CBPActivityExecutionStatus::Closed;
	}

	/**
	 * Только ID файла (b_file) или объекта Диска («n123»). Прямые пути к файлам сервера не принимаются:
	 * значение приходит из переменных процесса, и иначе можно было бы напечатать любой файл сервера.
	 */
	private static function resolveFile($value): string
	{
		if (is_array($value))
		{
			$value = reset($value);
		}
		$value = trim((string)$value);
		if ($value === '' || !preg_match('/^[nN]?\d+$/', $value))
		{
			throw new \RuntimeException('Укажите файл: ID файла или объекта Диска');
		}

		return \Luggar\DocGen\Positions\FileResolver::path($value);
	}

	public static function ValidateProperties($arTestProperties = [], ?CBPWorkflowTemplateUser $user = null)
	{
		$errors = [];
		if (trim((string)($arTestProperties['File'] ?? '')) === '')
		{
			$errors[] = ['code' => 'NotExist', 'parameter' => 'File', 'message' => 'Укажите файл PDF.'];
		}
		$printer = trim((string)($arTestProperties['Printer'] ?? ''));
		if ($printer === '')
		{
			$errors[] = ['code' => 'NotExist', 'parameter' => 'Printer', 'message' => 'Выберите принтер.'];
		}
		elseif (strpos($printer, '{=') === false && !self::validPrinterName($printer))
		{
			$errors[] = ['code' => 'NotValid', 'parameter' => 'Printer', 'message' => 'Недопустимое имя принтера.'];
		}
		$copies = trim((string)($arTestProperties['Copies'] ?? ''));
		if ($copies !== '' && strpos($copies, '{=') === false && !preg_match('/^\d{1,2}$/', $copies))
		{
			$errors[] = ['code' => 'NotValid', 'parameter' => 'Copies', 'message' => 'Число копий: от 1 до 99.'];
		}
		$sides = trim((string)($arTestProperties['Sides'] ?? ''));
		if ($sides !== '' && !isset(self::sidesList()[$sides]))
		{
			$errors[] = ['code' => 'NotValid', 'parameter' => 'Sides', 'message' => 'Недопустимый режим печати.'];
		}

		return array_merge($errors, parent::ValidateProperties($arTestProperties, $user));
	}

	/** Режимы сторонности. Дублирует CupsPrinter::SIDES, чтобы окно настроек работало и без файлов модуля. */
	private static function sidesList(): array
	{
		return [
			'' => 'Как настроено на принтере',
			'one-sided' => 'Односторонняя печать',
			'two-sided-long-edge' => 'Двусторонняя (переплёт по длинной стороне)',
			'two-sided-short-edge' => 'Двусторонняя (переплёт по короткой стороне)',
		];
	}

	private static function validPrinterName(string $name): bool
	{
		return (bool)preg_match('/^[A-Za-z0-9][A-Za-z0-9._@-]{0,126}$/', $name);
	}

	private static function propertyMap(): array
	{
		return [
			'file' => 'File',
			'printer' => 'Printer',
			'copies' => 'Copies',
			'sides' => 'Sides',
			'job_title' => 'JobTitle',
			'wait_seconds' => 'WaitSeconds',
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

		// список принтеров CUPS; если получить его не удалось, диалог остаётся рабочим (ввод вручную)
		$printers = [];
		$printersError = '';
		try
		{
			if (!\Bitrix\Main\Loader::includeModule('luggar.docgen'))
			{
				$printersError = 'Модуль luggar.docgen не подключается';
			}
			elseif (!class_exists('\\Luggar\\DocGen\\Printing\\CupsPrinter'))
			{
				$printersError = 'В модуле нет файла lib/printing/cupsprinter.php';
			}
			else
			{
				$printers = \Luggar\DocGen\Printing\CupsPrinter::listPrinters();
			}
		}
		catch (\Throwable $e)
		{
			$printersError = $e->getMessage();
		}

		return $runtime->ExecuteResourceFile(__FILE__, 'properties_dialog.php', [
			'arCurrentValues' => $arCurrentValues,
			'formName' => $formName,
			'printers' => $printers,
			'printersError' => $printersError,
			'sides' => self::sidesList(),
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
		$arErrors = [];
		$properties = [];
		foreach (self::propertyMap() as $key => $property)
		{
			$properties[$property] = trim((string)($arCurrentValues[$key] ?? ''));
		}
		// выбранный из списка принтер, если вручную ничего не введено
		if ($properties['Printer'] === '')
		{
			$properties['Printer'] = trim((string)($arCurrentValues['printer_select'] ?? ''));
		}
		if ($properties['Copies'] === '')
		{
			$properties['Copies'] = '1';
		}
		if ($properties['WaitSeconds'] === '')
		{
			$properties['WaitSeconds'] = '0';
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
