<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

/**
 * Активность «Срок по расписанию (день недели и время)».
 *
 * Считает, через сколько часов наступит ближайший заданный день недели и время.
 * Время берётся в явно указанном часовом поясе, поэтому результат не зависит
 * ни от часового пояса сервера, ни от формата даты в формулах бизнес-процесса.
 * Если запуск приходится на сам день срока, берётся этот же день следующей недели.
 * При ошибке в настройках возвращается запасное число часов, процесс не останавливается.
 */
class CBPLuggarMeetingDeadline extends CBPActivity
{
	const DEFAULT_TIME_ZONE = 'Asia/Novosibirsk';
	const DEFAULT_FALLBACK_HOURS = 24;

	public function __construct($name)
	{
		parent::__construct($name);
		$this->arProperties = [
			'Title' => '',
			'Weekday' => '',
			'Time' => '12:00',
			'TimeZone' => self::DEFAULT_TIME_ZONE,
			'FallbackHours' => self::DEFAULT_FALLBACK_HOURS,

			'Hours' => 0,
			'DeadlineText' => '',
			'NowText' => '',
			'ErrorText' => '',
		];

		$this->SetPropertiesTypes([
			'Hours' => ['Type' => 'int'],
			'DeadlineText' => ['Type' => 'string'],
			'NowText' => ['Type' => 'string'],
			'ErrorText' => ['Type' => 'string'],
		]);
	}

	public function ReInitialize()
	{
		parent::ReInitialize();
		$this->Hours = 0;
		$this->DeadlineText = '';
		$this->NowText = '';
		$this->ErrorText = '';
	}

	public function Execute()
	{
		try
		{
			$zoneName = trim((string)$this->TimeZone);
			$zone = new \DateTimeZone($zoneName !== '' ? $zoneName : self::DEFAULT_TIME_ZONE);
			$now = new \DateTimeImmutable('now', $zone);
			$deadline = self::computeDeadline($now, (int)$this->Weekday, (string)$this->Time);

			$this->Hours = self::hoursBetween($now, $deadline);
			$this->DeadlineText = $deadline->format('d.m.Y H:i');
			$this->NowText = $now->format('d.m.Y H:i');
			$this->WriteToTrackingService(
				'Срок: ' . $this->DeadlineText . ', сейчас ' . $this->NowText . ' (' . $zone->getName() . '), через ' . $this->Hours . ' ч.'
			);
		}
		catch (\Throwable $e)
		{
			$fallback = (int)$this->FallbackHours;
			$this->Hours = $fallback > 0 ? $fallback : self::DEFAULT_FALLBACK_HOURS;
			$this->ErrorText = $e->getMessage();
			$this->WriteToTrackingService(
				'Срок по расписанию не рассчитан (' . $e->getMessage() . '), взято ' . $this->Hours . ' ч.',
				0,
				CBPTrackingType::Error
			);
		}

		return CBPActivityExecutionStatus::Closed;
	}

	/**
	 * Ближайший день недели $weekday (1 = понедельник … 7 = воскресенье) во время $time.
	 * Если сегодня этот день недели, берётся следующая неделя.
	 */
	public static function computeDeadline(\DateTimeImmutable $now, $weekday, $time)
	{
		$weekday = (int)$weekday;
		if ($weekday < 1 || $weekday > 7)
		{
			throw new \RuntimeException('день недели должен быть от 1 (понедельник) до 7 (воскресенье)');
		}
		if (!preg_match('/^\s*(\d{1,2})[:.](\d{2})\s*$/', (string)$time, $m) || (int)$m[1] > 23 || (int)$m[2] > 59)
		{
			throw new \RuntimeException('время должно быть в виде ЧЧ:ММ');
		}

		$days = ($weekday - (int)$now->format('N') + 7) % 7;
		if ($days === 0)
		{
			$days = 7;
		}

		return $now->modify('+' . $days . ' days')->setTime((int)$m[1], (int)$m[2], 0);
	}

	/** Целое число часов с округлением вверх, не меньше 1. */
	public static function hoursBetween(\DateTimeImmutable $now, \DateTimeImmutable $deadline)
	{
		$seconds = $deadline->getTimestamp() - $now->getTimestamp();

		return max(1, (int)ceil($seconds / 3600));
	}

	protected static function getPropertiesMap(array $documentType, array $context = []): array
	{
		return [
			'Weekday' => [
				'Name' => 'День недели срока',
				'FieldName' => 'weekday',
				'Type' => 'select',
				'Required' => true,
				'Options' => [
					'1' => 'Понедельник',
					'2' => 'Вторник',
					'3' => 'Среда',
					'4' => 'Четверг',
					'5' => 'Пятница',
					'6' => 'Суббота',
					'7' => 'Воскресенье',
				],
			],
			'Time' => [
				'Name' => 'Время срока (ЧЧ:ММ)',
				'FieldName' => 'time',
				'Type' => 'string',
				'Required' => true,
				'Default' => '12:00',
			],
			'TimeZone' => [
				'Name' => 'Часовой пояс',
				'FieldName' => 'time_zone',
				'Type' => 'string',
				'Default' => self::DEFAULT_TIME_ZONE,
			],
			'FallbackHours' => [
				'Name' => 'Часов до срока, если расчёт не удался',
				'FieldName' => 'fallback_hours',
				'Type' => 'int',
				'Default' => self::DEFAULT_FALLBACK_HOURS,
			],
		];
	}

	public static function GetPropertiesDialog(
		$documentType,
		$activityName,
		$arWorkflowTemplate,
		$arWorkflowParameters,
		$arWorkflowVariables,
		$arCurrentValues = null,
		$formName = '',
		$popupWindow = null,
		$siteId = ''
	)
	{
		$dialog = new \Bitrix\Bizproc\Activity\PropertiesDialog(__FILE__, [
			'documentType' => $documentType,
			'activityName' => $activityName,
			'workflowTemplate' => $arWorkflowTemplate,
			'workflowParameters' => $arWorkflowParameters,
			'workflowVariables' => $arWorkflowVariables,
			'currentValues' => $arCurrentValues,
			'formName' => $formName,
			'siteId' => $siteId,
		]);
		$dialog->setMap(static::getPropertiesMap($documentType));

		return $dialog;
	}

	public static function GetPropertiesDialogValues(
		$documentType,
		$activityName,
		&$arWorkflowTemplate,
		&$arWorkflowParameters,
		&$arWorkflowVariables,
		$arCurrentValues,
		&$errors
	)
	{
		$errors = [];
		$properties = [];
		$documentService = CBPRuntime::GetRuntime(true)->GetService('DocumentService');

		foreach (static::getPropertiesMap($documentType) as $id => $property)
		{
			$properties[$id] = $documentService->GetFieldInputValue(
				$documentType,
				$property,
				$property['FieldName'],
				$arCurrentValues,
				$errors
			);
		}

		$errors = self::ValidateProperties(
			$properties,
			new CBPWorkflowTemplateUser(CBPWorkflowTemplateUser::CurrentUser)
		);
		if ($errors)
		{
			return false;
		}

		$activity = &CBPWorkflowTemplateLoader::FindActivityByName($arWorkflowTemplate, $activityName);
		$activity['Properties'] = $properties;

		return true;
	}

	public static function ValidateProperties($testProperties = [], CBPWorkflowTemplateUser $user = null)
	{
		$errors = [];
		foreach (['Weekday' => 'Не указан день недели срока', 'Time' => 'Не указано время срока'] as $key => $message)
		{
			if (!isset($testProperties[$key]) || trim((string)$testProperties[$key]) === '')
			{
				$errors[] = ['code' => 'NotExist', 'parameter' => $key, 'message' => $message];
			}
		}

		return array_merge($errors, parent::ValidateProperties($testProperties, $user));
	}
}
