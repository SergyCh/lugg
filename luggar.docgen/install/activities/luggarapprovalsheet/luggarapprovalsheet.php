<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

/**
 * Активити «Лист согласования (Word, PDF)».
 * Тонкая обёртка над \Luggar\DocGen\ApprovalSheet\SheetBuilder::build().
 * Исключения наружу не выбрасываются: результат и текст ошибки идут в выходные свойства.
 * Состав и решения берутся из полей документа, которые ведёт активити «Согласование (динамический состав)».
 */
class CBPLuggarApprovalSheet extends CBPActivity
{
	public function __construct($name)
	{
		parent::__construct($name);

		$this->arProperties = [
			// входные
			'ApproversField' => '',   // поле документа с составом согласующих
			'LogField' => '',         // поле документа с журналом решений (JSON)
			'InitiatorField' => '',   // поле документа с инициатором (например, CREATED_BY)
			'HeaderLines' => '',      // строки шапки «Название: значение», по одной на строку
			'SheetTitle' => '',       // заголовок, пусто: «Лист согласования № … от …»
			'DocNumber' => '',
			'DocDate' => '',
			'DiskFolderId' => '',
			'FileNameText' => '',
			'TemplatePath' => '',
			'Format' => 'docx',       // docx или pdf
			// выходные
			'ObjectId' => 0,
			'FileName' => '',
			'RowsCount' => 0,
			'ErrorText' => '',
			'Warning' => '',
		];

		$this->SetPropertiesTypes([
			'ObjectId' => ['Type' => 'int'],
			'FileName' => ['Type' => 'string'],
			'RowsCount' => ['Type' => 'int'],
			'ErrorText' => ['Type' => 'string'],
			'Warning' => ['Type' => 'string'],
		]);
	}

	public function Execute()
	{
		// запущенные процессы хранят старую копию активити без новых свойств
		$this->arProperties += ['Format' => 'docx', 'Warning' => ''];

		$result = ['ObjectId' => 0, 'FileName' => '', 'RowsCount' => 0, 'ErrorText' => '', 'Warning' => ''];
		$moduleLoaded = false;

		try
		{
			$moduleLoaded = \Bitrix\Main\Loader::includeModule('luggar.docgen');
			if (!$moduleLoaded)
			{
				throw new \RuntimeException('Модуль luggar.docgen не установлен или не подключается');
			}

			$documentId = $this->GetDocumentId();
			$documentType = $this->GetDocumentType();
			/** @var CBPDocumentService $documentService */
			$documentService = $this->workflow->GetService('DocumentService');

			$codes = array_values(array_filter([
				(string)$this->ApproversField,
				(string)$this->LogField,
				(string)$this->InitiatorField,
				'CREATED_BY',
			]));
			$document = $documentService->getDocument($documentId, $documentType, $codes);

			$approvers = $this->users($document, (string)$this->ApproversField, $documentId);
			$initiator = $this->users($document, (string)$this->InitiatorField ?: 'CREATED_BY', $documentId);
			$initiatorId = (int)($initiator[0] ?? 0);

			$logJson = $this->scalar($document, (string)$this->LogField);
			$folderRaw = $this->DiskFolderId;
			$folderId = (int)trim(is_array($folderRaw) ? (string)reset($folderRaw) : (string)$folderRaw);

			\Luggar\DocGen\Support\Logger::info([
				'workflow' => $this->GetWorkflowInstanceId(),
				'activity' => $this->GetName(),
				'document' => $documentId,
				'approvers' => $approvers,
				'log_length' => strlen($logJson),
				'folder' => $folderId,
			], 'approval sheet start');

			$result = \Luggar\DocGen\ApprovalSheet\SheetBuilder::build([
				'log_json' => $logJson,
				'approvers' => $approvers,
				'header_lines' => (string)$this->HeaderLines,
				'title' => (string)$this->SheetTitle,
				'doc_number' => (string)$this->DocNumber,
				'doc_date' => (string)$this->DocDate,
				'initiator_id' => $initiatorId,
				'folder_id' => $folderId,
				'template_path' => (string)$this->TemplatePath,
				'created_by' => $initiatorId,
				'file_name' => (string)$this->FileNameText,
				'format' => (string)$this->Format,
			]);
		}
		catch (\Throwable $e)
		{
			if ($moduleLoaded)
			{
				\Luggar\DocGen\Support\Logger::exception($e, 'approval sheet failed');
			}
			$result['ErrorText'] = $e->getMessage();
		}

		$this->ObjectId = (int)$result['ObjectId'];
		$this->FileName = (string)$result['FileName'];
		$this->RowsCount = (int)$result['RowsCount'];
		$this->ErrorText = (string)$result['ErrorText'];
		$this->Warning = (string)$result['Warning'];

		$this->WriteToTrackingService(
			$this->ErrorText === ''
				? 'Лист согласования сформирован: файл ' . $this->ObjectId . ', строк ' . $this->RowsCount
					. ($this->Warning !== '' ? '. ' . $this->Warning : '')
				: 'Лист согласования не сформирован: ' . $this->ErrorText
		);

		return CBPActivityExecutionStatus::Closed;
	}

	/** @return int[] */
	private function users(array $document, string $field, $documentId): array
	{
		if ($field === '')
		{
			return [];
		}
		$value = $document[$field] ?? [];
		if (!is_array($value))
		{
			$value = [$value];
		}

		return array_values(array_unique(array_map('intval', CBPHelper::extractUsers($value, $documentId, false))));
	}

	private function scalar(array $document, string $field): string
	{
		if ($field === '')
		{
			return '';
		}
		$value = $document[$field] ?? '';
		if (is_array($value))
		{
			$value = isset($value['TEXT']) ? $value['TEXT'] : implode('', array_map('strval', $value));
		}

		return trim((string)$value);
	}

	public static function ValidateProperties($arTestProperties = [], ?CBPWorkflowTemplateUser $user = null)
	{
		$errors = [];

		if (empty($arTestProperties['LogField']))
		{
			$errors[] = ['code' => 'NotExist', 'parameter' => 'LogField', 'message' => 'Выберите поле с журналом решений.'];
		}
		if (empty($arTestProperties['ApproversField']))
		{
			$errors[] = ['code' => 'NotExist', 'parameter' => 'ApproversField', 'message' => 'Выберите поле с составом согласующих.'];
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
			'approvers_field' => 'ApproversField',
			'log_field' => 'LogField',
			'initiator_field' => 'InitiatorField',
			'header_lines' => 'HeaderLines',
			'sheet_title' => 'SheetTitle',
			'doc_number' => 'DocNumber',
			'doc_date' => 'DocDate',
			'disk_folder_id' => 'DiskFolderId',
			'file_name_text' => 'FileNameText',
			'template_path' => 'TemplatePath',
			'format' => 'Format',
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

		$documentService = $runtime->GetService('DocumentService');

		return $runtime->ExecuteResourceFile(
			__FILE__,
			'properties_dialog.php',
			[
				'arCurrentValues' => $arCurrentValues,
				'arDocumentFields' => $documentService->GetDocumentFields($documentType),
				'formName' => $formName,
			]
		);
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

		$arErrors = self::ValidateProperties(
			$properties,
			new CBPWorkflowTemplateUser(CBPWorkflowTemplateUser::CurrentUser)
		);
		if (count($arErrors) > 0)
		{
			return false;
		}

		$arCurrentActivity = &CBPWorkflowTemplateLoader::FindActivityByName($arWorkflowTemplate, $activityName);
		$arCurrentActivity['Properties'] = $properties;

		return true;
	}
}
