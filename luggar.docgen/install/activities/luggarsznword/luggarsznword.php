<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

/**
 * Активити «Служебная записка Word (по шаблону)».
 * Тонкая обёртка над \Luggar\DocGen\Document\SzBuilder::build(). Ошибки наружу не выбрасываются.
 * Метки задаются строками «Метка=значение» (значение может занимать несколько строк),
 * позиции берутся из JSON активити «Позиции из xlsx (СЗ)», согласующие и журнал — из полей документа.
 */
class CBPLuggarSzNword extends CBPActivity
{
	public function __construct($name)
	{
		parent::__construct($name);

		$this->arProperties = [
			'TemplatePath' => '',
			'LabelsText' => '',
			'ItemsJson' => '',
			'ApproversField' => '',
			'LogField' => '',
			'ExtraApproversField' => '', // дополнительные согласующие (до руководителя), необязательно
			'ExtraLogField' => '',
			'InitiatorField' => '',
			'RolesText' => '',
			'TailUsers' => '',    // пользователи, которые в листе согласования идут в конце в заданном порядке (ФД, ГД)
			'DocDate' => '',
			'DiskFolderId' => '',
			'FileNameText' => '',
			'NoSheet' => 'N',
			'OutputFormat' => 'docx', // docx | pdf | both (PDF через LibreOffice на сервере; при ошибке сохраняется Word)
			'QrEnabled' => 'N',   // Y: QR-код с ID процесса в колонтитул каждой страницы (для разбора сканов)
			'QrTag' => 'SZ',      // метка документа в QR: по ней разбор сканов выбирает поле для файла
			'QrCorner' => 'tr',   // tr | tl | br | bl
			'QrCode' => '',
			'PdfObjectId' => 0,
			'DocxObjectId' => 0,
			'Warning' => '',     // Y: без листа согласования (черновик на согласование)
			'ObjectId' => 0,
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
			'QrCode' => ['Type' => 'string'],
		]);
	}

	public function Execute()
	{
		$result = ['ObjectId' => 0, 'PdfObjectId' => 0, 'DocxObjectId' => 0, 'FileName' => '', 'RowsCount' => 0, 'Unknown' => '', 'ErrorText' => '', 'Warning' => '', 'QrCode' => ''];
		$loaded = false;

		try
		{
			$loaded = \Bitrix\Main\Loader::includeModule('luggar.docgen');
			if (!$loaded)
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
				(string)$this->ExtraApproversField,
				(string)$this->ExtraLogField,
				(string)$this->InitiatorField,
				'CREATED_BY',
			]));
			$document = $documentService->getDocument($documentId, $documentType, $codes);

			$initiator = $this->users($document, (string)$this->InitiatorField ?: 'CREATED_BY', $documentId);
			$initiatorId = (int)($initiator[0] ?? 0);

			$itemsJson = trim((string)$this->ItemsJson);
			$items = $itemsJson === '' ? [] : json_decode($itemsJson, true);
			if (!is_array($items))
			{
				throw new \RuntimeException('Позиции (JSON) не разобраны');
			}
			$total = 0.0;
			foreach ($items as $item)
			{
				$total += (float)($item['sum'] ?? 0);
			}

			$folderRaw = $this->DiskFolderId;
			$folderId = (int)trim(is_array($folderRaw) ? (string)reset($folderRaw) : (string)$folderRaw);

			$result = \Luggar\DocGen\Document\SzBuilder::build([
				'template_path' => (string)$this->TemplatePath,
				'labels_text' => $this->resolveProject((string)$this->LabelsText, $documentType),
				'items' => $items,
				'total' => $total,
				'log_json' => $this->scalar($document, (string)$this->LogField),
				'approvers' => $this->applyTail($this->users($document, (string)$this->ApproversField, $documentId)),
				'extra_log_json' => $this->scalar($document, (string)$this->ExtraLogField),
				'extra_approvers' => $this->users($document, (string)$this->ExtraApproversField, $documentId),
				'roles' => (string)$this->RolesText,
				'initiator_id' => $initiatorId,
				'doc_date' => (string)$this->DocDate,
				'folder_id' => $folderId,
				'file_name' => (string)$this->FileNameText,
				'no_sheet' => $this->NoSheet === 'Y',
				'format' => in_array((string)$this->OutputFormat, ['pdf', 'both'], true) ? (string)$this->OutputFormat : 'docx',
				'created_by' => $initiatorId,
				'qr' => $this->qrOptions(),
			]);
		}
		catch (\Throwable $e)
		{
			if ($loaded)
			{
				\Luggar\DocGen\Support\Logger::exception($e, 'sz word failed');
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
		$this->QrCode = (string)($result['QrCode'] ?? '');

		$this->WriteToTrackingService(
			$this->ErrorText === ''
				? 'Служебная записка сформирована: файл ' . $this->ObjectId . ', позиций ' . $this->RowsCount
				: 'Служебная записка не сформирована: ' . $this->ErrorText
		);

		return CBPActivityExecutionStatus::Closed;
	}

	/** Настройки QR-кода для SzBuilder; пустой массив, если QR выключен. */
	private function qrOptions(): array
	{
		if (!$this->isPropertyExists('QrEnabled') || (string)$this->QrEnabled !== 'Y')
		{
			return [];
		}
		$corner = (string)$this->QrCorner;

		return [
			'payload' => \Luggar\DocGen\Scan\ScanCode::make($this->GetWorkflowInstanceId(), (string)$this->QrTag),
			'corner' => isset(\Luggar\DocGen\Document\DocxQrStamp::CORNERS[$corner]) ? $corner : 'tr',
		];
	}

	/** Метки, значения которых берутся из свойств-справочников (HL-блок): в документе хранится ID/XML_ID, в Word нужно название. */
	private const REF_LABELS = [
		'Проект' => 'PROEKT',
		'МВЗ' => 'MVZ_LIST',
		'Направление_расходов' => 'NAPRAVLENIE_RASKHODOV_LIST',
	];

	/**
	 * Строки «Метка=значение» для меток из REF_LABELS: значение заменяется названием из справочника.
	 * Поддерживаются свойство модуля «Справочник (HL-блок)» (luggar_hl_reference, хранит ID)
	 * и штатное свойство «Справочник» (directory, хранит UF_XML_ID). Не нашли: значение остаётся как есть.
	 */
	private function resolveProject(string $labelsText, $documentType): string
	{
		$iblockId = (int)preg_replace('/\D+/', '', (string)($documentType[2] ?? ''));
		if ($iblockId <= 0)
		{
			return $labelsText;
		}
		$labels = implode('|', array_map(fn ($l) => preg_quote($l, '/'), array_keys(self::REF_LABELS)));

		return preg_replace_callback('/^(' . $labels . ')=([^\r\n]*)$/mu', function ($m) use ($iblockId) {
			$raw = trim($m[2]);
			if ($raw === '')
			{
				return $m[0];
			}
			try
			{
				$values = array_values(array_filter(array_map('trim', preg_split('/\s*,\s*/u', $raw) ?: []), 'strlen'));
				$names = self::refNames($iblockId, self::REF_LABELS[$m[1]], $values);

				return $names ? $m[1] . '=' . implode(', ', $names) : $m[0];
			}
			catch (\Throwable $e)
			{
				return $m[0];
			}
		}, $labelsText) ?? $labelsText;
	}

	/** @param string[] $values @return string[] */
	private static function refNames(int $iblockId, string $code, array $values): array
	{
		if (!$values || !\Bitrix\Main\Loader::includeModule('iblock'))
		{
			return [];
		}
		$prop = \CIBlockProperty::GetList([], ['IBLOCK_ID' => $iblockId, 'CODE' => $code])->Fetch();
		if (!$prop)
		{
			return [];
		}
		$settings = is_array($prop['USER_TYPE_SETTINGS'] ?? null)
			? $prop['USER_TYPE_SETTINGS']
			: (array)@unserialize((string)($prop['USER_TYPE_SETTINGS'] ?? ''), ['allowed_classes' => false]);
		$prop['USER_TYPE_SETTINGS'] = $settings;
		$type = (string)($prop['USER_TYPE'] ?? '');

		if ($type === \Luggar\DocGen\Property\HlReference::USER_TYPE)
		{
			return \Luggar\DocGen\Property\HlReference::getNames($prop, $values);
		}
		if ($type === 'directory' && !empty($settings['TABLE_NAME']) && \Bitrix\Main\Loader::includeModule('highloadblock'))
		{
			$hl = \Bitrix\Highloadblock\HighloadBlockTable::getList(['filter' => ['=TABLE_NAME' => $settings['TABLE_NAME']]])->fetch();
			if (!$hl)
			{
				return [];
			}
			$class = \Bitrix\Highloadblock\HighloadBlockTable::compileEntity($hl)->getDataClass();
			$map = [];
			foreach ($class::getList(['select' => ['UF_XML_ID', 'UF_NAME'], 'filter' => ['@UF_XML_ID' => $values]])->fetchAll() as $row)
			{
				$map[(string)$row['UF_XML_ID']] = (string)$row['UF_NAME'];
			}

			return array_map(fn ($v) => $map[$v] ?? $v, $values);
		}

		return [];
	}

	/** @return int[] */
	/** Порядок строк листа не зависит от порядка значений в поле: пользователи из TailUsers идут в конце в заданном порядке. @param int[] $users @return int[] */
	private function applyTail(array $users): array
	{
		$raw = $this->isPropertyExists('TailUsers') ? $this->TailUsers : '';
		$raw = is_array($raw) ? implode(' ', array_map('strval', $raw)) : (string)$raw;
		if (trim($raw) === '' || !preg_match_all('/(?:user_)?(\d+)/', $raw, $m))
		{
			return $users;
		}
		$tail = array_values(array_intersect(array_unique(array_map('intval', $m[1])), $users));

		return $tail ? array_values(array_merge(array_diff($users, $tail), $tail)) : $users;
	}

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
		foreach (['LogField' => 'журналом решений', 'ApproversField' => 'составом согласующих'] as $key => $title)
		{
			if (empty($arTestProperties[$key]))
			{
				$errors[] = ['code' => 'NotExist', 'parameter' => $key, 'message' => 'Выберите поле с ' . $title . '.'];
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
			'labels_text' => 'LabelsText',
			'items_json' => 'ItemsJson',
			'approvers_field' => 'ApproversField',
			'log_field' => 'LogField',
			'extra_approvers_field' => 'ExtraApproversField',
			'extra_log_field' => 'ExtraLogField',
			'initiator_field' => 'InitiatorField',
			'roles_text' => 'RolesText',
			'tail_users' => 'TailUsers',
			'doc_date' => 'DocDate',
			'disk_folder_id' => 'DiskFolderId',
			'file_name_text' => 'FileNameText',
			'no_sheet' => 'NoSheet',
			'output_format' => 'OutputFormat',
			'qr_enabled' => 'QrEnabled',
			'qr_tag' => 'QrTag',
			'qr_corner' => 'QrCorner',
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

		return $runtime->ExecuteResourceFile(__FILE__, 'properties_dialog.php', [
			'arCurrentValues' => $arCurrentValues,
			'arDocumentFields' => $documentService->GetDocumentFields($documentType),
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
