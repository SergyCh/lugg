<?php

namespace Luggar\DocGen\DynamicApprove;

use Bitrix\Main\Application;
use Bitrix\Main\ORM\Data\DataManager;
use Bitrix\Main\ORM\Fields;

/** Напоминания согласующим: одна строка на выданное задание, отправляется один раз. */
class ReminderTable extends DataManager
{
	public static function getTableName()
	{
		return 'b_luggar_approve_reminder';
	}

	public static function getMap()
	{
		return [
			new Fields\IntegerField('ID', ['primary' => true, 'autocomplete' => true]),
			new Fields\StringField('WORKFLOW_ID', ['required' => true]),
			new Fields\IntegerField('TASK_ID', ['required' => true]),
			new Fields\IntegerField('USER_ID', ['required' => true]),
			new Fields\DatetimeField('DUE', ['required' => true]),
			new Fields\StringField('SENT', ['default_value' => 'N']),
		];
	}

	/** Таблица создаётся при первом обращении, поэтому переустановка модуля не нужна. */
	public static function ensure(): void
	{
		static $done = false;
		if ($done)
		{
			return;
		}
		$connection = Application::getConnection();
		if (!$connection->isTableExists(static::getTableName()))
		{
			static::getEntity()->createDbTable();
			$connection->createIndex(static::getTableName(), 'ix_luggar_reminder_task', ['TASK_ID']);
		}
		$done = true;
	}
}
