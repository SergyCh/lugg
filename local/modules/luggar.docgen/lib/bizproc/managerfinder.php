<?php

namespace Luggar\Docgen\Bizproc;

use Bitrix\Main\Application;
use Bitrix\Main\Loader;

/**
 * Поиск руководителя: от сотрудника вверх по цепочке «руководитель руководителя»,
 * первый активный руководитель, состоящий в группе пользователей.
 *
 * При $useDeputies = true на каждом уровне, если руководитель не подошёл (неактивен, не в группе
 * или отсутствует), проверяются заместители того же подразделения (структура модуля humanresources).
 * Отсутствующий руководитель остаётся запасным вариантом, если выше никого подходящего нет.
 */
final class ManagerFinder
{
	public const VIA_HEAD = 'head';
	public const VIA_DEPUTY = 'deputy';
	public const VIA_ABSENT_HEAD = 'absent_head';

	/**
	 * @return array{found:bool, manager_id:int, level:int, path:string[], via:string}
	 */
	public static function find(
		int $userId,
		int $groupId,
		int $maxLevels = 10,
		?callable $headResolver = null,
		?callable $groupChecker = null,
		bool $useDeputies = false,
		?callable $deputyResolver = null,
		?callable $absenceChecker = null
	): array {
		$headResolver = $headResolver ?: [self::class, 'headOf'];
		$groupChecker = $groupChecker ?: [self::class, 'inGroup'];
		$deputyResolver = $deputyResolver ?: [self::class, 'deputiesOf'];
		$absenceChecker = $absenceChecker ?: [self::class, 'isAbsent'];
		$maxLevels = max(1, min(30, $maxLevels));

		$result = ['found' => false, 'manager_id' => 0, 'level' => 0, 'path' => [], 'via' => ''];
		$seen = [$userId => true];
		$current = $userId;
		$fallback = null; // первый подходящий, но отсутствующий руководитель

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
					if (!$useDeputies || !$absenceChecker($head))
					{
						$result['path'][] = $level . ': ' . $head . ' — подходит';

						return ['found' => true, 'manager_id' => $head, 'level' => $level, 'path' => $result['path'], 'via' => self::VIA_HEAD];
					}
					$result['path'][] = $level . ': ' . $head . ' — в группе, но отсутствует';
					if ($fallback === null)
					{
						$fallback = ['id' => $head, 'level' => $level];
					}
				}
				else
				{
					$result['path'][] = $level . ': ' . $head . ' — не в группе или неактивен';
				}
				$seen[$head] = true;
			}

			if ($useDeputies)
			{
				$deputies = array_values(array_diff(array_filter(array_map('intval', (array)$deputyResolver($current))), [$current, $userId]));
				foreach ($deputies as $deputy)
				{
					if (isset($seen[$deputy]))
					{
						continue;
					}
					$seen[$deputy] = true;
					if (self::isActive($deputy) && $groupChecker($deputy, $groupId) && !$absenceChecker($deputy))
					{
						$result['path'][] = $level . ': ' . $deputy . ' — заместитель, подходит';

						return ['found' => true, 'manager_id' => $deputy, 'level' => $level, 'path' => $result['path'], 'via' => self::VIA_DEPUTY];
					}
					$result['path'][] = $level . ': ' . $deputy . ' — заместитель не подходит (не в группе, неактивен или отсутствует)';
				}
			}

			if ($next === 0)
			{
				$result['path'][] = $level . ': цикл в структуре, поиск остановлен';
				break;
			}
			$current = $next;
		}

		if ($fallback !== null)
		{
			$result['path'][] = 'Подходящих без отсутствия не найдено, взят отсутствующий руководитель ' . $fallback['id'];

			return ['found' => true, 'manager_id' => $fallback['id'], 'level' => $fallback['level'], 'path' => $result['path'], 'via' => self::VIA_ABSENT_HEAD];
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

	/**
	 * Заместители руководителя для сотрудника: в каждом его подразделении (humanresources)
	 * берётся ближайший вверх узел, где есть руководитель кроме самого сотрудника,
	 * и возвращаются заместители этого узла.
	 */
	public static function deputiesOf(int $userId): array
	{
		if (!Loader::includeModule('humanresources'))
		{
			return [];
		}
		$headRole = self::roleId('MEMBER_HEAD');
		$deputyRole = self::roleId('MEMBER_DEPUTY_HEAD');
		if ($headRole <= 0 || $deputyRole <= 0)
		{
			return [];
		}

		$deputies = [];
		foreach (self::userNodeIds($userId) as $nodeId)
		{
			for ($i = 0; $i < 30 && $nodeId > 0; $i++)
			{
				$heads = array_diff(self::nodeMembers($nodeId, $headRole), [$userId]);
				if ($heads)
				{
					$deputies = array_merge($deputies, array_diff(self::nodeMembers($nodeId, $deputyRole), [$userId]));
					break;
				}
				$nodeId = self::parentNodeId($nodeId);
			}
		}

		return array_values(array_unique($deputies));
	}

	public static function inGroup(int $userId, int $groupId): bool
	{
		return in_array($groupId, array_map('intval', \CUser::GetUserGroup($userId)), true);
	}

	/** Отсутствие по данным модуля «Отсутствия» (отпуск, больничный и т.п.). При сбое проверки считаем, что человек на месте. */
	public static function isAbsent(int $userId): bool
	{
		try
		{
			if (Loader::includeModule('intranet') && method_exists('\CIntranetUtils', 'IsUserAbsent'))
			{
				return (bool)\CIntranetUtils::IsUserAbsent($userId);
			}
		}
		catch (\Throwable $e)
		{
		}

		return false;
	}

	private static function isActive(int $userId): bool
	{
		$u = \Bitrix\Main\UserTable::getRow(['select' => ['ACTIVE'], 'filter' => ['=ID' => $userId]]);

		return $u && $u['ACTIVE'] === 'Y';
	}

	private static function roleId(string $xmlId): int
	{
		static $cache = [];
		if (!isset($cache[$xmlId]))
		{
			$c = Application::getConnection();
			$row = $c->query("SELECT ID FROM b_hr_structure_role WHERE XML_ID = '" . $c->getSqlHelper()->forSql($xmlId) . "' LIMIT 1")->fetch();
			$cache[$xmlId] = $row ? (int)$row['ID'] : 0;
		}

		return $cache[$xmlId];
	}

	/** Активные подразделения, в которых состоит сотрудник. */
	private static function userNodeIds(int $userId): array
	{
		$rows = Application::getConnection()->query(
			"SELECT DISTINCT m.NODE_ID FROM b_hr_structure_node_member m
			 JOIN b_hr_structure_node n ON n.ID = m.NODE_ID
			 WHERE m.ENTITY_TYPE = 'USER' AND m.ENTITY_ID = " . (int)$userId . "
			   AND m.ACTIVE = 'Y' AND n.TYPE = 'DEPARTMENT' AND n.ACTIVE = 'Y'"
		)->fetchAll();

		return array_map(static fn ($r) => (int)$r['NODE_ID'], $rows);
	}

	/** Пользователи узла с заданной ролью. */
	private static function nodeMembers(int $nodeId, int $roleId): array
	{
		$rows = Application::getConnection()->query(
			"SELECT DISTINCT m.ENTITY_ID FROM b_hr_structure_node_member m
			 JOIN b_hr_structure_node_member_role r ON r.MEMBER_ID = m.ID
			 WHERE m.NODE_ID = " . (int)$nodeId . " AND m.ENTITY_TYPE = 'USER'
			   AND m.ACTIVE = 'Y' AND r.ROLE_ID = " . (int)$roleId
		)->fetchAll();

		return array_map(static fn ($r) => (int)$r['ENTITY_ID'], $rows);
	}

	private static function parentNodeId(int $nodeId): int
	{
		$row = Application::getConnection()->query('SELECT PARENT_ID FROM b_hr_structure_node WHERE ID = ' . (int)$nodeId)->fetch();

		return $row ? (int)$row['PARENT_ID'] : 0;
	}
}
