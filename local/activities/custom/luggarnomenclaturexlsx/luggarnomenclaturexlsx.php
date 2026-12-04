<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

/**
 * Активити «Номенклатура из xlsx (склад)». Ошибки наружу не выбрасываются: ErrorText заполняется, Count = 0.
 *
 * Два способа оформления:
 * - по УПД: заполнено табличное поле UpdRows (строки УПД, тип luggar_rows_upd) — файл не читается,
 *   Mode = 'upd', позиции в ItemsJson: {n, upd, qty, direction}.
 *   Запасной вариант без табличного поля: три множественных поля UpdNumbers / UpdQty / UpdDirections;
 * - по номенклатуре: иначе читается файл File, Mode = 'nomenclature', позиции: {n, row, name, unit, qty}.
 * SzVydachaBuilder сам выбирает шаблон СЗ по виду позиций.
 */
class CBPLuggarNomenclatureXlsx extends CBPActivity
{
	public function __construct($name)
	{
		parent::__construct($name);

		$this->arProperties = [
			'File' => '',
			'UpdRows' => '',
			'UpdNumbers' => '',
			'UpdQty' => '',
			'UpdDirections' => '',
			'Mode' => '',
			'Count' => 0,
			'ItemsJson' => '',
			'Text' => '',
			'Html' => '',
			'Bb' => '',
			'ErrorText' => '',
		];
		$this->SetPropertiesTypes([
			'UpdNumbers' => ['Type' => 'string', 'Multiple' => true],
			'UpdQty' => ['Type' => 'string', 'Multiple' => true],
			'UpdDirections' => ['Type' => 'string', 'Multiple' => true],
			'Mode' => ['Type' => 'string'],
			'Count' => ['Type' => 'int'],
			'ItemsJson' => ['Type' => 'text'],
			'Text' => ['Type' => 'text'],
			'Html' => ['Type' => 'text'],
			'Bb' => ['Type' => 'text'],
			'ErrorText' => ['Type' => 'text'],
		]);
	}

	public function Execute()
	{
		$this->Count = 0;
		$this->Mode = '';
		$this->ItemsJson = $this->Text = $this->Html = $this->Bb = $this->ErrorText = '';
		$loaded = false;

		try
		{
			$loaded = \Bitrix\Main\Loader::includeModule('luggar.docgen');
			if (!$loaded)
			{
				throw new \RuntimeException('Модуль luggar.docgen не установлен или не подключается');
			}

			// Строки УПД не пришли через выражение (например, другой код поля) — читаем прямо из заявки
			$updRows = $this->UpdRows;
			if (!self::hasValue($updRows) && !self::hasValue($this->UpdNumbers))
			{
				$updRows = $this->documentUpdRows();
			}

			if (self::hasValue($updRows) || self::hasValue($this->UpdNumbers))
			{
				$this->Mode = 'upd';
				$parsed = self::hasValue($updRows)
					? \Luggar\DocGen\Positions\UpdRowsParser::parseTable($updRows)
					: \Luggar\DocGen\Positions\UpdRowsParser::parse($this->UpdNumbers, $this->UpdQty, $this->UpdDirections);
				$this->Text = \Luggar\DocGen\Positions\UpdRowsParser::text($parsed['items']);
				$this->Bb = $this->Text;
				$this->Html = nl2br(htmlspecialcharsbx($this->Text));
			}
			else
			{
				$this->Mode = 'nomenclature';
				if (!self::hasValue($this->File))
				{
					throw new \RuntimeException('Не приложен файл номенклатуры и не заполнены строки УПД.');
				}
				$path = \Luggar\DocGen\Positions\FileResolver::path($this->File);
				$parsed = \Luggar\DocGen\Positions\NomenclatureParser::parseFile($path);
				$this->Text = \Luggar\DocGen\Positions\NomenclatureTable::text($parsed['items']);
				$this->Html = \Luggar\DocGen\Positions\NomenclatureTable::html($parsed['items']);
				$this->Bb = \Luggar\DocGen\Positions\NomenclatureTable::bb($parsed['items']);
			}

			$this->Count = (int)$parsed['count'];
			$this->ItemsJson = (string)json_encode($parsed['items'], JSON_UNESCAPED_UNICODE);
			if ($parsed['errors'])
			{
				$this->ErrorText = implode("\n", array_slice($parsed['errors'], 0, 20));
			}
		}
		catch (\Throwable $e)
		{
			if ($loaded)
			{
				\Luggar\DocGen\Support\Logger::exception($e, 'nomenclature xlsx failed');
			}
			$this->ErrorText = $e->getMessage();
		}

		$what = $this->Mode === 'upd' ? 'Строки УПД' : 'Номенклатура';
		$this->WriteToTrackingService(
			$this->ErrorText === ''
				? $what . ' прочитаны: строк ' . $this->Count
				: $what . ': ' . $this->ErrorText
		);

		return CBPActivityExecutionStatus::Closed;
	}

	/**
	 * Значение табличного поля строк УПД прямо из элемента списка: свойство типа luggar_rows_upd
	 * или с кодом UPD_ROWS (регистр не важен). Пусто, если документ не элемент инфоблока.
	 */
	private function documentUpdRows(): string
	{
		try
		{
			$documentId = $this->GetDocumentId();
			$elementId = (int)(is_array($documentId) ? end($documentId) : $documentId);
			if ($elementId <= 0 || !\Bitrix\Main\Loader::includeModule('iblock'))
			{
				return '';
			}
			$iblockId = (int)\CIBlockElement::GetIBlockByID($elementId);
			$res = \CIBlockElement::GetProperty($iblockId, $elementId, [], ['EMPTY' => 'N']);
			while ($p = $res->Fetch())
			{
				if ((string)$p['USER_TYPE'] === 'luggar_rows_upd' || strtoupper((string)$p['CODE']) === 'UPD_ROWS')
				{
					return is_array($p['VALUE']) ? (string)($p['VALUE']['TEXT'] ?? '') : (string)$p['VALUE'];
				}
			}
		}
		catch (\Throwable $e)
		{
		}

		return '';
	}

	/** Есть ли непустое значение (строка, число или массив с непустым элементом). */
	private static function hasValue($value): bool
	{
		if (is_array($value))
		{
			foreach ($value as $v)
			{
				if (self::hasValue($v))
				{
					return true;
				}
			}

			return false;
		}

		return trim((string)$value) !== '';
	}

	private static function propertyMap(): array
	{
		return [
			'file' => 'File',
			'upd_rows' => 'UpdRows',
			'upd_numbers' => 'UpdNumbers',
			'upd_qty' => 'UpdQty',
			'upd_directions' => 'UpdDirections',
		];
	}

	public static function ValidateProperties($arTestProperties = [], ?CBPWorkflowTemplateUser $user = null)
	{
		$errors = [];
		$file = trim((string)($arTestProperties['File'] ?? ''));
		$upd = (string)($arTestProperties['UpdRows'] ?? '') . (is_array($arTestProperties['UpdNumbers'] ?? '') ? implode('', $arTestProperties['UpdNumbers']) : (string)($arTestProperties['UpdNumbers'] ?? ''));
		$upd = trim($upd);
		if ($file === '' && $upd === '')
		{
			$errors[] = ['code' => 'NotExist', 'parameter' => 'File', 'message' => 'Укажите файл xlsx или строки УПД (поле документа или переменную).'];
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
			$arCurrentValues = [];
			foreach (self::propertyMap() as $key => $property)
			{
				$value = $arCurrentActivity['Properties'][$property] ?? '';
				$arCurrentValues[$key] = is_array($value) ? implode(', ', $value) : $value;
			}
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
		$properties = [];
		foreach (self::propertyMap() as $key => $property)
		{
			$properties[$property] = trim((string)($arCurrentValues[$key] ?? ''));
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
