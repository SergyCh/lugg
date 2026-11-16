<?php

namespace Luggar\Docgen\Bizproc;

use Bitrix\Main\Loader;

/**
 * Поиск руководителя: от сотрудника вверх по цепочке «руководитель руководителя»,
 * первый активный руководитель, состоящий в группе пользователей.
 */
final class ManagerFinder
{
	/**
	 * @return array{found:bool, manager_id:int, level:int, path:string[]}
	 */
	public static function find(int $userId, int $groupId, int $maxLevels = 10, ?callable $headResolver = null, ?callable $groupChecker = null): array
	{
		$headResolver = $headResolver ?: [self::class, 'headOf'];
		$groupChecker = $groupChecker ?: [self::class, 'inGroup'];
		$maxLevels = max(1, min(30, $maxLevels));

		$result = ['found' => false, 'manager_id' => 0, 'level' => 0, 'path' => []];
		$seen = [$userId => true];
		$current = $userId;

		for ($level = 1; $level <= $maxLevels; $level++)
		{
			$heads = array_values(array_filter(array_map('intval', (array)$headResolver($current))));
			$heads = array_values(array_diff($heads, [$current]));
			if (!$heads)
			{
				$result['path'][] = $level . ': руководитель не определён у пользователя ' . $current;
				break;
			}

			$next = 0;
			foreach ($heads as $head)
			{
				if (isset($seen[$head]))
				{
					continue;
				}
				if ($next === 0)
				{
					$next = $head;
				}
				if (self::isActive($head) && $groupChecker($head, $groupId))
				{
					$result['path'][] = $level . ': ' . $head . ' — подходит';

					return ['found' => true, 'manager_id' => $head, 'level' => $level, 'path' => $result['path']];
				}
				$result['path'][] = $level . ': ' . $head . ' — не в группе или неактивен';
				$seen[$head] = true;
			}
			if ($next === 0)
			{
				$result['path'][] = $level . ': цикл в структуре, поиск остановлен';
				break;
			}
			$current = $next;
		}

		return $result;
	}

	/** Руководители сотрудника (по подразделениям, выше по структуре, если в своём руководителя нет). */
	public static function headOf(int $userId): array
	{
		if (!Loader::includeModule('intranet'))
		{
			return [];
		}
		$depts = \CIntranetUtils::GetUserDepartments($userId);
		if (!$depts)
		{
			return [];
		}
		$managers = \CIntranetUtils::GetDepartmentManager($depts, $userId, true);

		return array_map(static fn ($m) => (int)($m['ID'] ?? 0), is_array($managers) ? $managers : []);
	}

	public static function inGroup(int $userId, int $groupId): bool
	{
		return in_array($groupId, array_map('intval', \CUser::GetUserGroup($userId)), true);
	}

	private static function isActive(int $userId): bool
	{
		$u = \Bitrix\Main\UserTable::getRow(['select' => ['ACTIVE'], 'filter' => ['=ID' => $userId]]);

		return $u && $u['ACTIVE'] === 'Y';
	}
}
