<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

use Bitrix\Main\Loader;
use Bitrix\Main\Localization\Loc;

Loc::loadMessages(__FILE__);

/**
 * Робот «Руководитель в наблюдатели» для задач.
 * Находит непосредственного руководителя ответственного (или постановщика)
 * по оргструктуре и добавляет его в наблюдатели задачи.
 */
class CBPLuggarTaskManagerAuditorActivity extends CBPActivity
{
	public const WHOSE_RESPONSIBLE = 'responsible';
	public const WHOSE_CREATOR = 'creator';

	public const ACTION_AUDITOR = 'auditor';
	public const ACTION_CREATOR = 'creator';

	public function __construct($name)
	{
		parent::__construct($name);

		$this->arProperties = [
			'Title' => '',
			'WhoseManager' => self::WHOSE_RESPONSIBLE,
			'Action' => self::ACTION_AUDITOR,
			'KeepOldCreator' => 'Y',
			'Recursive' => 'Y',
		];
	}

	public function Execute()
	{
		if (!Loader::includeModule('tasks') || !Loader::includeModule('intranet'))
		{
			$this->WriteToTrackingService('Modules tasks/intranet are not installed', 0, CBPTrackingType::Error);

			return CBPActivityExecutionStatus::Closed;
		}

		$documentId = $this->GetDocumentId(); // [module, entity, id]
		$taskId = (int)preg_replace('/\D/', '', (string)($documentId[2] ?? ''));
		if ($taskId <= 0)
		{
			$this->WriteToTrackingService('Task id not found', 0, CBPTrackingType::Error);

			return CBPActivityExecutionStatus::Closed;
		}

		try
		{
			$task = new CTaskItem($taskId, 1); // действуем от имени администратора
			$data = $task->getData(false);
		}
		catch (\Throwable $e)
		{
			$this->WriteToTrackingService('Cannot load task: ' . $e->getMessage(), 0, CBPTrackingType::Error);

			return CBPActivityExecutionStatus::Closed;
		}

		$subjectId = ($this->WhoseManager === self::WHOSE_CREATOR)
			? (int)$data['CREATED_BY']
			: (int)$data['RESPONSIBLE_ID'];

		if ($subjectId <= 0)
		{
			return CBPActivityExecutionStatus::Closed;
		}

		$departments = CIntranetUtils::GetUserDepartments($subjectId);
		if (empty($departments))
		{
			$this->WriteToTrackingService('User ' . $subjectId . ' has no department', 0, CBPTrackingType::Report);

			return CBPActivityExecutionStatus::Closed;
		}

		$managers = CIntranetUtils::GetDepartmentManager(
			$departments,
			$subjectId,
			$this->Recursive === 'Y'
		);

		if (empty($managers))
		{
			$this->WriteToTrackingService('Manager not found for user ' . $subjectId, 0, CBPTrackingType::Report);

			return CBPActivityExecutionStatus::Closed;
		}

		$managerId = (int)array_key_first($managers);
		$auditors = array_map('intval', (array)($data['AUDITORS'] ?? []));
		$creatorId = (int)$data['CREATED_BY'];

		if ($managerId <= 0)
		{
			return CBPActivityExecutionStatus::Closed;
		}

		try
		{
			if ($this->Action === self::ACTION_CREATOR)
			{
				// Заменить постановщика на руководителя
				if ($managerId === $creatorId)
				{
					return CBPActivityExecutionStatus::Closed;
				}

				$fields = ['CREATED_BY' => $managerId];

				// Прежнего постановщика оставляем наблюдателем, чтобы он не потерял задачу
				if ($this->KeepOldCreator === 'Y' && $creatorId > 0 && !in_array($creatorId, $auditors, true))
				{
					$auditors[] = $creatorId;
					$fields['AUDITORS'] = array_values(array_unique($auditors));
				}

				$task->update($fields);
				$this->WriteToTrackingService('Creator changed: ' . $creatorId . ' -> ' . $managerId, 0, CBPTrackingType::Report);
			}
			elseif (!in_array($managerId, $auditors, true))
			{
				// Добавить руководителя в наблюдатели
				$auditors[] = $managerId;
				$task->update(['AUDITORS' => array_values(array_unique($auditors))]);
				$this->WriteToTrackingService('Auditor added: ' . $managerId, 0, CBPTrackingType::Report);
			}
		}
		catch (\Throwable $e)
		{
			$this->WriteToTrackingService('Cannot update task: ' . $e->getMessage(), 0, CBPTrackingType::Error);
		}

		return CBPActivityExecutionStatus::Closed;
	}

	public static function ValidateProperties($testProperties = [], CBPWorkflowTemplateUser $user = null)
	{
		$errors = [];

		if (!in_array($testProperties['WhoseManager'] ?? '', [self::WHOSE_RESPONSIBLE, self::WHOSE_CREATOR], true))
		{
			$errors[] = [
				'code' => 'NotExist',
				'parameter' => 'WhoseManager',
				'message' => Loc::getMessage('LUGGAR_TMA_ERR_WHOSE'),
			];
		}

		if (!in_array($testProperties['Action'] ?? '', [self::ACTION_AUDITOR, self::ACTION_CREATOR], true))
		{
			$errors[] = [
				'code' => 'NotExist',
				'parameter' => 'Action',
				'message' => Loc::getMessage('LUGGAR_TMA_ERR_ACTION'),
			];
		}

		return array_merge($errors, parent::ValidateProperties($testProperties, $user));
	}

	public static function getPropertiesMap(array $documentType, array $context = []): array
	{
		return [
			'WhoseManager' => [
				'Name' => Loc::getMessage('LUGGAR_TMA_WHOSE'),
				'FieldName' => 'whose_manager',
				'Type' => 'select',
				'Required' => true,
				'Options' => [
					self::WHOSE_RESPONSIBLE => Loc::getMessage('LUGGAR_TMA_WHOSE_RESPONSIBLE'),
					self::WHOSE_CREATOR => Loc::getMessage('LUGGAR_TMA_WHOSE_CREATOR'),
				],
				'Default' => self::WHOSE_RESPONSIBLE,
			],
			'Action' => [
				'Name' => Loc::getMessage('LUGGAR_TMA_ACTION'),
				'FieldName' => 'action',
				'Type' => 'select',
				'Required' => true,
				'Options' => [
					self::ACTION_AUDITOR => Loc::getMessage('LUGGAR_TMA_ACTION_AUDITOR'),
					self::ACTION_CREATOR => Loc::getMessage('LUGGAR_TMA_ACTION_CREATOR'),
				],
				'Default' => self::ACTION_AUDITOR,
			],
			'KeepOldCreator' => [
				'Name' => Loc::getMessage('LUGGAR_TMA_KEEP_OLD_CREATOR'),
				'FieldName' => 'keep_old_creator',
				'Type' => 'bool',
				'Default' => 'Y',
			],
			'Recursive' => [
				'Name' => Loc::getMessage('LUGGAR_TMA_RECURSIVE'),
				'FieldName' => 'recursive',
				'Type' => 'bool',
				'Default' => 'Y',
			],
		];
	}

	public static function GetPropertiesDialog(
		$documentType,
		$activityName,
		$workflowTemplate,
		$workflowParameters,
		$workflowVariables,
		$currentValues = null,
		$formName = ''
	)
	{
		$dialog = new \Bitrix\Bizproc\Activity\PropertiesDialog(__FILE__, [
			'documentType' => $documentType,
			'activityName' => $activityName,
			'workflowTemplate' => $workflowTemplate,
			'workflowParameters' => $workflowParameters,
			'workflowVariables' => $workflowVariables,
			'currentValues' => $currentValues,
			'formName' => $formName,
		]);

		$dialog->setMap(static::getPropertiesMap($documentType));

		return $dialog;
	}

	public static function GetPropertiesDialogValues(
		$documentType,
		$activityName,
		&$workflowTemplate,
		&$workflowParameters,
		&$workflowVariables,
		$currentValues,
		&$errors
	)
	{
		$errors = [];
		$properties = [];

		foreach (static::getPropertiesMap($documentType) as $propertyKey => $field)
		{
			$value = $currentValues[$field['FieldName']] ?? $field['Default'];
			$properties[$propertyKey] = ($field['Type'] === 'bool')
				? (\CBPHelper::getBool($value) ? 'Y' : 'N')
				: $value;
		}

		$errors = self::ValidateProperties(
			$properties,
			new CBPWorkflowTemplateUser(CBPWorkflowTemplateUser::CurrentUser)
		);
		if ($errors)
		{
			return false;
		}

		$activity = &CBPWorkflowTemplateLoader::FindActivityByName($workflowTemplate, $activityName);
		$activity['Properties'] = $properties;

		return true;
	}
}
