<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

/**
 * Активити «СЗ на выдачу со склада (PDF)». Тонкая обёртка над \Luggar\DocGen\Document\SzVydachaBuilder::build().
 * Ошибки наружу не выбрасываются: ErrorText заполняется, ObjectId = 0.
 * Согласовавшие передаются прямо списком пользователей (переменная процесса), поля документа не нужны.
 * Проект (метка {{Проект}}): значение поля заявки. Если это ID записи справочника (HL-блок, тип luggar_hl_*),
 * в документ подставляется название записи; поле справочника берётся из ProjectField (по умолчанию PROPERTY_PROEKT).
 */
class CBPLuggarSzVydacha extends CBPActivity
{
	private const DEFAULT_PROJECT_FIELD = 'PROPERTY_PROEKT';

	public function __construct($name)
	{
		parent::__construct($name);

		$this->arProperties = [
			'TemplatePath' => '',
			'ItemsJson' => '',
			'Number' => '',
			'DocDate' => '',
			'Project' => '',
			'ProjectField' => self::DEFAULT_PROJECT_FIELD,
			'Recipient' => '',
			'Initiator' => '',
			'Approvers' => '',
			'WithSheet' => 'N',
			'DiskFolderId' => '',
			'FileNameText' => '',
			'ObjectId' => 0,
			'PdfObjectId' => 0,
			'DocxObjectId' => 0,
			'Warning' => '',
			'FileName' => '',
			'RowsCount' => 0,
			'Unknown' => '',
			'ErrorText' => '',
		];
		$this->SetPropertiesTypes([
			'ObjectId' => ['Type' => 'int'],
			'PdfObjectId' => ['Type' => 'int'],
			'DocxObjectId' => ['Type' => 'int'],
			'Warning' => ['Type' => 'text'],
			'FileName' => ['Type' => 'string'],
			'RowsCount' => ['Type' => 'int'],
			'Unknown' => ['Type' => 'string'],
			'ErrorText' => ['Type' => 'text'],
		]);
	}

	/** Запущенные до обновления процессы хранят копию активности без новых свойств. */
	private function ensureProperties(): void
	{
		foreach (['Project' => '', 'ProjectField' => self::DEFAULT_PROJECT_FIELD] as $name => $value)
		{
			if (!array_key_exists($name, $this->arProperties))
			{
				$this->arProperties[$name] = $value;
			}
		}
	}

	/** Название проекта: ID записи HL-справочника → UF_NAME (по настройкам поля заявки); иначе значение как есть. */
	private function projectName(): string
	{
		$raw = $this->Project;
		if (is_array($raw))
		{
			$raw = reset($raw);
		}
		$raw = trim((string)$raw);
		if ($raw === '')
		{
			return '';
		}
		try
		{
			$field = trim((string)$this->ProjectField) ?: self::DEFAULT_PROJECT_FIELD;
			$fields = $this->workflow->GetService('DocumentService')->GetDocumentFields($this->GetDocumentType());
			$def = $fields[$field] ?? null;
			$type = (string)($def['TypeReal'] ?? '');
			if ($def && strpos($type, 'luggar_hl_') !== false && class_exists('\\Luggar\\DocGen\\Property\\HlReference'))
			{
				$property = [
					'USER_TYPE' => preg_replace('/^S:/', '', $type),
					'USER_TYPE_SETTINGS' => $def['UserTypeSettings'] ?? [],
				];
				$names = \Luggar\DocGen\Property\HlReference::getNames($property, [$raw]);

				return trim((string)($names[0] ?? $raw));
			}
		}
		catch (\Throwable $e)
		{
		}

		return $raw;
	}

	public function Execute()
	{
		$this->ensureProperties();
		$result = ['ObjectId' => 0, 'PdfObjectId' => 0, 'DocxObjectId' => 0, 'FileName' => '', 'RowsCount' => 0, 'Unknown' => '', 'ErrorText' => '', 'Warning' => ''];
		$loaded = false;

		try
		{
			$loaded = \Bitrix\Main\Loader::includeModule('luggar.docgen');
			if (!$loaded)
			{
				throw new \RuntimeException('Модуль luggar.docgen не установлен или не подключается');
			}

			$documentId = $this->GetDocumentId();

			$itemsJson = trim((string)$this->ItemsJson);
			$items = $itemsJson === '' ? [] : json_decode($itemsJson, true);
			if (!is_array($items))
			{
				throw new \RuntimeException('Позиции (JSON) не разобраны');
			}

			$folderRaw = $this->DiskFolderId;
			$folderId = (int)trim(is_array($folderRaw) ? (string)reset($folderRaw) : (string)$folderRaw);

			$initiator = $this->users($this->Initiator, $documentId);
			$initiatorId = (int)($initiator[0] ?? 0);
			$recipient = $this->users($this->Recipient, $documentId);

			$result = \Luggar\DocGen\Document\SzVydachaBuilder::build([
				'template_path' => (string)$this->TemplatePath,
				'items' => $items,
				'number' => (string)$this->Number,
				'doc_date' => (string)$this->DocDate,
				'project' => $this->projectName(),
				'recipient_id' => (int)($recipient[0] ?? 0),
				'initiator_id' => $initiatorId,
				'approvers' => $this->users($this->Approvers, $documentId),
				'with_sheet' => $this->WithSheet === 'Y',
				'folder_id' => $folderId,
				'file_name' => (string)$this->FileNameText,
				'created_by' => $initiatorId,
			]);
		}
		catch (\Throwable $e)
		{
			if ($loaded)
			{
				\Luggar\DocGen\Support\Logger::exception($e, 'sz vydacha failed');
			}
			$result['ErrorText'] = $e->getMessage();
		}

		$this->ObjectId = (int)$result['ObjectId'];
		$this->PdfObjectId = (int)($result['PdfObjectId'] ?? 0);
		$this->DocxObjectId = (int)($result['DocxObjectId'] ?? 0);
		$this->Warning = (string)($result['Warning'] ?? '');
		$this->FileName = (string)$result['FileName'];
		$this->RowsCount = (int)$result['RowsCount'];
		$this->Unknown = (string)$result['Unknown'];
		$this->ErrorText = (string)$result['ErrorText'];

		$this->WriteToTrackingService(
			$this->ErrorText === ''
				? 'Служебная записка сформирована: файл ' . $this->ObjectId . ', позиций ' . $this->RowsCount
				: 'Служебная записка не сформирована: ' . $this->ErrorText
		);

		return CBPActivityExecutionStatus::Closed;
	}

	/** Значение пользователя(ей) из переменной/поля/текста («user_12», 12, массив) -> список ID без повторов. @return int[] */
	private function users($value, $documentId): array
	{
		if ($value === '' || $value === null)
		{
			return [];
		}
		if (!is_array($value))
		{
			$value = [$value];
		}

		return array_values(array_unique(array_map('intval', CBPHelper::extractUsers($value, $documentId, false))));
	}

	public static function ValidateProperties($arTestProperties = [], ?CBPWorkflowTemplateUser $user = null)
	{
		$errors = [];
		foreach (['ItemsJson' => 'Позиции (JSON)', 'Initiator' => 'Инициатор', 'Recipient' => 'Кому'] as $key => $title)
		{
			if (trim((string)(is_array($arTestProperties[$key] ?? '') ? reset($arTestProperties[$key]) : ($arTestProperties[$key] ?? ''))) === '')
			{
				$errors[] = ['code' => 'NotExist', 'parameter' => $key, 'message' => 'Укажите значение: ' . $title . '.'];
			}
		}
		$folder = trim((string)($arTestProperties['DiskFolderId'] ?? ''));
		if ($folder === '')
		{
			$errors[] = ['code' => 'NotExist', 'parameter' => 'DiskFolderId', 'message' => 'Укажите ID папки на Диске.'];
		}
		elseif (strpos($folder, '{=') === false && !ctype_digit($folder))
		{
			$errors[] = ['code' => 'NotValid', 'parameter' => 'DiskFolderId', 'message' => 'ID папки на Диске должен быть числом.'];
		}

		return array_merge($errors, parent::ValidateProperties($arTestProperties, $user));
	}

	private static function propertyMap(): array
	{
		return [
			'template_path' => 'TemplatePath',
			'items_json' => 'ItemsJson',
			'number' => 'Number',
			'doc_date' => 'DocDate',
			'project' => 'Project',
			'project_field' => 'ProjectField',
			'recipient' => 'Recipient',
			'initiator' => 'Initiator',
			'approvers' => 'Approvers',
			'with_sheet' => 'WithSheet',
			'disk_folder_id' => 'DiskFolderId',
			'file_name_text' => 'FileNameText',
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
			foreach (array_flip(self::propertyMap()) as $property => $key)
			{
				$arCurrentValues[$key] = $arCurrentActivity['Properties'][$property] ?? '';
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
		$arErrors = [];
		$properties = [];
		foreach (self::propertyMap() as $key => $property)
		{
			$properties[$property] = $arCurrentValues[$key] ?? '';
		}
		$properties['WithSheet'] = ($properties['WithSheet'] === 'Y') ? 'Y' : 'N';
		if (trim((string)$properties['ProjectField']) === '')
		{
			$properties['ProjectField'] = self::DEFAULT_PROJECT_FIELD;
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
