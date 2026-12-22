<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

/**
 * Активити «Исключить пользователей из поля».
 * Из поля типа «Пользователь» убираются пользователи из списка «Исключить»; поле перезаписывается, только если что-то убрано.
 * Если указано поле истории, туда дописывается строка: кого и почему исключили. Ошибки наружу не выбрасываются.
 */
class CBPLuggarExcludeUsers extends CBPActivity
{
	public function __construct($name)
	{
		parent::__construct($name);

		$this->arProperties = [
			'Title' => '',
			'Field' => '',          // поле документа «Пользователь» (множественное), из которого исключаем
			'ExcludeUsers' => [],   // кого исключить
			'HistoryField' => '',   // необязательно: текстовое поле истории
			'Reason' => '',         // необязательно: пояснение для истории
			'Removed' => [],
			'RemovedCount' => 0,
			'LeftCount' => 0,
		];
		$this->SetPropertiesTypes([
			'Removed' => ['Type' => 'user', 'Multiple' => true],
			'RemovedCount' => ['Type' => 'int'],
			'LeftCount' => ['Type' => 'int'],
		]);
	}

	public function Execute()
	{
		$this->Removed = [];
		$this->RemovedCount = 0;
		$this->LeftCount = 0;

		try
		{
			$documentId = $this->GetDocumentId();
			/** @var CBPDocumentService $ds */
			$ds = $this->workflow->GetService('DocumentService');
			$field = (string)$this->Field;
			$historyField = (string)$this->HistoryField;
			$doc = $ds->GetDocument($documentId, $this->GetDocumentType());

			$current = self::ids($doc[$field] ?? [], $documentId);
			$exclude = self::ids($this->ExcludeUsers, $documentId);
			$keep = array_values(array_diff($current, $exclude));
			$removed = array_values(array_intersect($current, $exclude));

			$this->LeftCount = count($keep);
			$this->RemovedCount = count($removed);
			$this->Removed = array_map(static fn ($id) => 'user_' . $id, $removed);

			if (!$removed)
			{
				$this->WriteToTrackingService('Исключать некого: в поле ' . $field . ' нет пользователей из списка');

				return CBPActivityExecutionStatus::Closed;
			}

			$update = [$field => array_map(static fn ($id) => 'user_' . $id, $keep)];
			$line = 'из поля «' . (string)($ds->GetDocumentFields($this->GetDocumentType())[$field]['Name'] ?? $field) . '» исключены: '
				. implode(', ', array_map([self::class, 'userName'], $removed))
				. ((string)$this->Reason !== '' ? ' — ' . $this->Reason : '');
			if ($historyField !== '')
			{
				$old = $doc[$historyField] ?? '';
				$old = is_array($old) ? (string)($old['TEXT'] ?? implode("\n", $old)) : (string)$old;
				$update[$historyField] = rtrim($old) . "\n" . self::now() . ' — ' . $line;
			}
			$ds->UpdateDocument($documentId, $update);
			$this->WriteToTrackingService(mb_strtoupper(mb_substr($line, 0, 1)) . mb_substr($line, 1));
		}
		catch (\Throwable $e)
		{
			$this->WriteToTrackingService('Исключение пользователей не выполнено: ' . $e->getMessage());
		}

		return CBPActivityExecutionStatus::Closed;
	}

	/** @return int[] ID пользователей из значения поля или выражения (user_12, [12], группы и роли раскрываются) */
	private static function ids($value, $documentId): array
	{
		if ($value === null || $value === '' || $value === [])
		{
			return [];
		}
		$list = [];
		if (is_array($value))
		{
			array_walk_recursive($value, static function ($v) use (&$list) { $list[] = $v; });
		}
		else
		{
			$list = [$value];
		}
		$list = array_map(static fn ($v) => is_numeric($v) ? 'user_' . (int)$v : (string)$v, $list);

		return array_values(array_unique(array_filter(array_map('intval', CBPHelper::ExtractUsers($list, $documentId, false)))));
	}

	private static function userName(int $id): string
	{
		$u = \CUser::GetByID($id)->Fetch();
		if (!$u)
		{
			return 'пользователь ' . $id;
		}

		return \CUser::FormatName(\CSite::GetNameFormat(false), $u, true, false);
	}

	private static function now(): string
	{
		$dt = new \Bitrix\Main\Type\DateTime();
		if (\CTimeZone::Enabled())
		{
			$dt->toUserTime();
		}

		return $dt->format('d.m.Y H:i:s');
	}

	public static function ValidateProperties($arTestProperties = [], ?CBPWorkflowTemplateUser $user = null)
	{
		$errors = [];
		if (empty($arTestProperties['Field']))
		{
			$errors[] = ['code' => 'NotExist', 'parameter' => 'Field', 'message' => 'Выберите поле, из которого исключать пользователей.'];
		}
		if (empty($arTestProperties['ExcludeUsers']))
		{
			$errors[] = ['code' => 'NotExist', 'parameter' => 'ExcludeUsers', 'message' => 'Укажите, кого исключать.'];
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
			$a = &CBPWorkflowTemplateLoader::FindActivityByName($arWorkflowTemplate, $activityName);
			$p = (array)($a['Properties'] ?? []);
			$arCurrentValues = [
				'field' => $p['Field'] ?? '',
				'exclude_users' => CBPHelper::UsersArrayToString($p['ExcludeUsers'] ?? [], $arWorkflowTemplate, $documentType),
				'history_field' => $p['HistoryField'] ?? '',
				'reason' => $p['Reason'] ?? '',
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
			'Field' => (string)($arCurrentValues['field'] ?? ''),
			'ExcludeUsers' => CBPHelper::UsersStringToArray((string)($arCurrentValues['exclude_users'] ?? ''), $documentType, $arErrors),
			'HistoryField' => (string)($arCurrentValues['history_field'] ?? ''),
			'Reason' => trim((string)($arCurrentValues['reason'] ?? '')),
		];
		if ($arErrors)
		{
			return false;
		}
		$arErrors = self::ValidateProperties($properties, new CBPWorkflowTemplateUser(CBPWorkflowTemplateUser::CurrentUser));
		if ($arErrors)
		{
			return false;
		}
		$a = &CBPWorkflowTemplateLoader::FindActivityByName($arWorkflowTemplate, $activityName);
		$a['Properties'] = array_merge((array)($a['Properties'] ?? []), $properties);

		return true;
	}
}
