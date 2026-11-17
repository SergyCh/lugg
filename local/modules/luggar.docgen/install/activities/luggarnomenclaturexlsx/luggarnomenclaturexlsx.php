<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

/**
 * Активити «Номенклатура из xlsx (склад)». Ошибки наружу не выбрасываются: ErrorText заполняется, Count = 0.
 */
class CBPLuggarNomenclatureXlsx extends CBPActivity
{
	public function __construct($name)
	{
		parent::__construct($name);

		$this->arProperties = [
			'File' => '',
			'Count' => 0,
			'ItemsJson' => '',
			'Text' => '',
			'Html' => '',
			'Bb' => '',
			'ErrorText' => '',
		];
		$this->SetPropertiesTypes([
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
		$this->ItemsJson = $this->Text = $this->Html = $this->Bb = $this->ErrorText = '';
		$loaded = false;

		try
		{
			$loaded = \Bitrix\Main\Loader::includeModule('luggar.docgen');
			if (!$loaded)
			{
				throw new \RuntimeException('Модуль luggar.docgen не установлен или не подключается');
			}

			$path = \Luggar\DocGen\Positions\FileResolver::path($this->File);
			$parsed = \Luggar\DocGen\Positions\NomenclatureParser::parseFile($path);

			$this->Count = (int)$parsed['count'];
			$this->ItemsJson = (string)json_encode($parsed['items'], JSON_UNESCAPED_UNICODE);
			$this->Text = \Luggar\DocGen\Positions\NomenclatureTable::text($parsed['items']);
			$this->Html = \Luggar\DocGen\Positions\NomenclatureTable::html($parsed['items']);
			$this->Bb = \Luggar\DocGen\Positions\NomenclatureTable::bb($parsed['items']);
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

		$this->WriteToTrackingService(
			$this->ErrorText === ''
				? 'Номенклатура прочитана: позиций ' . $this->Count
				: 'Номенклатура: ' . $this->ErrorText
		);

		return CBPActivityExecutionStatus::Closed;
	}

	public static function ValidateProperties($arTestProperties = [], ?CBPWorkflowTemplateUser $user = null)
	{
		$errors = [];
		if (trim((string)($arTestProperties['File'] ?? '')) === '')
		{
			$errors[] = ['code' => 'NotExist', 'parameter' => 'File', 'message' => 'Укажите файл xlsx (поле документа или переменную).'];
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
