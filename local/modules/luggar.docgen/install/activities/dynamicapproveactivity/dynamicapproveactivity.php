<?php

/**
 * Согласование с динамическим составом.
 *
 * ЧЕРНОВИК. На портале не запускался. Написан по образцу штатного ApproveActivity
 * (bizproc 26.700.0): те же вызовы createTask / markCompleted / DeleteTask / SendExternalEvent.
 *
 * Идея: на каждого согласующего создаётся отдельное задание в рамках ОДНОГО процесса.
 * Состав берётся из поля документа. Когда состав в поле меняют, обработчик события элемента
 * (luggar_dynamicapprove_sync.php) шлёт активности внешнее событие SYNC, и активность
 * выдаёт задания новым и снимает задания у убранных, остальных не трогая.
 */

if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

use Bitrix\Bizproc\Activity\Mixins\ErrorHandling;
use Bitrix\Main\Error;
use Bitrix\Main\ErrorCollection;

class CBPDynamicApproveActivity extends CBPCompositeActivity implements
	IBPEventActivity, IBPActivityExternalEventListener
{
	use ErrorHandling;

	/** @var array<int,int> userId => taskId, только те, кто ещё не решил */
	private $tasks = [];
	/** @var array<int,bool> userId => true (согласовал) / false (отправил на доработку) */
	private $results = [];
	private $isInEventActivityMode = false;
	private $finished = false;

	public function __construct($name)
	{
		parent::__construct($name);
		$this->arProperties = [
			'Title' => '',
			'ApproversField' => '',      // поле документа с составом (PROPERTY_...)
			'Name' => null,
			'Description' => null,
			'TaskButton1Message' => '',
			'TaskButton2Message' => '',
			'CommentLabelMessage' => '',
			'ShowComment' => 'Y',
			'CommentRequired' => 'N',
			'DelegationType' => 0,
			'PendingField' => '',        // поле «Ожидает у»
			'DoneField' => '',           // поле «Согласовали»
			'HistoryField' => '',        // поле «История»
			'RouteField' => '',          // служебное поле «адрес активности» для обработчика

			'Comments' => '',
			'VotedCount' => 0,
			'TotalCount' => 0,
			'LastApprover' => null,
			'LastApproverComment' => '',
			'UserApprovers' => [],
			'UserRejecters' => [],
		];

		$this->SetPropertiesTypes([
			'Comments' => ['Type' => 'string'],
			'VotedCount' => ['Type' => 'int'],
			'TotalCount' => ['Type' => 'int'],
			'LastApprover' => ['Type' => 'user'],
			'LastApproverComment' => ['Type' => 'string'],
			'UserApprovers' => ['Type' => 'user', 'Multiple' => true],
			'UserRejecters' => ['Type' => 'user', 'Multiple' => true],
		]);
	}

	public function execute()
	{
		if ($this->isInEventActivityMode)
		{
			return CBPActivityExecutionStatus::Closed;
		}

		$this->Subscribe($this);
		$this->isInEventActivityMode = false;

		if (!$this->finished && empty($this->tasks))
		{
			// никого нет в составе — считаем согласованным, чтобы процесс не завис
			$this->writeToTrackingService('Состав согласующих пуст — согласование пропущено');
			$this->complete(true);
		}

		return CBPActivityExecutionStatus::Executing;
	}

	public function Subscribe(IBPActivityExternalEventListener $eventHandler)
	{
		$this->isInEventActivityMode = true;
		$this->tasks = [];
		$this->results = [];
		$this->finished = false;

		$users = $this->readApprovers();
		foreach ($users as $userId)
		{
			$this->tasks[$userId] = $this->createUserTask($userId);
		}
		$this->TotalCount = count($users);

		$this->workflow->addEventHandler($this->name, $eventHandler);

		$this->writeRoute(true);
		$this->refreshFields(
			$users ? 'Задания выданы: ' . $this->namesOf($users) : null
		);
	}

	public function Unsubscribe(IBPActivityExternalEventListener $eventHandler)
	{
		$taskService = $this->workflow->GetService('TaskService');
		foreach ($this->tasks as $taskId)
		{
			$taskService->DeleteTask($taskId);
		}
		$this->tasks = [];

		$this->workflow->RemoveEventHandler($this->name, $eventHandler);
		$this->writeRoute(false);
	}

	public function Cancel()
	{
		if (!$this->isInEventActivityMode && !empty($this->tasks))
		{
			$this->Unsubscribe($this);
		}

		for ($i = count($this->arActivities) - 1; $i >= 0; $i--)
		{
			$activity = $this->arActivities[$i];
			if ($activity->executionStatus == CBPActivityExecutionStatus::Executing)
			{
				$this->workflow->CancelActivity($activity);

				return CBPActivityExecutionStatus::Canceling;
			}

			if (
				($activity->executionStatus == CBPActivityExecutionStatus::Canceling)
				|| ($activity->executionStatus == CBPActivityExecutionStatus::Faulting)
			)
			{
				return CBPActivityExecutionStatus::Canceling;
			}

			if ($activity->executionStatus == CBPActivityExecutionStatus::Closed)
			{
				return CBPActivityExecutionStatus::Closed;
			}
		}

		return CBPActivityExecutionStatus::Closed;
	}

	public function OnExternalEvent($arEventParameters = [])
	{
		if ($this->executionStatus == CBPActivityExecutionStatus::Closed || $this->finished)
		{
			return;
		}

		// сигнал от обработчика: состав в поле документа изменили
		if (!empty($arEventParameters['SYNC']))
		{
			$this->syncApprovers();

			return;
		}

		if (!array_key_exists('USER_ID', $arEventParameters) || intval($arEventParameters['USER_ID']) <= 0)
		{
			return;
		}
		if (!array_key_exists('APPROVE', $arEventParameters))
		{
			return;
		}

		$userId = intval($arEventParameters['USER_ID']);
		$realUserId = !empty($arEventParameters['REAL_USER_ID']) ? intval($arEventParameters['REAL_USER_ID']) : $userId;
		$approve = (bool)$arEventParameters['APPROVE'];
		$comment = (string)($arEventParameters['COMMENT'] ?? '');

		if (!isset($this->tasks[$userId]))
		{
			return;
		}

		$taskService = $this->workflow->GetService('TaskService');
		$taskId = $this->tasks[$userId];
		$taskService->markCompleted(
			$taskId,
			$realUserId,
			$approve ? CBPTaskUserStatus::Yes : CBPTaskUserStatus::No
		);
		$taskService->Update(
			$taskId,
			['STATUS' => $approve ? CBPTaskStatus::CompleteYes : CBPTaskStatus::CompleteNo]
		);
		unset($this->tasks[$userId]);

		$this->results[$userId] = $approve;
		$this->LastApprover = 'user_' . $realUserId;
		$this->LastApproverComment = $comment;
		$this->Comments .= $this->userName($realUserId) . ': '
			. ($approve ? 'согласовано' : 'отправлено на доработку')
			. ($comment !== '' ? ' — ' . $comment : '')
			. "\n";
		$this->VotedCount = count($this->results);

		$this->writeToTrackingService(
			'{=user:user_' . $realUserId . '} '
			. ($approve ? 'согласовал' : 'отправил на доработку')
			. ($comment !== '' ? ': ' . $comment : ''),
			$realUserId
		);

		$this->refreshFields(
			$this->userName($realUserId) . ($approve ? ' согласовал' : ' отправил на доработку')
			. ($comment !== '' ? ' (' . $comment . ')' : '')
		);

		if (!$approve)
		{
			$this->complete(false);

			return;
		}

		if (empty($this->tasks))
		{
			$this->complete(true);
		}
	}

	/**
	 * Сверка состава в поле документа с тем, что уже выдано.
	 * Новым выдаём задание, убранным снимаем, остальных не трогаем.
	 */
	private function syncApprovers(): void
	{
		$new = $this->readApprovers();
		$this->writeToTrackingService(
			'Получен сигнал об изменении состава. Состав в поле: [' . implode(', ', $new) . ']'
			. '; выданные задания: [' . implode(', ', array_keys($this->tasks)) . ']'
			. '; уже решили: [' . implode(', ', array_keys($this->results)) . ']'
		);
		if (empty($new))
		{
			// защита: случайно очистили поле — не считаем это «все согласовали»
			$this->writeToTrackingService('Пустой состав согласующих проигнорирован');

			return;
		}

		$taskService = $this->workflow->GetService('TaskService');
		$added = [];
		$removed = [];

		foreach ($new as $userId)
		{
			if (!isset($this->tasks[$userId]) && !array_key_exists($userId, $this->results))
			{
				$this->tasks[$userId] = $this->createUserTask($userId);
				$added[] = $userId;
			}
		}
		foreach (array_keys($this->tasks) as $userId)
		{
			if (!in_array($userId, $new, true))
			{
				$taskService->DeleteTask($this->tasks[$userId]);
				unset($this->tasks[$userId]);
				$removed[] = $userId;
			}
		}

		if (!$added && !$removed)
		{
			return;
		}

		$this->TotalCount = count($new);

		$parts = [];
		if ($added)
		{
			$parts[] = 'добавлены: ' . $this->namesOf($added);
		}
		if ($removed)
		{
			$parts[] = 'исключены: ' . $this->namesOf($removed);
		}
		$line = 'Изменён состав согласующих — ' . implode('; ', $parts);
		$this->writeToTrackingService($line);
		$this->refreshFields($line);

		if (empty($this->tasks))
		{
			$this->complete(true);
		}
	}

	private function complete(bool $approve): void
	{
		$this->finished = true;
		$this->Unsubscribe($this);

		$approvers = [];
		$rejecters = [];
		foreach ($this->results as $userId => $vote)
		{
			if ($vote)
			{
				$approvers[] = 'user_' . $userId;
			}
			else
			{
				$rejecters[] = 'user_' . $userId;
			}
		}
		$this->UserApprovers = $approvers;
		$this->UserRejecters = $rejecters;

		$this->refreshFields(null);

		if ($approve)
		{
			$this->ExecuteOnApprove();
		}
		else
		{
			$this->ExecuteOnNonApprove();
		}
	}

	protected function ExecuteOnApprove()
	{
		$this->outputPortId = 0;
		$this->writeToTrackingService('Согласовано всеми');

		if (count($this->arActivities) <= 0)
		{
			$this->workflow->closeActivity($this);

			return;
		}

		$activity = $this->arActivities[0];
		$activity->AddStatusChangeHandler(self::ClosedEvent, $this);
		$this->workflow->executeActivity($activity);
	}

	protected function ExecuteOnNonApprove()
	{
		$this->outputPortId = 1;
		$this->writeToTrackingService('Отправлено на доработку');

		if (count($this->arActivities) <= 1)
		{
			$this->workflow->closeActivity($this);

			return;
		}

		$activity = $this->arActivities[1];
		$activity->AddStatusChangeHandler(self::ClosedEvent, $this);
		$this->workflow->executeActivity($activity);
	}

	protected function OnEvent(CBPActivity $sender)
	{
		$sender->removeStatusChangeHandler(self::ClosedEvent, $this);
		$this->workflow->closeActivity($this);
	}

	protected function ReInitialize()
	{
		parent::ReInitialize();

		$this->tasks = [];
		$this->results = [];
		$this->finished = false;
		$this->Comments = '';
		$this->VotedCount = 0;
		$this->TotalCount = 0;
		$this->LastApprover = null;
		$this->LastApproverComment = '';
		$this->UserApprovers = [];
		$this->UserRejecters = [];
	}

	// ---------------------------------------------------------------- вспомогательное

	/** @return int[] */
	private function readApprovers(): array
	{
		$field = (string)$this->ApproversField;
		if ($field === '')
		{
			return [];
		}

		$documentId = $this->GetDocumentId();
		$documentService = $this->workflow->GetService('DocumentService');
		$document = $documentService->getDocument($documentId, $this->GetDocumentType(), [$field]);

		$value = $document[$field] ?? [];
		if (!is_array($value))
		{
			$value = [$value];
		}
		$users = CBPHelper::extractUsers($value, $documentId, false);

		return array_values(array_unique(array_map('intval', $users)));
	}

	private function createUserTask(int $userId): int
	{
		$documentId = $this->GetDocumentId();
		$documentService = $this->workflow->GetService('DocumentService');

		$showComment = $this->ShowComment === 'N' ? 'N' : 'Y';
		$parameters = [
			'DOCUMENT_ID' => $documentId,
			'DOCUMENT_URL' => $documentService->getDocumentAdminPage($documentId),
			'TaskButton1Message' => $this->text('TaskButton1Message', 'Согласовать'),
			'TaskButton2Message' => $this->text('TaskButton2Message', 'Отправить на доработку'),
			'CommentLabelMessage' => $this->text('CommentLabelMessage', 'Комментарий'),
			'ShowComment' => $showComment,
			'CommentRequired' => $this->isPropertyExists('CommentRequired') ? $this->CommentRequired : 'N',
			'AccessControl' => 'N',
			'ApproveType' => 'all',
		];

		/** @var CBPTaskService $taskService */
		$taskService = $this->workflow->GetService('TaskService');

		return (int)$taskService->createTask([
			'USERS' => [$userId],
			'WORKFLOW_ID' => $this->getWorkflowInstanceId(),
			'ACTIVITY' => 'DynamicApproveActivity',
			'ACTIVITY_NAME' => $this->name,
			'OVERDUE_DATE' => null,
			'NAME' => $this->Name,
			'DESCRIPTION' => $this->Description,
			'PARAMETERS' => $parameters,
			'IS_INLINE' => $showComment === 'Y' ? 'N' : 'Y',
			'DELEGATION_TYPE' => (int)$this->DelegationType,
			'DOCUMENT_NAME' => $documentService->getDocumentName($documentId),
		]);
	}

	private function text(string $property, string $default): string
	{
		$value = $this->isPropertyExists($property) ? CBPHelper::stringify($this->$property) : '';

		return CBPHelper::isEmptyValue($value) ? $default : (string)$value;
	}

	private function userName(int $userId): string
	{
		$user = CUser::GetByID($userId)->Fetch();
		if (!$user)
		{
			return 'user_' . $userId;
		}

		return CUser::FormatName(CSite::GetNameFormat(false), $user);
	}

	/** @param int[] $userIds */
	private function namesOf(array $userIds): string
	{
		return implode(', ', array_map(fn($id) => $this->userName((int)$id), $userIds));
	}

	/** Записать «служебный адрес» в поле документа, чтобы обработчик знал, кому слать событие. */
	private function writeRoute(bool $on): void
	{
		$field = (string)$this->RouteField;
		if ($field === '')
		{
			return;
		}
		$this->writeFields([
			$field => $on ? $this->getWorkflowInstanceId() . '|' . $this->name : '',
		]);
	}

	/** Обновить поля «Ожидает у», «Согласовали», «История». */
	private function refreshFields(?string $historyLine): void
	{
		$fields = [];

		if ((string)$this->PendingField !== '')
		{
			$fields[$this->PendingField] = array_map(fn($id) => 'user_' . $id, array_keys($this->tasks));
		}
		if ((string)$this->DoneField !== '')
		{
			$done = [];
			foreach ($this->results as $userId => $vote)
			{
				if ($vote)
				{
					$done[] = 'user_' . $userId;
				}
			}
			$fields[$this->DoneField] = $done;
		}
		if ($historyLine !== null && (string)$this->HistoryField !== '')
		{
			$field = (string)$this->HistoryField;
			$documentService = $this->workflow->GetService('DocumentService');
			$document = $documentService->getDocument($this->GetDocumentId(), $this->GetDocumentType(), [$field]);
			$current = $document[$field] ?? '';
			if (is_array($current))
			{
				$current = implode("\n", $current);
			}
			$fields[$field] = trim($current . "\n" . date('d.m.Y H:i') . ' — ' . $historyLine);
		}

		if ($fields)
		{
			$this->writeFields($fields);
		}
	}

	private function writeFields(array $fields): void
	{
		$documentService = $this->workflow->GetService('DocumentService');
		$guard = \Bitrix\Main\Loader::includeModule('luggar.docgen')
			&& class_exists(\Luggar\Docgen\Bizproc\DynamicApproveSync::class);
		if ($guard)
		{
			\Luggar\Docgen\Bizproc\DynamicApproveSync::$silent = true;
		}
		try
		{
			$documentService->UpdateDocument($this->GetDocumentId(), $fields);
		}
		finally
		{
			if ($guard)
			{
				\Luggar\Docgen\Bizproc\DynamicApproveSync::$silent = false;
			}
		}
	}

	// ---------------------------------------------------------------- форма задания

	public static function ShowTaskForm($arTask, $userId, $userName = '')
	{
		$form = '';
		if (($arTask['PARAMETERS']['ShowComment'] ?? 'Y') !== 'N')
		{
			$form .=
				'<tr><td valign="top" width="40%" align="right" class="bizproc-field-name">'
				. htmlspecialcharsbx($arTask['PARAMETERS']['CommentLabelMessage'] ?: 'Комментарий')
				. ':</td><td valign="top" width="60%" class="bizproc-field-value">'
				. '<textarea rows="3" cols="50" name="task_comment"></textarea></td></tr>';
		}

		$buttons =
			'<input type="submit" name="approve" value="' . htmlspecialcharsbx($arTask['PARAMETERS']['TaskButton1Message'] ?: 'Согласовать') . '"/>'
			. '<input type="submit" name="nonapprove" value="' . htmlspecialcharsbx($arTask['PARAMETERS']['TaskButton2Message'] ?: 'Отправить на доработку') . '"/>';

		return [$form, $buttons];
	}

	public static function getTaskControls($task)
	{
		$controls = [
			'BUTTONS' => [
				[
					'TYPE' => 'submit',
					'TARGET_USER_STATUS' => CBPTaskUserStatus::Yes,
					'NAME' => 'approve',
					'VALUE' => 'Y',
					'TEXT' => $task['PARAMETERS']['TaskButton1Message'] ?: 'Согласовать',
				],
				[
					'TYPE' => 'submit',
					'TARGET_USER_STATUS' => CBPTaskUserStatus::No,
					'NAME' => 'nonapprove',
					'VALUE' => 'Y',
					'TEXT' => $task['PARAMETERS']['TaskButton2Message'] ?: 'Отправить на доработку',
				],
			],
		];

		if (($task['PARAMETERS']['ShowComment'] ?? 'N') !== 'N')
		{
			$controls['FIELDS'] = [
				[
					'Id' => 'task_comment',
					'Type' => 'text',
					'Name' => $task['PARAMETERS']['CommentLabelMessage'] ?: 'Комментарий',
					'Required' => (($task['PARAMETERS']['CommentRequired'] ?? '') === 'Y'),
					'Description' => match ($task['PARAMETERS']['CommentRequired'] ?? '')
					{
						'YA' => 'Комментарий обязателен при согласовании',
						'YR' => 'Комментарий обязателен при отправке на доработку',
						default => '',
					},
				],
			];
		}

		return $controls;
	}

	public static function PostTaskForm($arTask, $userId, $arRequest, &$arErrors, $userName = '', $realUserId = null)
	{
		self::$errors = new ErrorCollection();
		$arErrors = [];

		try
		{
			$userId = intval($userId);
			if ($userId <= 0)
			{
				throw new CBPArgumentNullException('userId');
			}

			$arEventParameters = [
				'USER_ID' => $userId,
				'REAL_USER_ID' => $realUserId,
				'USER_NAME' => $userName,
				'COMMENT' => trim($arRequest['fields']['task_comment'] ?? ($arRequest['task_comment'] ?? '')),
			];

			if (
				(isset($arRequest['approve']) && $arRequest['approve'] <> '')
				|| (isset($arRequest['INLINE_USER_STATUS']) && $arRequest['INLINE_USER_STATUS'] == CBPTaskUserStatus::Yes)
			)
			{
				$arEventParameters['APPROVE'] = true;
			}
			elseif (
				(isset($arRequest['nonapprove']) && $arRequest['nonapprove'] <> '')
				|| (isset($arRequest['INLINE_USER_STATUS']) && $arRequest['INLINE_USER_STATUS'] == CBPTaskUserStatus::No)
			)
			{
				$arEventParameters['APPROVE'] = false;
			}
			else
			{
				throw new CBPNotSupportedException('Не выбрано действие');
			}

			$required = $arTask['PARAMETERS']['CommentRequired'] ?? 'N';
			if (
				($arTask['PARAMETERS']['ShowComment'] ?? 'Y') === 'Y'
				&& $arEventParameters['COMMENT'] === ''
				&& (
					$required === 'Y'
					|| ($required === 'YA' && $arEventParameters['APPROVE'])
					|| ($required === 'YR' && !$arEventParameters['APPROVE'])
				)
			)
			{
				self::$errors->setError(new Error('Заполните комментарий', 0, 'task_comment'));
			}

			if (static::hasErrors())
			{
				foreach (static::getErrors() as $error)
				{
					$arErrors[] = [
						'code' => $error->getCode(),
						'message' => $error->getMessage(),
						'file' => null,
						'customData' => $error->getCustomData(),
					];
				}

				return false;
			}

			CBPRuntime::SendExternalEvent($arTask['WORKFLOW_ID'], $arTask['ACTIVITY_NAME'], $arEventParameters);

			return true;
		}
		catch (Exception $e)
		{
			$arErrors[] = [
				'code' => $e->getCode(),
				'message' => $e->getMessage(),
				'file' => $e->getFile() . ' [' . $e->getLine() . ']',
			];
		}

		return false;
	}

	// ---------------------------------------------------------------- настройки в конструкторе

	private static function propertyMap(): array
	{
		return [
			'approvers_field' => 'ApproversField',
			'approve_name' => 'Name',
			'approve_description' => 'Description',
			'task_button1_message' => 'TaskButton1Message',
			'task_button2_message' => 'TaskButton2Message',
			'comment_label_message' => 'CommentLabelMessage',
			'show_comment' => 'ShowComment',
			'comment_required' => 'CommentRequired',
			'delegation_type' => 'DelegationType',
			'pending_field' => 'PendingField',
			'done_field' => 'DoneField',
			'history_field' => 'HistoryField',
			'route_field' => 'RouteField',
		];
	}

	public static function validateProperties($arTestProperties = [], CBPWorkflowTemplateUser $user = null)
	{
		$errors = [];

		if (empty($arTestProperties['ApproversField']))
		{
			$errors[] = [
				'code' => 'NotExist',
				'parameter' => 'ApproversField',
				'message' => 'Не выбрано поле с составом согласующих',
			];
		}
		if (empty($arTestProperties['Name']))
		{
			$errors[] = [
				'code' => 'NotExist',
				'parameter' => 'Name',
				'message' => 'Не указано название задания',
			];
		}

		return array_merge($errors, parent::validateProperties($arTestProperties, $user));
	}

	public static function GetPropertiesDialog(
		$documentType,
		$activityName,
		$arWorkflowTemplate,
		$arWorkflowParameters,
		$arWorkflowVariables,
		$arCurrentValues = null,
		$formName = ''
	)
	{
		$runtime = CBPRuntime::getRuntime();
		$map = array_flip(self::propertyMap()); // Property => form key

		if (!is_array($arCurrentValues))
		{
			$arCurrentValues = [];
			$currentActivity = &CBPWorkflowTemplateLoader::FindActivityByName($arWorkflowTemplate, $activityName);
			foreach ($map as $property => $key)
			{
				$arCurrentValues[$key] = $currentActivity['Properties'][$property] ?? '';
			}
		}

		if (($arCurrentValues['task_button1_message'] ?? '') === '')
		{
			$arCurrentValues['task_button1_message'] = 'Согласовать';
		}
		if (($arCurrentValues['task_button2_message'] ?? '') === '')
		{
			$arCurrentValues['task_button2_message'] = 'Отправить на доработку';
		}
		if (($arCurrentValues['comment_label_message'] ?? '') === '')
		{
			$arCurrentValues['comment_label_message'] = 'Комментарий';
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
	)
	{
		$arErrors = [];
		$properties = [];

		foreach (self::propertyMap() as $key => $property)
		{
			if (!empty($arCurrentValues[$key . '_X']))
			{
				$properties[$property] = $arCurrentValues[$key . '_X'];
			}
			else
			{
				$properties[$property] = $arCurrentValues[$key] ?? null;
			}
		}

		$arErrors = self::validateProperties(
			$properties,
			new CBPWorkflowTemplateUser(CBPWorkflowTemplateUser::CurrentUser)
		);
		if (count($arErrors) > 0)
		{
			return false;
		}

		$currentActivity = &CBPWorkflowTemplateLoader::FindActivityByName($arWorkflowTemplate, $activityName);
		$currentActivity['Properties'] = $properties;

		return true;
	}
}
