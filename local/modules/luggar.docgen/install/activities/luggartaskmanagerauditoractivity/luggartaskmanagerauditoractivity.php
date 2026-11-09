<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

use Bitrix\Bizproc\Activity\BaseActivity;
use Bitrix\Bizproc\Activity\PropertiesDialog;
use Bitrix\Bizproc\FieldType;
use Bitrix\Main\Error;
use Bitrix\Main\ErrorCollection;
use Bitrix\Main\Localization\Loc;

Loc::loadMessages(__FILE__);

/**
 * Робот «Руководитель в наблюдатели / постановщики» для задач.
 * Находит непосредственного руководителя ответственного (или постановщика)
 * и добавляет его в наблюдатели либо назначает постановщиком задачи.
 */
class CBPLuggarTaskManagerAuditorActivity extends BaseActivity
{
	public const WHOSE_RESPONSIBLE = 'responsible';
	public const WHOSE_CREATOR = 'creator';

	public const ACTION_AUDITOR = 'auditor';
	public const ACTION_CREATOR = 'creator';

	protected static $requiredModules = ['tasks', 'intranet'];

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

		$this->SetPropertiesTypes([
			'Title' => ['Type' => FieldType::STRING],
			'WhoseManager' => ['Type' => FieldType::SELECT],
			'Action' => ['Type' => FieldType::SELECT],
			'KeepOldCreator' => ['Type' => FieldType::BOOL],
			'Recursive' => ['Type' => FieldType::BOOL],
		]);
	}

	protected function internalExecute(): ErrorCollection
	{
		$errors = parent::internalExecute();

		$documentId = $this->getDocumentId(); // [module, entity, id]
		$taskId = (int)preg_replace('/\D/', '', (string)($documentId[2] ?? ''));
		if ($taskId <= 0)
		{
			$errors->setError(new Error('Task id not found'));

			return $errors;
		}

		try
		{
			$task = new CTaskItem($taskId, 1); // администратор нужен только, чтобы прочитать данные задачи
			$data = $task->getData(false);
		}
		catch (\Throwable $e)
		{
			$errors->setError(new Error('Cannot load task: ' . $e->getMessage()));

			return $errors;
		}

		// Изменения вносим от имени автора задачи (в истории задачи будет он).
		// Если постановщик не определён, используем администратора.
		$actorId = (int)$data['CREATED_BY'] > 0 ? (int)$data['CREATED_BY'] : 1;
		if ($actorId !== 1)
		{
			$task = new CTaskItem($taskId, $actorId);
		}

		$subjectId = ($this->WhoseManager === self::WHOSE_CREATOR)
			? (int)$data['CREATED_BY']
			: (int)$data['RESPONSIBLE_ID'];

		if ($subjectId <= 0)
		{
			return $errors;
		}

		$departments = CIntranetUtils::GetUserDepartments($subjectId);
		if (empty($departments))
		{
			$this->WriteToTrackingService('User ' . $subjectId . ' has no department');

			return $errors;
		}

		$managers = CIntranetUtils::GetDepartmentManager(
			$departments,
			$subjectId,
			\CBPHelper::getBool($this->Recursive)
		);

		if (empty($managers))
		{
			$this->WriteToTrackingService('Manager not found for user ' . $subjectId);

			return $errors;
		}

		$managerId = (int)array_key_first($managers);
		if ($managerId <= 0)
		{
			return $errors;
		}

		$auditors = array_map('intval', (array)($data['AUDITORS'] ?? []));
		$creatorId = (int)$data['CREATED_BY'];

		try
		{
			if ($this->Action === self::ACTION_CREATOR)
			{
				// Заменить постановщика на руководителя
				if ($managerId === $creatorId)
				{
					return $errors;
				}

				$fields = ['CREATED_BY' => $managerId];

				// Прежнего постановщика оставляем наблюдателем, чтобы он не потерял задачу
				if (
					\CBPHelper::getBool($this->KeepOldCreator)
					&& $creatorId > 0
					&& !in_array($creatorId, $auditors, true)
				)
				{
					$auditors[] = $creatorId;
					$fields['AUDITORS'] = array_values(array_unique($auditors));
				}

				$task->update($fields);
				$this->WriteToTrackingService('Creator changed: ' . $creatorId . ' -> ' . $managerId);
			}
			elseif (!in_array($managerId, $auditors, true))
			{
				// Добавить руководителя в наблюдатели
				$auditors[] = $managerId;
				$task->update(['AUDITORS' => array_values(array_unique($auditors))]);
				$this->WriteToTrackingService('Auditor added: ' . $managerId);
			}
		}
		catch (\Throwable $e)
		{
			$errors->setError(new Error('Cannot update task: ' . $e->getMessage()));
		}

		return $errors;
	}

	public static function getPropertiesDialogMap(?PropertiesDialog $dialog = null): array
	{
		return static::getPropertiesMap([]);
	}

	protected static function getFileName(): string
	{
		return __FILE__;
	}

	public static function getPropertiesMap(array $documentType, array $context = []): array
	{
		return [
			'WhoseManager' => [
				'Name' => Loc::getMessage('LUGGAR_TMA_WHOSE'),
				'FieldName' => 'whose_manager',
				'Type' => FieldType::SELECT,
				'Required' => true,
				'Options' => [
					self::WHOSE_RESPONSIBLE => Loc::getMessage('LUGGAR_TMA_WHOSE_RESPONSIBLE'),
					self::WHOSE_CREATOR => Loc::getMessage('LUGGAR_TMA_WHOSE_CREATOR'),
				],
				'Default' => self::WHOSE_RESPONSIBLE,
			],
			'Action' => [
				'Name' => Loc::getMessage('LUGGAR_TMA_ACTION'),
				'FieldName' => 'luggar_action',
				'Type' => FieldType::SELECT,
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
				'Type' => FieldType::BOOL,
				'Default' => 'Y',
			],
			'Recursive' => [
				'Name' => Loc::getMessage('LUGGAR_TMA_RECURSIVE'),
				'FieldName' => 'recursive',
				'Type' => FieldType::BOOL,
				'Default' => 'Y',
			],
		];
	}
}
