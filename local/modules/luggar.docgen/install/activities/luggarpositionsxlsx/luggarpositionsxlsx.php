<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

/**
 * Активити «Позиции из xlsx (СЗ)». Ошибки наружу не выбрасываются: ErrorText заполняется, Count = 0.
 */
class CBPLuggarPositionsXlsx extends CBPActivity
{
	public function __construct($name)
	{
		parent::__construct($name);

		$this->arProperties = [
			'File' => '',
			'AltFile' => '',      // файл из задания «исправить файл»: если указан, читается он, а не File
			'FileField' => '',     // поле документа с файлом, в которое записать исправленный файл (необязательно)
			'Count' => 0,
			'MissingSum' => 0,
			'Total' => 0,
			'TotalText' => '',
			'ItemsJson' => '',
			'Html' => '',
			'Bb' => '',
			'ErrorText' => '',
			'Currency' => '',     // код валюты записки (из поля PROPERTY_VALYUTA), пусто/нет поля — RUB
			'ModeField' => 'PROPERTY_VID_TABLICY_POZICIY', // поле записки «Вид таблицы позиций»; нет поля/пусто — стандартная
			'TableMode' => '',    // standard | file_recalc | file_asis
			'WarningText' => '',  // замечания к таблице «из файла» (процесс не останавливают)
		];
		$this->SetPropertiesTypes([
			'Count' => ['Type' => 'int'],
			'MissingSum' => ['Type' => 'int'],
			'Total' => ['Type' => 'double'],
			'TotalText' => ['Type' => 'string'],
			'ItemsJson' => ['Type' => 'text'],
			'Html' => ['Type' => 'text'],
			'Bb' => ['Type' => 'text'],
			'ErrorText' => ['Type' => 'text'],
			'Currency' => ['Type' => 'string'],
			'TableMode' => ['Type' => 'string'],
			'WarningText' => ['Type' => 'text'],
		]);
	}

	/**
	 * Процессы, запущенные до обновления активности, хранят её прежний набор свойств: без новых свойств
	 * запись $this->WarningText и т.п. выбрасывает исключение. Добавляем недостающие со значениями по умолчанию.
	 */
	private function ensureProperties(): void
	{
		$defaults = [
			'Currency' => '',
			'ModeField' => 'PROPERTY_VID_TABLICY_POZICIY',
			'TableMode' => '',
			'WarningText' => '',
		];
		foreach ($defaults as $name => $value)
		{
			if (!array_key_exists($name, $this->arProperties))
			{
				$this->arProperties[$name] = $value;
			}
		}
	}

	public function Execute()
	{
		$this->ensureProperties();
		$this->Count = 0;
		$this->MissingSum = 0;
		$this->Total = 0;
		$this->TotalText = $this->ItemsJson = $this->Html = $this->Bb = $this->ErrorText = $this->WarningText = '';
		$this->TableMode = \Luggar\DocGen\Positions\TableParser::MODE_STANDARD;
		$loaded = false;

		try
		{
			$loaded = \Bitrix\Main\Loader::includeModule('luggar.docgen');
			if (!$loaded)
			{
				throw new \RuntimeException('Модуль luggar.docgen не установлен или не подключается');
			}

			$alt = $this->AltFile;
			$alt = is_array($alt) ? reset($alt) : $alt;
			$useAlt = trim((string)$alt) !== '';
			$path = \Luggar\DocGen\Positions\FileResolver::path($useAlt ? $alt : $this->File);
			if ($useAlt)
			{
				$this->WriteToTrackingService('Позиции читаются из исправленного файла, загруженного в задании: ' . $alt);
				$this->storeToDocument((string)$alt);
			}
			$currency = $this->currencyFromDocument();
			$this->Currency = $currency;
			$mode = $this->tableModeFromDocument();
			$this->TableMode = $mode;
			if ($mode !== \Luggar\DocGen\Positions\TableParser::MODE_STANDARD)
			{
				$this->executeFileTable($path, $mode, $currency);

				return $this->finish();
			}
			$parsed = \Luggar\DocGen\Positions\PositionsParser::parseFile($path);
			$plain = \Luggar\DocGen\Positions\Money::STYLE_PLAIN;
			$spaced = \Luggar\DocGen\Positions\Money::STYLE_SPACED;

			$this->Count = (int)$parsed['count'];
			$this->MissingSum = (int)$parsed['missing_sum'];
			$this->Total = (float)$parsed['total'];
			$this->TotalText = \Luggar\DocGen\Positions\PositionsTable::totalText((float)$parsed['total'], $plain, $currency);
			$this->ItemsJson = (string)json_encode($parsed['items'], JSON_UNESCAPED_UNICODE);
			$this->Html = \Luggar\DocGen\Positions\PositionsTable::html($parsed['items'], (float)$parsed['total'], (int)$parsed['missing_sum'], $spaced, $currency);
			$this->Bb = \Luggar\DocGen\Positions\PositionsTable::bb($parsed['items'], (float)$parsed['total'], (int)$parsed['missing_sum'], $spaced, $currency);
			$errors = $parsed['errors'];
			if ($errors && (int)$parsed['count'] === 0)
			{
				$errors[] = 'Если таблица нестандартная (свои столбцы), выберите в записке «Вид таблицы позиций» → «Из файла…».';
			}
			// позиции без суммы не пропускаем: предупреждение со списком строк, на согласование такой файл не уходит
			$noSum = array_values(array_filter($parsed['items'], static fn ($i) => $i['sum'] === null));
			foreach (array_slice($noSum, 0, 15) as $i)
			{
				$errors[] = 'Строка ' . $i['row'] . ' («' . mb_substr((string)$i['name'], 0, 40) . '»): не указана цена за единицу.';
			}
			if (count($noSum) > 15)
			{
				$errors[] = 'И ещё позиций без цены: ' . (count($noSum) - 15) . '.';
			}
			if ($errors)
			{
				$this->ErrorText = implode("\n", $errors);
			}
		}
		catch (\Throwable $e)
		{
			if ($loaded)
			{
				\Luggar\DocGen\Support\Logger::exception($e, 'positions xlsx failed');
			}
			$this->ErrorText = $e->getMessage();
		}

		return $this->finish();
	}

	private function finish()
	{
		$this->WriteToTrackingService(
			$this->ErrorText === ''
				? 'Позиции прочитаны (' . $this->TableMode . '): ' . $this->Count . ', без суммы ' . $this->MissingSum
				: 'Позиции: ' . $this->ErrorText
		);
		if ($this->WarningText !== '')
		{
			$this->WriteToTrackingService($this->WarningText);
		}

		return CBPActivityExecutionStatus::Closed;
	}

	/**
	 * Таблица «из файла»: все столбцы с заголовками, как в Excel. Ошибки (нет заголовков, нет строк) — в ErrorText,
	 * замечания (столбец без заголовка, расхождения сумм) — в WarningText, на согласование такая таблица уходит.
	 */
	private function executeFileTable(string $path, string $mode, string $currency): void
	{
		$t = \Luggar\DocGen\Positions\TableParser::parseFile($path, $mode, $currency);
		$this->Count = (int)$t['count'];
		$this->MissingSum = (int)$t['missing_sum'];
		$this->Total = (float)$t['total_value'];
		$this->TotalText = \Luggar\DocGen\Positions\TableRender::totalText($t['total'], $currency);
		$this->ItemsJson = \Luggar\DocGen\Positions\TableParser::toJson($t);
		$this->Html = \Luggar\DocGen\Positions\TableRender::html($t);
		$this->Bb = \Luggar\DocGen\Positions\TableRender::bb($t);
		$this->WarningText = \Luggar\DocGen\Positions\TableRender::warningsText($t['warnings']);
		if ($t['errors'])
		{
			// файл возвращается инициатору: показываем и ошибки, и замечания, чтобы исправить всё за один раз
			$this->ErrorText = implode("\n", array_merge($t['errors'], $t['warnings']));
		}
	}

	/** Вид таблицы из поля записки (список: код варианта или название). Поля нет или пусто — стандартная таблица. */
	private function tableModeFromDocument(): string
	{
		$field = trim((string)$this->ModeField);
		if ($field === '')
		{
			return \Luggar\DocGen\Positions\TableParser::MODE_STANDARD;
		}
		try
		{
			$ds = $this->workflow->GetService('DocumentService');
			$fields = $ds->GetDocumentFields($this->GetDocumentType());
			if (!isset($fields[$field]))
			{
				return \Luggar\DocGen\Positions\TableParser::MODE_STANDARD;
			}
			$doc = $ds->GetDocument($this->GetDocumentId(), $this->GetDocumentType());
			$value = $doc[$field] ?? '';
			// значение списка приходит как [XML_ID => название] или строкой (XML_ID/название): учитываем и код, и название
			if (is_array($value))
			{
				$key = (string)key($value);
				$value = $key . ' ' . (string)reset($value);
			}
			$value = (string)$value;
			$options = $fields[$field]['Options'] ?? null;
			if (is_array($options) && isset($options[trim($value)]))
			{
				$value .= ' ' . (string)$options[trim($value)];
			}

			return \Luggar\DocGen\Positions\TableParser::mode($value);
		}
		catch (\Throwable $e)
		{
			return \Luggar\DocGen\Positions\TableParser::MODE_STANDARD;
		}
	}

	/**
	 * Валюта записки из поля документа PROPERTY_VALYUTA (список или строка). Поля нет или пусто — RUB.
	 * Для поля-списка берётся название пункта, из него определяется код (USD, «Доллар США» и т.п.).
	 */
	private function currencyFromDocument(): string
	{
		$field = 'PROPERTY_VALYUTA';
		try
		{
			$ds = $this->workflow->GetService('DocumentService');
			$fields = $ds->GetDocumentFields($this->GetDocumentType());
			if (!isset($fields[$field]))
			{
				return 'RUB';
			}
			$doc = $ds->GetDocument($this->GetDocumentId(), $this->GetDocumentType());
			$value = $doc[$field] ?? '';
			if (is_array($value))
			{
				$value = reset($value);
			}
			$value = (string)$value;
			$options = $fields[$field]['Options'] ?? null;
			if (is_array($options) && isset($options[$value]))
			{
				$value = (string)$options[$value] . ' ' . $value;
			}

			return \Luggar\DocGen\Positions\Money::code($value);
		}
		catch (\Throwable $e)
		{
			return 'RUB';
		}
	}

	/** Положить исправленный файл в поле документа, чтобы он был виден в карточке (не критично, ошибки не выбрасываются). */
	private function storeToDocument(string $value): void
	{
		$field = trim((string)$this->FileField);
		$id = (int)ltrim(trim($value), 'nN');
		if ($field === '' || $id <= 0)
		{
			return;
		}
		try
		{
			$fileArray = \CFile::MakeFileArray($id);
			if (!is_array($fileArray) || empty($fileArray['tmp_name']))
			{
				return;
			}
			$documentService = $this->workflow->GetService('DocumentService');
			$documentService->UpdateDocument($this->GetDocumentId(), [$field => [$fileArray]]);
			$this->WriteToTrackingService('Исправленный файл записан в поле документа ' . $field);
		}
		catch (\Throwable $e)
		{
			$this->WriteToTrackingService('Исправленный файл не записан в поле документа: ' . $e->getMessage());
		}
	}

	public static function ValidateProperties($arTestProperties = [], ?CBPWorkflowTemplateUser $user = null)
	{
		$errors = [];
		if (trim((string)($arTestProperties['File'] ?? '')) === '')
		{
			$errors[] = ['code' => 'NotExist', 'parameter' => 'File', 'message' => 'Укажите файл xlsx (поле документа или параметр).'];
		}

		return array_merge($errors, parent::ValidateProperties($arTestProperties, $user));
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
			$arCurrentValues = [
				'file' => $arCurrentActivity['Properties']['File'] ?? '',
				'alt_file' => $arCurrentActivity['Properties']['AltFile'] ?? '',
				'file_field' => $arCurrentActivity['Properties']['FileField'] ?? '',
			];
		}

		return $runtime->ExecuteResourceFile(__FILE__, 'properties_dialog.php', [
			'arCurrentValues' => $arCurrentValues,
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
		$properties = [
			'File' => $arCurrentValues['file'] ?? '',
			'AltFile' => $arCurrentValues['alt_file'] ?? '',
			'FileField' => $arCurrentValues['file_field'] ?? '',
		];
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
