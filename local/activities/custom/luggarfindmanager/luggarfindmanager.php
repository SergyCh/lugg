<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

/**
 * «Найти руководителя из группы»: от сотрудника вверх по цепочке руководителей,
 * первый активный руководитель из группы GroupId. Ошибки наружу не выбрасываются.
 */
class CBPLuggarFindManager extends CBPActivity
{
	public function __construct($name)
	{
		parent::__construct($name);

		$this->arProperties = [
			'User' => '',
			'GroupId' => 0,
			'MaxLevels' => 10,
			'Found' => 'N',
			'ManagerId' => null,
			'Level' => 0,
			'Path' => '',
			'ErrorText' => '',
		];
		$this->SetPropertiesTypes([
			'Found' => ['Type' => 'bool'],
			'ManagerId' => ['Type' => 'user'],
			'Level' => ['Type' => 'int'],
			'Path' => ['Type' => 'text'],
			'ErrorText' => ['Type' => 'text'],
		]);
	}

	public function Execute()
	{
		$this->Found = 'N';
		$this->ManagerId = null;
		$this->Level = 0;
		$this->Path = $this->ErrorText = '';

		try
		{
			$loaded = \Bitrix\Main\Loader::includeModule('luggar.docgen');
			if (!$loaded)
			{
				throw new \RuntimeException('Модуль luggar.docgen не установлен или не подключается');
			}

			$userId = $this->resolveUserId($this->User);
			$groupId = (int)preg_replace('/\D+/', '', (string)$this->GroupId);
			if ($userId <= 0)
			{
				throw new \RuntimeException('Не указан сотрудник');
			}
			if ($groupId <= 0)
			{
				throw new \RuntimeException('Не указана группа');
			}

			$res = \Luggar\DocGen\Bizproc\ManagerFinder::find($userId, $groupId, (int)$this->MaxLevels);
			$this->Found = $res['found'] ? 'Y' : 'N';
			$this->ManagerId = $res['found'] ? 'user_' . $res['manager_id'] : null;
			$this->Level = (int)$res['level'];
			$this->Path = implode("\n", $res['path']);
		}
		catch (\Throwable $e)
		{
			$this->ErrorText = $e->getMessage();
		}

		$this->WriteToTrackingService(
			$this->ErrorText !== '' ? 'Поиск руководителя: ' . $this->ErrorText
				: ($this->Found === 'Y' ? 'Руководитель найден, уровень ' . $this->Level : 'Руководитель из группы не найден')
		);

		return CBPActivityExecutionStatus::Closed;
	}

	private function resolveUserId($value): int
	{
		if (is_array($value))
		{
			$value = reset($value);
		}
		$value = trim((string)$value);
		if (preg_match('/(\d+)$/', $value, $m))
		{
			return (int)$m[1];
		}

		return 0;
	}

	public static function ValidateProperties($arTestProperties = [], ?CBPWorkflowTemplateUser $user = null)
	{
		$errors = [];
		if (trim((string)($arTestProperties['User'] ?? '')) === '')
		{
			$errors[] = ['code' => 'NotExist', 'parameter' => 'User', 'message' => 'Укажите сотрудника.'];
		}
		if (trim((string)($arTestProperties['GroupId'] ?? '')) === '')
		{
			$errors[] = ['code' => 'NotExist', 'parameter' => 'GroupId', 'message' => 'Укажите ID группы пользователей.'];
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
			$p = CBPWorkflowTemplateLoader::FindActivityByName($arWorkflowTemplate, $activityName)['Properties'] ?? [];
			$arCurrentValues = [
				'user' => $p['User'] ?? '',
				'group_id' => $p['GroupId'] ?? '',
				'max_levels' => $p['MaxLevels'] ?? 10,
			];
		}

		return $runtime->ExecuteResourceFile(__FILE__, 'properties_dialog.php', [
			'arCurrentValues' => $arCurrentValues,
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
		$properties = [
			'User' => $arCurrentValues['user'] ?? '',
			'GroupId' => $arCurrentValues['group_id'] ?? '',
			'MaxLevels' => (int)($arCurrentValues['max_levels'] ?? 10) ?: 10,
		];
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
