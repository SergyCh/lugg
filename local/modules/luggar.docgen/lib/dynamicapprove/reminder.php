<?php

namespace Luggar\DocGen\DynamicApprove;

use Bitrix\Main\Type\DateTime;

/**
 * Одно напоминание согласующему через N рабочих дней после выдачи задания.
 * register() вызывает активити при выдаче задания, cancel() при решении, снятии и сбросе. agent() раз в час рассылает просроченные.
 */
final class Reminder
{
	public const AGENT = '\\Luggar\\DocGen\\DynamicApprove\\Reminder::agent();';

	public static function register(string $workflowId, int $taskId, int $userId, int $days): void
	{
		if ($days <= 0 || $taskId <= 0 || $userId <= 0)
		{
			return;
		}
		ReminderTable::ensure();
		self::ensureAgent();

		$due = Workdays::add(new \DateTimeImmutable('now'), $days);
		ReminderTable::add([
			'WORKFLOW_ID' => $workflowId,
			'TASK_ID' => $taskId,
			'USER_ID' => $userId,
			'DUE' => DateTime::createFromTimestamp($due->getTimestamp()),
			'SENT' => 'N',
		]);
	}

	public static function cancel(int $taskId): void
	{
		if ($taskId <= 0)
		{
			return;
		}
		try
		{
			ReminderTable::ensure();
			$res = ReminderTable::getList(['select' => ['ID'], 'filter' => ['=TASK_ID' => $taskId]]);
			while ($row = $res->fetch())
			{
				ReminderTable::delete($row['ID']);
			}
		}
		catch (\Throwable $e)
		{
			\Luggar\DocGen\Support\Logger::exception($e, 'reminder cancel failed');
		}
	}

	/** Агент: возвращает собственную строку, чтобы запускаться снова. */
	public static function agent(): string
	{
		try
		{
			self::sendDue();
		}
		catch (\Throwable $e)
		{
			\Luggar\DocGen\Support\Logger::exception($e, 'reminder agent failed');
		}

		return self::AGENT;
	}

	public static function sendDue(): int
	{
		ReminderTable::ensure();
		if (!\Bitrix\Main\Loader::includeModule('im'))
		{
			return 0;
		}

		$sent = 0;
		$res = ReminderTable::getList([
			'filter' => ['=SENT' => 'N', '<=DUE' => new DateTime()],
			'limit' => 200,
		]);
		while ($row = $res->fetch())
		{
			if (!self::isTaskOpen((int)$row['TASK_ID']))
			{
				ReminderTable::delete($row['ID']);
				continue;
			}
			ReminderTable::update($row['ID'], ['SENT' => 'Y']);
			\CIMNotify::Add([
				'TO_USER_ID' => (int)$row['USER_ID'],
				'FROM_USER_ID' => 0,
				'NOTIFY_TYPE' => IM_NOTIFY_SYSTEM,
				'NOTIFY_MODULE' => 'bizproc',
				'NOTIFY_EVENT' => 'activity',
				'NOTIFY_TAG' => 'LUGGAR_APPROVE_REMIND_' . (int)$row['TASK_ID'],
				'NOTIFY_MESSAGE' => 'Напоминание: задание на согласование ждёт вашего решения. '
					. '[URL=/company/personal/bizproc/' . (int)$row['TASK_ID'] . '/]Открыть задание[/URL]',
			]);
			$sent++;
		}

		return $sent;
	}

	private static function isTaskOpen(int $taskId): bool
	{
		try
		{
			$res = \CBPTaskService::GetList([], ['ID' => $taskId], false, false, ['ID', 'STATUS']);
			$task = $res->Fetch();

			return $task && (int)$task['STATUS'] === \CBPTaskStatus::Running;
		}
		catch (\Throwable $e)
		{
			return true;
		}
	}

	private static function ensureAgent(): void
	{
		static $done = false;
		if ($done)
		{
			return;
		}
		$done = true;
		$exists = \CAgent::GetList([], ['MODULE_ID' => 'luggar.docgen', 'NAME' => self::AGENT])->Fetch();
		if (!$exists)
		{
			\CAgent::AddAgent(self::AGENT, 'luggar.docgen', 'N', 3600);
		}
	}
}
