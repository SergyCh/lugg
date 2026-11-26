<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

/**
 * Активити «Ожидание скана документа».
 * Если в поле скана уже есть файл — сразу идёт дальше. Иначе ждёт события от «Разбора сканов (QR)»
 * (оно отправляется после того, как скан положен в поле документа этого процесса).
 */
class CBPLuggarScanWait extends CBPActivity implements IBPActivityExternalEventListener
{
	/** то же имя, что \Luggar\DocGen\Scan\ScanRouter::EVENT (здесь строкой: в следующих хитах модуль может быть не подключён) */
	private const EVENT = 'LuggarScanReceived';

	public function __construct($name)
	{
		parent::__construct($name);

		$this->arProperties = [
			'Title' => '',
			'Tag' => '',        // метка документа; пусто — любой скан этого процесса
			'ScanField' => '',  // поле со сканом; если уже заполнено, ждать не нужно
			'FileName' => '',
			'Pages' => 0,
			'ObjectId' => 0,
		];
		$this->SetPropertiesTypes([
			'FileName' => ['Type' => 'string'],
			'Pages' => ['Type' => 'int'],
			'ObjectId' => ['Type' => 'int'],
		]);
	}

	public function Execute()
	{
		if ($this->alreadyFilled())
		{
			$this->WriteToTrackingService('Скан уже есть в поле ' . $this->ScanField . ', ожидание не нужно');

			return CBPActivityExecutionStatus::Closed;
		}

		$this->workflow->AddEventHandler(self::EVENT, $this);
		$this->WriteToTrackingService('Ожидание скана' . ((string)$this->Tag !== '' ? ' (метка ' . $this->Tag . ')' : ''));

		return CBPActivityExecutionStatus::Executing;
	}

	public function OnExternalEvent($arEventParameters = [])
	{
		if ($this->executionStatus === CBPActivityExecutionStatus::Closed)
		{
			return;
		}
		$tag = strtoupper(trim((string)$this->Tag));
		if ($tag !== '' && strtoupper((string)($arEventParameters['tag'] ?? '')) !== $tag)
		{
			return; // скан другого документа этого процесса
		}

		$this->FileName = (string)($arEventParameters['file_name'] ?? '');
		$this->Pages = (int)($arEventParameters['pages'] ?? 0);
		$this->ObjectId = (int)($arEventParameters['object_id'] ?? 0);
		$this->WriteToTrackingService('Получен скан «' . $this->FileName . '», страниц: ' . $this->Pages);

		$this->workflow->RemoveEventHandler(self::EVENT, $this);
		$this->workflow->CloseActivity($this);
	}

	public function Cancel()
	{
		$this->workflow->RemoveEventHandler(self::EVENT, $this);

		return CBPActivityExecutionStatus::Closed;
	}

	public function HandleFault(Exception $exception)
	{
		$this->workflow->RemoveEventHandler(self::EVENT, $this);

		return CBPActivityExecutionStatus::Closed;
	}

	private function alreadyFilled(): bool
	{
		$field = (string)$this->ScanField;
		if ($field === '')
		{
			return false;
		}
		try
		{
			/** @var CBPDocumentService $ds */
			$ds = $this->workflow->GetService('DocumentService');
			$doc = $ds->getDocument($this->GetDocumentId(), $this->GetDocumentType(), [$field]);
			$value = $doc[$field] ?? null;
			$values = array_values(array_filter(is_array($value) ? $value : [$value], static fn ($v) => is_scalar($v) && trim((string)$v) !== '' && (string)$v !== '0'));
			if (!$values)
			{
				return false;
			}
			$this->rememberDiskFile((string)end($values));

			return true;
		}
		catch (\Throwable $e)
		{
			return false;
		}
	}

	/**
	 * Скан уже лежит в поле «Файл (Диск)»: найти файл Диска, чтобы вернуть его ID и имя (для ссылки в заданиях).
	 * Значение поля — ID прикрепления к элементу; на всякий случай принимаем и ID файла, если он прикреплён к этому элементу.
	 */
	private function rememberDiskFile(string $value): void
	{
		try
		{
			if (!\Bitrix\Main\Loader::includeModule('disk'))
			{
				return;
			}
			$id = (int)ltrim($value, 'nN');
			$elementId = (int)($this->GetDocumentId()[2] ?? 0);
			$file = null;
			$att = \Bitrix\Disk\AttachedObject::loadById($id);
			if ($att && (int)$att->getEntityId() === $elementId)
			{
				$file = $att->getFile();
			}
			if (!$file)
			{
				$row = \Bitrix\Disk\Internals\AttachedObjectTable::getList([
					'select' => ['ID'],
					'filter' => ['=ENTITY_ID' => $elementId, '=OBJECT_ID' => $id],
					'limit' => 1,
				])->fetch();
				$file = $row ? \Bitrix\Disk\File::loadById($id) : null;
			}
			if ($file)
			{
				$this->ObjectId = (int)$file->getId();
				$this->FileName = (string)$file->getName();
			}
		}
		catch (\Throwable $e)
		{
			// ссылка в задании просто не появится, процесс идёт дальше
		}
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
				'tag' => $arCurrentActivity['Properties']['Tag'] ?? '',
				'scan_field' => $arCurrentActivity['Properties']['ScanField'] ?? '',
			];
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
		$arErrors = [];
		$properties = [
			'Tag' => trim((string)($arCurrentValues['tag'] ?? '')),
			'ScanField' => (string)($arCurrentValues['scan_field'] ?? ''),
		];

		$arCurrentActivity = &CBPWorkflowTemplateLoader::FindActivityByName($arWorkflowTemplate, $activityName);
		$arCurrentActivity['Properties'] = array_merge((array)($arCurrentActivity['Properties'] ?? []), $properties);

		return true;
	}
}
