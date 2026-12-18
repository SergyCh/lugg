<?php

/**
 * Согласование с динамическим составом.
 *
 * ЧЕРНОВИК. На портале не запускался. Написан по образцу штатного ApproveActivity
 * (bizproc 26.700.0): те же вызовы createTask / markCompleted / DeleteTask / SendExternalEvent.
 *
 * Идея: на каждого согласующего создаётся отдельное задание в рамках ОДНОГО процесса.
 * Состав берётся из поля документа. Когда состав в поле меняют, обработчик события элемента
 * (модуль luggar.docgen, класс Luggar\DocGen\DynamicApprove\RouteSync) шлёт активности внешнее событие SYNC, и активность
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
	private $cancelled = false;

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
			'SignOnly' => 'N',           // Y: только «Подписать», без кнопки доработки и галочки перезапуска
			'Sequential' => 'N',         // Y: задания выдаются по очереди в порядке поля, следующему после решения предыдущего
			'TailUsers' => '',           // «хвост» очереди: эти пользователи (если они в составе) идут в конце в заданном порядке
			'ReminderDays' => 0,         // >0: одно напоминание согласующему через N рабочих дней после выдачи задания
			'DelegationType' => 0,
			'PendingField' => '',        // поле «Ожидает у»
			'DoneField' => '',           // поле «Согласовали»
			'HistoryField' => '',        // поле «История»
			'RouteField' => '',          // служебное поле «адрес активности» для обработчика
			'CancelField' => '',         // поле «Завершить досрочно» (Y)
			'ResetField' => '',          // поле «Сбросить голоса при доработке» (Y), его ставит чекбокс в задании
			'LogField' => '',            // поле «Журнал решений» (JSON) для листа согласования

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

		if (!$this->finished && empty($this->tasks) && !empty($this->results))
		{
			// все из состава уже согласовали в прошлом круге (до доработки): повторно не спрашиваем
			$this->writeToTrackingService('Все из состава уже согласовали ранее');
			$this->complete(true);
		}
		elseif (!$this->finished && empty($this->tasks))
		{
			// никого нет в составе — считаем согласованным, чтобы процесс не завис
			// не согласовываем «молча»: без согласующих документ не может считаться согласованным
			$this->writeToTrackingService('Состав согласующих пуст — согласование невозможно');
			$this->LastApproverComment = 'Не определены согласующие';
			$this->refreshFields('ОШИБКА: состав согласующих пуст, согласование не выдано');
			$this->complete(false);
		}

		return CBPActivityExecutionStatus::Executing;
	}

	public function Subscribe(IBPActivityExternalEventListener $eventHandler)
	{
		$this->isInEventActivityMode = true;
		$this->tasks = [];
		$this->results = [];
		$this->finished = false;
		$this->cancelled = false;

		$users = $this->readApprovers();

		// кто уже согласовал в предыдущем круге (до доработки) и ещё в составе — тем задание не выдаём
		foreach ($this->readDone($users) as $userId)
		{
			$this->results[$userId] = true;
		}
		$toAsk = [];
		foreach ($users as $userId)
		{
			if (!array_key_exists($userId, $this->results))
			{
				$this->tasks[$userId] = $this->createUserTask($userId);
				$toAsk[] = $userId;
				if ($this->isSequential())
				{
					break;
				}
			}
		}
		$this->TotalCount = count($users);
		$this->VotedCount = count($this->results);

		// журнал решений: оставляем только действующие «согласовано»; прошлые «на доработку» и голоса сброшенных удаляем
		$journal = $this->readJournal();
		foreach ($journal as $userId => $entry)
		{
			if ($entry['d'] !== 'approved' || empty($this->results[$userId]))
			{
				unset($journal[$userId]);
			}
		}
		$this->writeJournal($journal);

		$this->workflow->addEventHandler($this->name, $eventHandler);

		$this->writeRoute(true);
		$this->refreshFields(
			$toAsk
				? 'Задания выданы: ' . $this->namesOf($toAsk)
					. ($this->results ? ' (уже согласовали: ' . $this->namesOf(array_keys($this->results)) . ')' : '')
				: null
		);
	}

	public function Unsubscribe(IBPActivityExternalEventListener $eventHandler)
	{
		$taskService = $this->workflow->GetService('TaskService');
		foreach ($this->tasks as $taskId)
		{
			$taskService->DeleteTask($taskId);
			$this->unremind((int)$taskId);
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

		$eventUserId = intval($arEventParameters['USER_ID']);
		$realUserId = !empty($arEventParameters['REAL_USER_ID']) ? intval($arEventParameters['REAL_USER_ID']) : $eventUserId;
		$approve = (bool)$arEventParameters['APPROVE'];
		$comment = (string)($arEventParameters['COMMENT'] ?? '');
		$restartAll = !empty($arEventParameters['RESTART_ALL']);

		// задание могли делегировать: решение пришло от нового исполнителя, а место в маршруте — прежнего
		$userId = $this->slotFor($eventUserId, (int)($arEventParameters['TASK_ID'] ?? 0));
		if ($userId === null)
		{
			return;
		}
		$delegated = $userId !== $eventUserId;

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
		$this->unremind((int)$taskId);

		$this->results[$userId] = $approve;
		$this->LastApprover = 'user_' . $realUserId;
		$this->LastApproverComment = $comment;
		$this->Comments .= $this->userName($realUserId) . ': '
			. ($approve ? 'согласовано' : 'отправлено на доработку')
			. ($comment !== '' ? ' — ' . $comment : '')
			. "\n";
		$this->VotedCount = count($this->results);

		$journal = $this->readJournal();
		$journal[$userId] = [
			'u' => $userId,
			'by' => $realUserId,
			'd' => $approve ? 'approved' : 'rework',
			't' => $this->nowLocal(),
			'c' => $comment,
		];
		$this->writeJournal($journal);

		$this->writeToTrackingService(
			'{=user:user_' . $realUserId . '} '
			. ($approve ? 'согласовал' : 'отправил на доработку')
			. ($comment !== '' ? ': ' . $comment : ''),
			$realUserId
		);

		$this->refreshFields(
			$this->userName($realUserId) . ($approve ? ' согласовал' : ' отправил на доработку')
			. ($delegated ? ' (задание делегировано, за ' . $this->userName($userId) . ')' : '')
			. ($comment !== '' ? ' (' . $comment . ')' : '')
		);

		if (!$approve)
		{
			// чекбокс «перезапустить для всех» → поле, по нему шаблон решит, сбрасывать ли голоса
			if ((string)$this->ResetField !== '')
			{
				$this->writeFields([(string)$this->ResetField => $restartAll ? $this->yesValue((string)$this->ResetField) : '']);
			}
			$this->complete(false);

			return;
		}

		if (empty($this->tasks) && !$this->advance())
		{
			$this->complete(true);
		}
	}

	/**
	 * Чьё место в маршруте занимает решение пользователя $userId.
	 * Обычно это он сам. Если администратор делегировал задание (меню «Делегировать» в списке заданий),
	 * Битрикс переназначает задание на другого сотрудника, а активность по-прежнему хранит его под прежним
	 * согласующим: ищем по ID задания (передаётся из формы) и проверяем, что задание сейчас у этого пользователя.
	 */
	private function slotFor(int $userId, int $taskId): ?int
	{
		// сначала по ID задания: если делегировали тому, кто сам есть в маршруте, решение по делегированному
		// заданию не должно засчитаться в его собственное место
		if ($taskId > 0)
		{
			$slot = array_search($taskId, $this->tasks, false);
			if ($slot !== false)
			{
				return ((int)$slot === $userId || in_array($userId, $this->taskAssignees($taskId), true)) ? (int)$slot : null;
			}
		}
		if (isset($this->tasks[$userId]))
		{
			return $userId;
		}
		// форма без ID задания (старые формы, массовое действие) — ищем среди выданных заданий
		foreach ($this->tasks as $slot => $tid)
		{
			if (in_array($userId, $this->taskAssignees((int)$tid), true))
			{
				return (int)$slot;
			}
		}

		return null;
	}

	/** Кому задание назначено сейчас (после делегирования — новый исполнитель). @return int[] */
	private function taskAssignees(int $taskId): array
	{
		if ($taskId <= 0)
		{
			return [];
		}
		try
		{
			$res = \Bitrix\Main\Application::getConnection()->query(
				'SELECT USER_ID FROM b_bp_task_user WHERE TASK_ID = ' . $taskId . ' AND STATUS = ' . (int)CBPTaskUserStatus::Waiting
			);
			$out = [];
			while ($row = $res->fetch())
			{
				$out[] = (int)$row['USER_ID'];
			}

			return $out;
		}
		catch (\Throwable $e)
		{
			return [];
		}
	}

	/**
	 * Сверка состава в поле документа с тем, что уже выдано.
	 * Новым выдаём задание, убранным снимаем, остальных не трогаем.
	 */
	private function syncApprovers(): void
	{
		if ($this->isCancelRequested())
		{
			$this->cancelled = true;
			$this->refreshFields('Согласование завершено досрочно');
			$this->complete(false);

			return;
		}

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
				if ($this->isSequential())
				{
					// последовательный режим: новый встанет в очередь, задание получит в свой черёд
					$added[] = $userId;
					continue;
				}
				$this->tasks[$userId] = $this->createUserTask($userId);
				$added[] = $userId;
			}
		}
		foreach (array_keys($this->tasks) as $userId)
		{
			if (!in_array($userId, $new, true))
			{
				$taskService->DeleteTask($this->tasks[$userId]);
				$this->unremind((int)$this->tasks[$userId]);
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

		if (empty($this->tasks) && !$this->advance())
		{
			$this->complete(true);
		}
	}

	private function isSequential(): bool
	{
		return $this->isPropertyExists('Sequential') && $this->Sequential === 'Y';
	}

	/**
	 * Последовательный режим: если активных заданий нет, выдаёт задание первому в порядке поля, кто ещё не решил.
	 * @return bool true, если задание выдано (согласование продолжается)
	 */
	private function advance(): bool
	{
		if (!$this->isSequential() || !empty($this->tasks))
		{
			return false;
		}
		foreach ($this->readApprovers() as $userId)
		{
			if (!array_key_exists($userId, $this->results))
			{
				$this->tasks[$userId] = $this->createUserTask($userId);
				$this->TotalCount = count(array_unique(array_merge($this->readApprovers(), array_keys($this->results))));
				$this->refreshFields('Задание выдано следующему: ' . $this->userName($userId));

				return true;
			}
		}

		return false;
	}

	private function remind(int $taskId, int $userId): void
	{
		$days = $this->isPropertyExists('ReminderDays') ? (int)$this->ReminderDays : 0;
		if ($days <= 0)
		{
			return;
		}
		try
		{
			if (!$this->reminderAvailable())
			{
				throw new \RuntimeException('класс Reminder не найден: обновите модуль luggar.docgen до 0.4.1 (каталог lib/dynamicapprove)');
			}
			\Luggar\DocGen\DynamicApprove\Reminder::register((string)$this->getWorkflowInstanceId(), $taskId, $userId, $days);
		}
		catch (\Throwable $e)
		{
			$this->writeToTrackingService('Напоминание не поставлено: ' . $e->getMessage());
		}
	}

	private function unremind(int $taskId): void
	{
		if ($taskId > 0 && $this->isPropertyExists('ReminderDays') && (int)$this->ReminderDays > 0)
		{
			try
			{
				if ($this->reminderAvailable())
				{
					\Luggar\DocGen\DynamicApprove\Reminder::cancel($taskId);
				}
			}
			catch (\Throwable $e)
			{
				$this->writeToTrackingService('Напоминание не снято: ' . $e->getMessage());
			}
		}
	}

	/** Текущее время в часовом поясе пользователя (а не сервера), формат дд.мм.гггг чч:мм. */
	private function nowLocal(): string
	{
		try
		{
			return \Bitrix\Main\Type\DateTime::createFromTimestamp(time())->toUserTime()->format('d.m.Y H:i');
		}
		catch (\Throwable $e)
		{
			return date('d.m.Y H:i');
		}
	}

	private function reminderAvailable(): bool
	{
		\Bitrix\Main\Loader::includeModule('luggar.docgen');

		return class_exists(\Luggar\DocGen\DynamicApprove\Reminder::class);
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
		$this->writeToTrackingService($this->cancelled ? 'Завершено досрочно' : 'Отправлено на доработку');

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
		$this->cancelled = false;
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
		$users = array_values(array_unique(array_map('intval', $users)));

		return $this->applyTail($users);
	}

	/**
	 * Порядок очереди не зависит от того, как поле хранит значения: пользователи из TailUsers
	 * (например, финансовый и генеральный директор) переносятся в конец в заданном порядке.
	 * @param int[] $users
	 * @return int[]
	 */
	private function applyTail(array $users): array
	{
		$raw = $this->isPropertyExists('TailUsers') ? $this->TailUsers : '';
		$raw = is_array($raw) ? implode(' ', array_map('strval', $raw)) : (string)$raw;
		if (trim($raw) === '' || !preg_match_all('/(?:user_)?(\d+)/', $raw, $m))
		{
			return $users;
		}
		$tail = array_values(array_intersect(array_unique(array_map('intval', $m[1])), $users));
		if (!$tail)
		{
			return $users;
		}

		return array_values(array_merge(array_diff($users, $tail), $tail));
	}

	/** Согласовавшие в прошлом круге, которые всё ещё в составе (поле «Согласовали»). @return int[] */
	private function readDone(array $currentUsers): array
	{
		$field = (string)$this->DoneField;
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
		$done = array_map('intval', CBPHelper::extractUsers($value, $documentId, false));

		return array_values(array_intersect($done, $currentUsers));
	}

	/**
	 * Журнал решений из поля документа (JSON-массив записей u, by, d, t, c).
	 * @return array<int,array{u:int,by:int,d:string,t:string,c:string}> userId => запись
	 */
	private function readJournal(): array
	{
		$field = (string)$this->LogField;
		if ($field === '')
		{
			return [];
		}

		$documentService = $this->workflow->GetService('DocumentService');
		$document = $documentService->getDocument($this->GetDocumentId(), $this->GetDocumentType(), [$field]);
		$value = $document[$field] ?? '';
		if (is_array($value))
		{
			$value = $value['TEXT'] ?? implode('', array_map('strval', $value));
		}
		$list = json_decode(trim((string)$value), true);
		if (!is_array($list))
		{
			return [];
		}

		$journal = [];
		foreach ($list as $e)
		{
			if (is_array($e) && (int)($e['u'] ?? 0) > 0)
			{
				$journal[(int)$e['u']] = [
					'u' => (int)$e['u'],
					'by' => (int)($e['by'] ?? $e['u']),
					'd' => (string)($e['d'] ?? ''),
					't' => (string)($e['t'] ?? ''),
					'c' => (string)($e['c'] ?? ''),
				];
			}
		}

		return $journal;
	}

	private function writeJournal(array $journal): void
	{
		$field = (string)$this->LogField;
		if ($field === '')
		{
			return;
		}
		$this->writeFields([$field => json_encode(array_values($journal), JSON_UNESCAPED_UNICODE)]);
	}

	/** Выставлено ли в документе «Завершить досрочно» = Y. */
	private function isCancelRequested(): bool
	{
		$field = (string)$this->CancelField;
		if ($field === '')
		{
			return false;
		}

		$documentService = $this->workflow->GetService('DocumentService');
		$document = $documentService->getDocument($this->GetDocumentId(), $this->GetDocumentType(), [$field]);
		$value = $document[$field] ?? '';
		if (is_array($value))
		{
			$value = reset($value);
		}

		return !in_array(strtoupper(trim((string)$value)), ['', 'N', '0', 'FALSE', 'НЕТ'], true);
	}

	/** Значение «Да» для поля-флажка (список с одним пунктом): ключ пункта, иначе 'Y'. */
	private function yesValue(string $field): string
	{
		$documentService = $this->workflow->GetService('DocumentService');
		$fields = $documentService->GetDocumentFields($this->GetDocumentType());
		$options = $fields[$field]['Options'] ?? null;
		if (is_array($options) && $options)
		{
			if (array_key_exists('Y', $options))
			{
				return 'Y';
			}

			return (string)array_key_first($options);
		}

		return 'Y';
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
			'SignOnly' => ($this->isPropertyExists('SignOnly') && $this->SignOnly === 'Y') ? 'Y' : 'N',
			'AccessControl' => 'N',
			'ApproveType' => 'all',
		];

		/** @var CBPTaskService $taskService */
		$taskService = $this->workflow->GetService('TaskService');

		$taskId = (int)$taskService->createTask([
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
		$this->remind($taskId, $userId);

		return $taskId;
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
			$pending = [];
			foreach ($this->tasks as $id => $taskId)
			{
				foreach ($this->taskAssignees((int)$taskId) ?: [$id] as $assignee)
				{
					$pending['user_' . $assignee] = true;
				}
			}
			$fields[$this->PendingField] = array_keys($pending);
		}
		if ((string)$this->DoneField !== '')
		{
			$done = [];
			foreach ($this->results as $userId => $vote)
			{
				if ($vote)
				{
					// здесь — согласующий по маршруту (а не тот, кому делегировали): по этому полю
					// после доработки определяется, кому задание повторно не выдавать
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
			$fields[$field] = trim($current . "\n" . $this->nowLocal() . ' — ' . $historyLine);
		}

		if ($fields)
		{
			$this->writeFields($fields);
		}
	}

	private function writeFields(array $fields): void
	{
		$documentService = $this->workflow->GetService('DocumentService');
		$guard = \Bitrix\Main\Loader::includeModule('luggar.docgen');
		if ($guard)
		{
			\Luggar\DocGen\DynamicApprove\RouteSync::$silent = true;
		}
		try
		{
			$documentService->UpdateDocument($this->GetDocumentId(), $fields);
		}
		finally
		{
			if ($guard)
			{
				\Luggar\DocGen\DynamicApprove\RouteSync::$silent = false;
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

		$signOnly = ($arTask['PARAMETERS']['SignOnly'] ?? 'N') === 'Y';
		if (!$signOnly)
		{
			$form .=
				'<tr><td valign="top" width="40%" align="right" class="bizproc-field-name">Перезапустить согласование для всех (при отправке на доработку):</td>'
				. '<td valign="top" width="60%" class="bizproc-field-value"><input type="checkbox" name="restart_all" value="Y"/></td></tr>';
		}

		$buttons =
			'<input type="submit" name="approve" value="' . htmlspecialcharsbx($arTask['PARAMETERS']['TaskButton1Message'] ?: 'Согласовать') . '"/>';
		if (!$signOnly)
		{
			$buttons .= '<input type="submit" name="nonapprove" value="' . htmlspecialcharsbx($arTask['PARAMETERS']['TaskButton2Message'] ?: 'Отправить на доработку') . '"/>';
		}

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
			],
		];
		if (($task['PARAMETERS']['SignOnly'] ?? 'N') !== 'Y')
		{
			$controls['BUTTONS'][] = [
				'TYPE' => 'submit',
				'TARGET_USER_STATUS' => CBPTaskUserStatus::No,
				'NAME' => 'nonapprove',
				'VALUE' => 'Y',
				'TEXT' => $task['PARAMETERS']['TaskButton2Message'] ?: 'Отправить на доработку',
			];
		}

		$controls['FIELDS'] = [];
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

		if (($task['PARAMETERS']['SignOnly'] ?? 'N') !== 'Y')
		{
			$controls['FIELDS'][] = [
				'Id' => 'restart_all',
				'Type' => 'bool',
				'Name' => 'Перезапустить согласование для всех',
				'Description' => 'Только при отправке на доработку. Не отмечено: после доработки согласуют лишь те, кто ещё не согласовал.',
				'Required' => false,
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
				'TASK_ID' => (int)($arTask['ID'] ?? 0),
				'REAL_USER_ID' => $realUserId,
				'USER_NAME' => $userName,
				'COMMENT' => trim($arRequest['fields']['task_comment'] ?? ($arRequest['task_comment'] ?? '')),
				'RESTART_ALL' => in_array(
					$arRequest['fields']['restart_all'] ?? ($arRequest['restart_all'] ?? ''),
					['Y', 'y', '1', 1, true, 'true', 'on'],
					true
				),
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
			'sign_only' => 'SignOnly',
			'sequential' => 'Sequential',
			'tail_users' => 'TailUsers',
			'reminder_days' => 'ReminderDays',
			'delegation_type' => 'DelegationType',
			'pending_field' => 'PendingField',
			'done_field' => 'DoneField',
			'history_field' => 'HistoryField',
			'route_field' => 'RouteField',
			'cancel_field' => 'CancelField',
			'reset_field' => 'ResetField',
			'log_field' => 'LogField',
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
