<?php
/**
 * Список активных заданий БП с расширенным фильтром.
 *
 * Данные берутся одним SQL-запросом из таблиц bizproc:
 *   b_bp_task (задания), b_bp_task_user (кому назначено),
 *   b_bp_workflow_state (статус процесса, документ), b_bp_workflow_template (шаблон).
 * Если у шаблона тип документа iblock_N (универсальные списки / инфоблоки),
 * то после выбора процесса в фильтре подгружаются свойства элемента инфоблока:
 * по ним можно фильтровать, сортировать и выводить их колонками.
 *
 * Фильтрация, сортировка и постраничка делаются в PHP: активных заданий у
 * сотрудника - десятки/сотни, это быстро и не зависит от типа свойств.
 */

if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true) die();

use Bitrix\Main\Application;
use Bitrix\Main\Loader;
use Bitrix\Main\UI\Filter\Options as FilterOptions;
use Bitrix\Main\Grid\Options as GridOptions;
use Bitrix\Main\UI\PageNavigation;
use Bitrix\Main\UserTable;

class LuggarBizprocTaskListExtComponent extends CBitrixComponent
{
	const FILTER_ID = 'luggar_bp_tasks_ext';
	const GRID_ID = 'luggar_bp_tasks_ext';
	const NAV_ID = 'luggar-bp-tasks-nav';

	/** Сколько свойств документа показывать в фильтре сразу (остальные - через «Добавить поле») */
	const DEFAULT_PROP_FIELDS = 4;

	protected $currentUserId = 0;
	/** Видит ли пользователь чьи-то задания кроме своих (поле и колонка «Ответственный») */
	protected $isAdmin = false;
	/** Видит задания всех сотрудников (админ или группа из VIEW_ALL_GROUPS) */
	protected $canSeeAll = false;
	/** Чьи задания разрешено смотреть: null - всех, массив - эти ID (сам + подчинённые) */
	protected $allowedUserIds = [];
	/** @var FilterOptions */
	protected $filterOptions;
	protected $userNames = [];
	/** Выбранные в фильтре ответственные (для JS: при смене - перезагрузка страницы) */
	protected $userScopeKey = '';

	public function onPrepareComponentParams($params)
	{
		$params['TASK_URL'] = trim((string)($params['TASK_URL'] ?? ''));
		if ($params['TASK_URL'] === '')
		{
			$params['TASK_URL'] = '/company/personal/bizproc/#ID#/';
		}
		$params['PAGE_SIZE'] = (int)($params['PAGE_SIZE'] ?? 50);
		if ($params['PAGE_SIZE'] <= 0)
		{
			$params['PAGE_SIZE'] = 50;
		}
		// Группы, которые видят задания ВСЕХ сотрудников (админы видят всегда).
		// MANAGER_GROUPS - старое имя параметра, поддерживается для совместимости.
		$groups = array_merge((array)($params['VIEW_ALL_GROUPS'] ?? []), (array)($params['MANAGER_GROUPS'] ?? []));
		$params['VIEW_ALL_GROUPS'] = array_values(array_filter(array_map('intval', $groups)));
		// Руководители подразделений видят задания своих сотрудников
		$params['HEADS_SEE_SUBORDINATES'] = (($params['HEADS_SEE_SUBORDINATES'] ?? 'Y') === 'N') ? 'N' : 'Y';
		// ... включая сотрудников дочерних подразделений
		$params['HEADS_RECURSIVE'] = (($params['HEADS_RECURSIVE'] ?? 'Y') === 'N') ? 'N' : 'Y';

		return $params;
	}

	public function executeComponent()
	{
		global $USER;

		if (!Loader::includeModule('bizproc') || !Loader::includeModule('iblock'))
		{
			ShowError('Не установлены модули bizproc / iblock');
			return;
		}
		if (!is_object($USER) || !$USER->IsAuthorized())
		{
			ShowError('Требуется авторизация');
			return;
		}

		$this->currentUserId = (int)$USER->GetID();
		$this->resolvePermissions();
		$this->filterOptions = new FilterOptions(self::FILTER_ID);

		// 1. Чьи задания смотрим (с учётом прав)
		$userField = null;
		if ($this->isAdmin)
		{
			$userField = $this->buildUserScopeField();
			$scopeUsers = $this->resolveScopeUsers($userField);
		}
		else
		{
			$scopeUsers = [$this->currentUserId];
		}

		// 2. Все активные задания в этой области видимости
		$rows = $this->loadTasks($scopeUsers);

		// 3. Выбранный процесс (шаблон) -> свойства документа
		$templateField = $this->buildTemplateField($rows);
		$rawTemplate = $this->filterOptions->getFilter([$templateField]);
		$templateId = (int)($rawTemplate['TEMPLATE_ID'] ?? 0);
		if ($templateId && !isset($templateField['items'][$templateId]))
		{
			$templateId = 0;
		}

		$props = [];
		$iblockId = 0;
		if ($templateId)
		{
			[$iblockId, $props] = $this->loadTemplateProperties($templateId, $rows);
			if ($iblockId && $props)
			{
				$this->attachPropertyValues($rows, $templateId, $iblockId, $props);
			}
		}

		// 4. Поля фильтра и применение фильтра
		$filterFields = $this->buildFilterFields($rows, $templateField, $userField, $props, $templateId);
		$filter = $this->filterOptions->getFilter($filterFields);
		$rows = $this->applyFilter($rows, $filter, $props, $templateId);

		// 5. Сортировка
		$gridOptions = new GridOptions(self::GRID_ID);
		$sorting = $gridOptions->GetSorting([
			'sort' => ['MODIFIED' => 'desc'],
			'vars' => ['by' => 'by', 'order' => 'order'],
		]);
		$rows = $this->sortRows($rows, $sorting['sort']);

		// Выгрузка в Excel: все отфильтрованные строки, без постранички
		if ($this->request->get('export') === 'xlsx')
		{
			$this->exportExcel($rows, $props, $gridOptions);
			return;
		}

		// 6. Постраничная навигация
		$navParams = $gridOptions->GetNavParams(['nPageSize' => $this->arParams['PAGE_SIZE']]);
		$nav = new PageNavigation(self::NAV_ID);
		$nav->allowAllRecords(false)
			->setPageSize((int)$navParams['nPageSize'])
			->initFromUri();
		$nav->setRecordCount(count($rows));
		$pageRows = array_slice($rows, $nav->getOffset(), $nav->getLimit());

		$this->arResult = [
			'FILTER_ID' => self::FILTER_ID,
			'GRID_ID' => self::GRID_ID,
			'FILTER_FIELDS' => $filterFields,
			'COLUMNS' => $this->buildColumns($props),
			'GRID_ROWS' => $this->buildGridRows($pageRows, $props),
			'NAV' => $nav,
			'TOTAL' => count($rows),
			'TEMPLATE_ID' => $templateId,
			'TEMPLATE_HAS_PROPS' => (bool)$props,
			'IS_ADMIN' => $this->isAdmin,
			'USER_SCOPE' => $this->userScopeKey,
		];

		$this->includeComponentTemplate();
	}

	/* ===================== Загрузка данных ===================== */

	/**
	 * @param int[]|null $userIds null - все сотрудники
	 */
	protected function loadTasks($userIds)
	{
		$connection = Application::getConnection();
		$sqlHelper = $connection->getSqlHelper();

		$where = 'T.STATUS = 0';
		if ($userIds !== null)
		{
			$userIds = array_filter(array_map('intval', $userIds));
			if (!$userIds)
			{
				return [];
			}
			$where .= ' AND TU.USER_ID IN (' . implode(',', $userIds) . ')';
		}

		$sql = "
			SELECT
				T.ID, T.WORKFLOW_ID, T.NAME, T.MODIFIED, T.OVERDUE_DATE, T.DOCUMENT_NAME,
				TU.USER_ID,
				WS.STATE_TITLE, WS.WORKFLOW_TEMPLATE_ID, WS.MODULE_ID, WS.ENTITY, WS.DOCUMENT_ID,
				WS.STARTED, WS.STARTED_BY,
				WT.NAME AS TEMPLATE_NAME, WT.DOCUMENT_TYPE
			FROM b_bp_task T
				INNER JOIN b_bp_task_user TU ON TU.TASK_ID = T.ID AND TU.STATUS = 0
				LEFT JOIN b_bp_workflow_state WS ON WS.ID = T.WORKFLOW_ID
				LEFT JOIN b_bp_workflow_template WT ON WT.ID = WS.WORKFLOW_TEMPLATE_ID
			WHERE {$where}
			ORDER BY T.ID DESC
		";

		$rows = [];
		$userIdsToLoad = [];
		$res = $connection->query($sql);
		while ($r = $res->fetch())
		{
			$overdueTs = $this->toTimestamp($r['OVERDUE_DATE']);
			$row = [
				'KEY' => $r['ID'] . '_' . $r['USER_ID'],
				'ID' => (int)$r['ID'],
				'WORKFLOW_ID' => $r['WORKFLOW_ID'],
				'TASK_NAME' => (string)$r['NAME'],
				'DOCUMENT_NAME' => (string)$r['DOCUMENT_NAME'],
				'USER_ID' => (int)$r['USER_ID'],
				'STATE_TITLE' => (string)$r['STATE_TITLE'],
				'TEMPLATE_ID' => (int)$r['WORKFLOW_TEMPLATE_ID'],
				'TEMPLATE_NAME' => (string)$r['TEMPLATE_NAME'],
				'DOCUMENT_TYPE' => (string)$r['DOCUMENT_TYPE'],
				'DOCUMENT_ID' => (string)$r['DOCUMENT_ID'],
				'MODIFIED_TS' => $this->toTimestamp($r['MODIFIED']),
				'OVERDUE_TS' => $overdueTs,
				'STARTED_TS' => $this->toTimestamp($r['STARTED']),
				'STARTED_BY' => (int)$r['STARTED_BY'],
				'IS_OVERDUE' => $overdueTs && $overdueTs < time(),
				'PROPS' => [],
			];
			$rows[] = $row;
			$userIdsToLoad[$row['USER_ID']] = true;
			if ($row['STARTED_BY'])
			{
				$userIdsToLoad[$row['STARTED_BY']] = true;
			}
		}

		$this->loadUserNames(array_keys($userIdsToLoad));

		return $rows;
	}

	/**
	 * @return array [iblockId, props]
	 */
	protected function loadTemplateProperties($templateId, array $rows)
	{
		$documentType = '';
		foreach ($rows as $row)
		{
			if ($row['TEMPLATE_ID'] === $templateId)
			{
				$documentType = $row['DOCUMENT_TYPE'];
				break;
			}
		}
		if (!preg_match('/^iblock_(\d+)$/', $documentType, $m))
		{
			// Не инфоблочный документ (CRM и т.п.) - только базовый фильтр
			return [0, []];
		}
		$iblockId = (int)$m[1];

		$props = [];
		$res = CIBlockProperty::GetList(['SORT' => 'ASC', 'ID' => 'ASC'], ['IBLOCK_ID' => $iblockId, 'ACTIVE' => 'Y']);
		while ($p = $res->Fetch())
		{
			$userType = (string)$p['USER_TYPE'];
			if ($p['PROPERTY_TYPE'] === 'F' || in_array($userType, ['DiskFile', 'map_yandex', 'map_google', 'video'], true))
			{
				continue;
			}

			if ($userType === 'Date' || $userType === 'DateTime')
			{
				$kind = 'date';
			}
			elseif ($userType === 'employee' || $userType === 'UserID')
			{
				$kind = 'user';
			}
			elseif ($p['PROPERTY_TYPE'] === 'L')
			{
				$kind = 'list';
			}
			elseif ($p['PROPERTY_TYPE'] === 'E' && $userType === '')
			{
				$kind = 'elink';
			}
			elseif ($p['PROPERTY_TYPE'] === 'N' && $userType === '')
			{
				$kind = 'number';
			}
			else
			{
				$kind = 'string';
			}

			$prop = [
				'ID' => (int)$p['ID'],
				'CODE' => (string)$p['CODE'],
				'NAME' => (string)$p['NAME'],
				'KIND' => $kind,
				'WITH_TIME' => $userType === 'DateTime',
				'ENUM' => [],
			];

			if ($kind === 'list')
			{
				$enumRes = CIBlockPropertyEnum::GetList(['SORT' => 'ASC', 'VALUE' => 'ASC'], ['PROPERTY_ID' => $p['ID']]);
				while ($e = $enumRes->Fetch())
				{
					$prop['ENUM'][(int)$e['ID']] = (string)$e['VALUE'];
				}
			}

			$props[$prop['ID']] = $prop;
		}

		return [$iblockId, $props];
	}

	protected function attachPropertyValues(array &$rows, $templateId, $iblockId, array &$props)
	{
		$elementIds = [];
		foreach ($rows as $row)
		{
			if ($row['TEMPLATE_ID'] === $templateId && (int)$row['DOCUMENT_ID'] > 0)
			{
				$elementIds[(int)$row['DOCUMENT_ID']] = (int)$row['DOCUMENT_ID'];
			}
		}
		if (!$elementIds)
		{
			return;
		}

		$values = [];
		foreach ($elementIds as $id)
		{
			$values[$id] = [];
		}
		CIBlockElement::GetPropertyValuesArray(
			$values,
			$iblockId,
			['ID' => array_values($elementIds)],
			[],
			['USE_PROPERTY_ID' => 'Y']
		);

		// Нормализуем значения: element => propId => [raw values]
		$normalized = [];
		$linkedElementIds = [];
		$linkedUserIds = [];
		foreach ($values as $elementId => $elementProps)
		{
			foreach ((array)$elementProps as $key => $propValue)
			{
				$propId = (int)($propValue['ID'] ?? $key);
				if (!isset($props[$propId]))
				{
					continue;
				}
				$prop = $props[$propId];
				$list = $this->normalizeValues($prop, $propValue);
				$normalized[$elementId][$propId] = $list;

				if ($prop['KIND'] === 'elink')
				{
					foreach ($list as $v) { $linkedElementIds[$v] = true; }
				}
				elseif ($prop['KIND'] === 'user')
				{
					foreach ($list as $v) { $linkedUserIds[$v] = true; }
				}
			}
		}

		$elementNames = $this->loadElementNames(array_keys($linkedElementIds));
		$this->loadUserNames(array_keys($linkedUserIds));

		foreach ($rows as &$row)
		{
			if ($row['TEMPLATE_ID'] !== $templateId)
			{
				continue;
			}
			$elementId = (int)$row['DOCUMENT_ID'];
			foreach ($props as $propId => $prop)
			{
				$raw = $normalized[$elementId][$propId] ?? [];
				$text = $this->formatPropValues($prop, $raw, $elementNames);
				$row['PROPS'][$propId] = [
					'RAW' => $raw,
					'TEXT' => $text,
					// числа и даты сортируем по значению, остальное - по тексту
					'SORT' => in_array($prop['KIND'], ['number', 'date'], true)
						? ($raw ? reset($raw) : null)
						: ($text !== '' ? $text : null),
				];
			}
		}
		unset($row);

		// Для свойств-привязок список вариантов фильтра = значения, которые реально встречаются
		foreach ($props as $propId => &$prop)
		{
			if ($prop['KIND'] === 'elink')
			{
				foreach ($linkedElementIds as $id => $_)
				{
					$prop['ENUM'][$id] = $elementNames[$id] ?? ('#' . $id);
				}
				asort($prop['ENUM']);
			}
			elseif ($prop['KIND'] === 'user')
			{
				foreach ($linkedUserIds as $id => $_)
				{
					$prop['ENUM'][$id] = $this->userNames[$id] ?? ('#' . $id);
				}
				asort($prop['ENUM']);
			}
		}
		unset($prop);
	}

	protected function normalizeValues(array $prop, array $propValue)
	{
		$value = $propValue['VALUE'] ?? null;
		if ($value === null || $value === '' || $value === false)
		{
			return [];
		}

		switch ($prop['KIND'])
		{
			case 'list':
				// В разных версиях ядра id варианта лежит в VALUE_ENUM_ID или прямо в VALUE
				$ids = isset($propValue['VALUE_ENUM_ID']) ? (array)$propValue['VALUE_ENUM_ID'] : [];
				if (!$ids)
				{
					foreach ((array)$value as $v)
					{
						if (is_numeric($v) && isset($prop['ENUM'][(int)$v]))
						{
							$ids[] = (int)$v;
						}
						else
						{
							$found = array_search((string)$v, $prop['ENUM'], true);
							if ($found !== false)
							{
								$ids[] = (int)$found;
							}
						}
					}
				}
				return array_values(array_unique(array_map('intval', $ids)));

			case 'number':
				$out = [];
				foreach ((array)$value as $v)
				{
					if ($v !== '' && $v !== null) { $out[] = (float)$v; }
				}
				return $out;

			case 'date':
				$out = [];
				foreach ((array)$value as $v)
				{
					$ts = $this->toTimestamp($v);
					if ($ts) { $out[] = $ts; }
				}
				return $out;

			case 'elink':
			case 'user':
				return array_values(array_filter(array_map('intval', (array)$value)));

			default:
				// Строка, HTML (VALUE = ['TEXT' => ..., 'TYPE' => ...]), деньги «100|RUB» и т.п.
				if (is_array($value) && isset($value['TEXT']))
				{
					$value = [$value];
				}
				$out = [];
				foreach ((array)$value as $v)
				{
					if (is_array($v))
					{
						$v = $v['TEXT'] ?? implode(' ', array_filter($v, 'is_scalar'));
					}
					$v = trim(strip_tags(htmlspecialcharsback((string)$v)));
					if ($v !== '') { $out[] = $v; }
				}
				return $out;
		}
	}

	protected function formatPropValues(array $prop, array $raw, array $elementNames)
	{
		$out = [];
		foreach ($raw as $v)
		{
			switch ($prop['KIND'])
			{
				case 'list':
					$out[] = $prop['ENUM'][$v] ?? $v;
					break;
				case 'date':
					$out[] = ConvertTimeStamp($v, $prop['WITH_TIME'] ? 'FULL' : 'SHORT');
					break;
				case 'elink':
					$out[] = $elementNames[$v] ?? ('#' . $v);
					break;
				case 'user':
					$out[] = $this->userNames[$v] ?? ('#' . $v);
					break;
				case 'number':
					$out[] = rtrim(rtrim(number_format($v, 2, '.', ' '), '0'), '.');
					break;
				default:
					$out[] = $v;
			}
		}
		return implode(', ', $out);
	}

	protected function loadElementNames(array $ids)
	{
		$names = [];
		$ids = array_filter(array_map('intval', $ids));
		if (!$ids)
		{
			return $names;
		}
		$res = CIBlockElement::GetList([], ['ID' => $ids, 'CHECK_PERMISSIONS' => 'N'], false, false, ['ID', 'NAME']);
		while ($e = $res->Fetch())
		{
			$names[(int)$e['ID']] = (string)$e['NAME'];
		}
		return $names;
	}

	protected function loadUserNames(array $ids)
	{
		$ids = array_diff(array_filter(array_map('intval', $ids)), array_keys($this->userNames));
		if (!$ids)
		{
			return;
		}
		$format = CSite::GetNameFormat(false);
		$res = UserTable::getList([
			'filter' => ['@ID' => array_values($ids)],
			'select' => ['ID', 'NAME', 'LAST_NAME', 'SECOND_NAME', 'LOGIN'],
		]);
		while ($u = $res->fetch())
		{
			$this->userNames[(int)$u['ID']] = CUser::FormatName($format, $u, true, false);
		}
	}

	/* ===================== Фильтр ===================== */

	/* ===================== Права ===================== */

	/**
	 * Админ и группы VIEW_ALL_GROUPS - все сотрудники.
	 * Руководитель подразделения - он сам + сотрудники его подразделений (и дочерних).
	 * Остальные - только свои задания.
	 * Права проверяются на сервере при каждой загрузке и выгрузке в Excel:
	 * значения из фильтра обрезаются до разрешённых.
	 */
	protected function resolvePermissions()
	{
		global $USER;

		$this->canSeeAll = $USER->IsAdmin()
			|| (!empty($this->arParams['VIEW_ALL_GROUPS'])
				&& array_intersect($this->arParams['VIEW_ALL_GROUPS'], array_map('intval', $USER->GetUserGroupArray())));

		if ($this->canSeeAll)
		{
			$this->allowedUserIds = null;
			$this->isAdmin = true;
			return;
		}

		$subordinates = $this->arParams['HEADS_SEE_SUBORDINATES'] === 'Y' ? $this->loadSubordinateIds() : [];
		$this->allowedUserIds = array_values(array_unique(array_merge([$this->currentUserId], $subordinates)));
		$this->isAdmin = !empty($subordinates);
	}

	protected function loadSubordinateIds()
	{
		if (!Loader::includeModule('intranet') || !method_exists('CIntranetUtils', 'GetSubordinateDepartments'))
		{
			return [];
		}

		$departments = CIntranetUtils::GetSubordinateDepartments(
			$this->currentUserId,
			$this->arParams['HEADS_RECURSIVE'] === 'Y'
		);
		$departments = array_values(array_filter(array_map('intval', (array)$departments)));
		if (!$departments)
		{
			return [];
		}

		$ids = [];
		$by = 'ID';
		$order = 'ASC';
		$res = CUser::GetList($by, $order, ['UF_DEPARTMENT' => $departments, 'ACTIVE' => 'Y'], ['FIELDS' => ['ID']]);
		while ($u = $res->Fetch())
		{
			$ids[] = (int)$u['ID'];
		}

		return array_values(array_diff(array_unique($ids), [$this->currentUserId]));
	}

	protected function buildUserScopeField()
	{
		$connection = Application::getConnection();
		$ids = [];
		$res = $connection->query('SELECT DISTINCT TU.USER_ID FROM b_bp_task_user TU INNER JOIN b_bp_task T ON T.ID = TU.TASK_ID WHERE TU.STATUS = 0 AND T.STATUS = 0');
		while ($r = $res->fetch())
		{
			$ids[] = (int)$r['USER_ID'];
		}
		// руководитель видит в списке только себя и своих сотрудников
		if ($this->allowedUserIds !== null)
		{
			$ids = array_values(array_intersect($ids, $this->allowedUserIds));
		}
		$this->loadUserNames($ids);

		$items = [];
		foreach ($ids as $id)
		{
			$items[$id] = $this->userNames[$id] ?? ('#' . $id);
		}
		asort($items);
		$items = ['all' => $this->canSeeAll ? '— Все сотрудники —' : '— Все мои сотрудники —'] + $items;

		return [
			'id' => 'USER_ID',
			'name' => 'Ответственный',
			'type' => 'list',
			'items' => $items,
			'params' => ['multiple' => 'Y'],
			'default' => true,
		];
	}

	protected function resolveScopeUsers(array $userField)
	{
		$raw = $this->filterOptions->getFilter([$userField]);
		$value = (array)($raw['USER_ID'] ?? []);
		$value = array_filter($value, static function ($v) { return $v !== '' && $v !== null; });
		$sorted = array_map('strval', $value);
		sort($sorted);
		$this->userScopeKey = implode(',', $sorted);
		if (!$value)
		{
			return [$this->currentUserId];
		}
		if (in_array('all', array_map('strval', $value), true))
		{
			return $this->allowedUserIds; // null = все сотрудники
		}
		$ids = array_map('intval', $value);
		if ($this->allowedUserIds !== null)
		{
			$ids = array_values(array_intersect($ids, $this->allowedUserIds));
		}
		return $ids ?: [$this->currentUserId];
	}

	protected function buildTemplateField(array $rows)
	{
		$items = [];
		foreach ($rows as $row)
		{
			if ($row['TEMPLATE_ID'])
			{
				$items[$row['TEMPLATE_ID']] = $row['TEMPLATE_NAME'] !== '' ? $row['TEMPLATE_NAME'] : ('Шаблон #' . $row['TEMPLATE_ID']);
			}
		}
		asort($items);

		return [
			'id' => 'TEMPLATE_ID',
			'name' => 'Бизнес-процесс',
			'type' => 'list',
			'items' => ['' => 'Все процессы'] + $items,
			'default' => true,
		];
	}

	protected function buildFilterFields(array $rows, array $templateField, $userField, array $props, $templateId)
	{
		$states = [];
		$starters = [];
		foreach ($rows as $row)
		{
			if ($templateId && $row['TEMPLATE_ID'] !== $templateId)
			{
				continue;
			}
			if ($row['STATE_TITLE'] !== '')
			{
				$states[$row['STATE_TITLE']] = $row['STATE_TITLE'];
			}
			if ($row['STARTED_BY'])
			{
				$starters[$row['STARTED_BY']] = $this->userNames[$row['STARTED_BY']] ?? ('#' . $row['STARTED_BY']);
			}
		}
		ksort($states);
		asort($starters);

		$fields = [];
		$fields[] = $templateField;
		if ($userField)
		{
			$fields[] = $userField;
		}
		$fields[] = ['id' => 'STATE_TITLE', 'name' => 'Статус процесса', 'type' => 'list', 'items' => $states, 'params' => ['multiple' => 'Y'], 'default' => true];
		$fields[] = ['id' => 'IS_OVERDUE', 'name' => 'Просрочено', 'type' => 'list', 'items' => ['Y' => 'Да', 'N' => 'Нет']];
		$fields[] = ['id' => 'TASK_NAME', 'name' => 'Название задания', 'type' => 'string'];
		$fields[] = ['id' => 'DOCUMENT_NAME', 'name' => 'Документ', 'type' => 'string'];
		$fields[] = ['id' => 'STARTED_BY', 'name' => 'Кто запустил', 'type' => 'list', 'items' => $starters, 'params' => ['multiple' => 'Y']];
		$fields[] = ['id' => 'MODIFIED', 'name' => 'Дата задания', 'type' => 'date'];
		$fields[] = ['id' => 'OVERDUE_DATE', 'name' => 'Срок', 'type' => 'date'];
		$fields[] = ['id' => 'STARTED', 'name' => 'Дата запуска процесса', 'type' => 'date'];

		$n = 0;
		foreach ($props as $prop)
		{
			$field = [
				'id' => 'PROP_' . $prop['ID'],
				'name' => $prop['NAME'],
				'default' => $n++ < self::DEFAULT_PROP_FIELDS,
			];
			switch ($prop['KIND'])
			{
				case 'list':
				case 'elink':
				case 'user':
					$field['type'] = 'list';
					$field['items'] = $prop['ENUM'];
					$field['params'] = ['multiple' => 'Y'];
					break;
				case 'number':
					$field['type'] = 'number';
					break;
				case 'date':
					$field['type'] = 'date';
					break;
				default:
					$field['type'] = 'string';
			}
			$fields[] = $field;
		}

		return $fields;
	}

	protected function applyFilter(array $rows, array $filter, array $props, $templateId)
	{
		$find = trim((string)($filter['FIND'] ?? ''));

		$result = [];
		foreach ($rows as $row)
		{
			if ($templateId && $row['TEMPLATE_ID'] !== $templateId)
			{
				continue;
			}

			if ($find !== '')
			{
				$haystack = $row['TASK_NAME'] . ' ' . $row['DOCUMENT_NAME'] . ' ' . $row['STATE_TITLE'];
				foreach ($row['PROPS'] as $p)
				{
					$haystack .= ' ' . $p['TEXT'];
				}
				if (mb_stripos($haystack, $find) === false)
				{
					continue;
				}
			}

			if (!$this->matchList([$row['STATE_TITLE']], $filter['STATE_TITLE'] ?? null)) continue;
			if (!$this->matchList([$row['STARTED_BY']], $filter['STARTED_BY'] ?? null)) continue;
			if (!$this->matchString([$row['TASK_NAME']], $filter['TASK_NAME'] ?? null)) continue;
			if (!$this->matchString([$row['DOCUMENT_NAME']], $filter['DOCUMENT_NAME'] ?? null)) continue;
			if (!$this->matchDate([$row['MODIFIED_TS']], $filter, 'MODIFIED')) continue;
			if (!$this->matchDate([$row['OVERDUE_TS']], $filter, 'OVERDUE_DATE')) continue;
			if (!$this->matchDate([$row['STARTED_TS']], $filter, 'STARTED')) continue;

			if (!empty($filter['IS_OVERDUE']))
			{
				$need = $filter['IS_OVERDUE'] === 'Y';
				if ($row['IS_OVERDUE'] !== $need) continue;
			}

			$ok = true;
			foreach ($props as $prop)
			{
				$fid = 'PROP_' . $prop['ID'];
				$raw = $row['PROPS'][$prop['ID']]['RAW'] ?? [];
				switch ($prop['KIND'])
				{
					case 'list':
					case 'elink':
					case 'user':
						$ok = $this->matchList($raw, $filter[$fid] ?? null);
						break;
					case 'number':
						$ok = $this->matchNumber($raw, $filter, $fid);
						break;
					case 'date':
						$ok = $this->matchDate($raw, $filter, $fid);
						break;
					default:
						$ok = $this->matchString($raw, $filter[$fid] ?? null);
				}
				if (!$ok) break;
			}
			if (!$ok) continue;

			$result[] = $row;
		}

		return $result;
	}

	protected function matchList(array $values, $selected)
	{
		if ($selected === null || $selected === '' || $selected === [])
		{
			return true;
		}
		$selected = array_map('strval', (array)$selected);
		foreach ($values as $v)
		{
			if (in_array((string)$v, $selected, true))
			{
				return true;
			}
		}
		return false;
	}

	protected function matchString(array $values, $needle)
	{
		$needle = trim((string)$needle);
		if ($needle === '')
		{
			return true;
		}
		foreach ($values as $v)
		{
			if (mb_stripos((string)$v, $needle) !== false)
			{
				return true;
			}
		}
		return false;
	}

	protected function matchNumber(array $values, array $filter, $id)
	{
		$from = $filter[$id . '_from'] ?? '';
		$to = $filter[$id . '_to'] ?? '';
		if ($from === '' && $to === '')
		{
			return true;
		}
		foreach ($values as $v)
		{
			if (($from === '' || $v >= (float)str_replace(',', '.', $from))
				&& ($to === '' || $v <= (float)str_replace(',', '.', $to)))
			{
				return true;
			}
		}
		return false;
	}

	protected function matchDate(array $values, array $filter, $id)
	{
		$from = (string)($filter[$id . '_from'] ?? '');
		$to = (string)($filter[$id . '_to'] ?? '');
		if ($from === '' && $to === '')
		{
			return true;
		}
		$fromTs = $from !== '' ? MakeTimeStamp($from) : null;
		$toTs = $to !== '' ? MakeTimeStamp($to) : null;
		// Если в «по» дата без времени - включаем весь день
		if ($toTs && !preg_match('/\d{1,2}:\d{2}/', $to))
		{
			$toTs += 86399;
		}
		foreach ($values as $v)
		{
			if (!$v) continue;
			if (($fromTs === null || $v >= $fromTs) && ($toTs === null || $v <= $toTs))
			{
				return true;
			}
		}
		return false;
	}

	/* ===================== Сортировка и грид ===================== */

	protected function sortValue(array $row, $field)
	{
		switch ($field)
		{
			case 'ID': return $row['ID'];
			case 'TASK_NAME': return $row['TASK_NAME'];
			case 'DOCUMENT_NAME': return $row['DOCUMENT_NAME'];
			case 'TEMPLATE_NAME': return $row['TEMPLATE_NAME'];
			case 'STATE_TITLE': return $row['STATE_TITLE'];
			case 'MODIFIED': return $row['MODIFIED_TS'];
			case 'OVERDUE_DATE': return $row['OVERDUE_TS'];
			case 'STARTED': return $row['STARTED_TS'];
			case 'STARTED_BY': return $this->userNames[$row['STARTED_BY']] ?? '';
			case 'USER': return $this->userNames[$row['USER_ID']] ?? '';
		}
		if (strpos($field, 'PROP_') === 0)
		{
			$propId = (int)substr($field, 5);
			return $row['PROPS'][$propId]['SORT'] ?? null;
		}
		return null;
	}

	protected function sortRows(array $rows, array $sort)
	{
		if (!$sort)
		{
			return $rows;
		}
		$field = (string)key($sort);
		$desc = strtolower((string)current($sort)) === 'desc';

		usort($rows, function ($a, $b) use ($field, $desc) {
			$va = $this->sortValue($a, $field);
			$vb = $this->sortValue($b, $field);
			// пустые значения всегда в конце
			$emptyA = ($va === null || $va === '' || ($va === 0 && $field !== 'ID'));
			$emptyB = ($vb === null || $vb === '' || ($vb === 0 && $field !== 'ID'));
			if ($emptyA || $emptyB) return $emptyA === $emptyB ? 0 : ($emptyA ? 1 : -1);
			if (is_numeric($va) && is_numeric($vb))
			{
				$cmp = $va <=> $vb;
			}
			else
			{
				$cmp = strnatcasecmp((string)$va, (string)$vb);
			}
			return $desc ? -$cmp : $cmp;
		});

		return $rows;
	}

	protected function buildColumns(array $props)
	{
		$columns = [
			['id' => 'ID', 'name' => 'ID', 'sort' => 'ID', 'default' => false],
			['id' => 'TASK_NAME', 'name' => 'Задание', 'sort' => 'TASK_NAME', 'default' => true],
			['id' => 'DOCUMENT_NAME', 'name' => 'Документ', 'sort' => 'DOCUMENT_NAME', 'default' => true],
			['id' => 'TEMPLATE_NAME', 'name' => 'Бизнес-процесс', 'sort' => 'TEMPLATE_NAME', 'default' => true],
			['id' => 'STATE_TITLE', 'name' => 'Статус', 'sort' => 'STATE_TITLE', 'default' => true],
			['id' => 'MODIFIED', 'name' => 'Дата задания', 'sort' => 'MODIFIED', 'default' => true],
			['id' => 'OVERDUE_DATE', 'name' => 'Срок', 'sort' => 'OVERDUE_DATE', 'default' => true],
			['id' => 'STARTED', 'name' => 'Запущен', 'sort' => 'STARTED', 'default' => false],
			['id' => 'STARTED_BY', 'name' => 'Кто запустил', 'sort' => 'STARTED_BY', 'default' => true],
		];
		if ($this->isAdmin)
		{
			$columns[] = ['id' => 'USER', 'name' => 'Ответственный', 'sort' => 'USER', 'default' => true];
		}
		foreach ($props as $prop)
		{
			$columns[] = ['id' => 'PROP_' . $prop['ID'], 'name' => $prop['NAME'], 'sort' => 'PROP_' . $prop['ID'], 'default' => true];
		}
		return $columns;
	}

	protected function buildGridRows(array $rows, array $props)
	{
		$gridRows = [];
		foreach ($rows as $row)
		{
			$url = str_replace('#ID#', $row['ID'], $this->arParams['TASK_URL']);
			$jsOpen = 'BX.SidePanel.Instance.open(' . CUtil::PhpToJSObject($url) . ', {cacheable: false}); return false;';

			$taskName = htmlspecialcharsbx($row['TASK_NAME'] !== '' ? $row['TASK_NAME'] : ('Задание #' . $row['ID']));
			$overdue = $row['OVERDUE_TS'] ? ConvertTimeStamp($row['OVERDUE_TS'], 'FULL') : '';
			if ($row['IS_OVERDUE'])
			{
				$overdue = '<span style="color:#e92f2a;font-weight:600">' . htmlspecialcharsbx($overdue) . '</span>';
			}
			else
			{
				$overdue = htmlspecialcharsbx($overdue);
			}

			$columns = [
				'ID' => $row['ID'],
				'TASK_NAME' => '<a href="' . htmlspecialcharsbx($url) . '" onclick="' . htmlspecialcharsbx($jsOpen) . '">' . $taskName . '</a>',
				'DOCUMENT_NAME' => htmlspecialcharsbx($row['DOCUMENT_NAME']),
				'TEMPLATE_NAME' => htmlspecialcharsbx($row['TEMPLATE_NAME']),
				'STATE_TITLE' => htmlspecialcharsbx($row['STATE_TITLE']),
				'MODIFIED' => $row['MODIFIED_TS'] ? ConvertTimeStamp($row['MODIFIED_TS'], 'FULL') : '',
				'OVERDUE_DATE' => $overdue,
				'STARTED' => $row['STARTED_TS'] ? ConvertTimeStamp($row['STARTED_TS'], 'FULL') : '',
				'STARTED_BY' => htmlspecialcharsbx($this->userNames[$row['STARTED_BY']] ?? ''),
				'USER' => htmlspecialcharsbx($this->userNames[$row['USER_ID']] ?? ''),
			];
			foreach ($props as $prop)
			{
				$columns['PROP_' . $prop['ID']] = htmlspecialcharsbx($row['PROPS'][$prop['ID']]['TEXT'] ?? '');
			}

			$gridRows[] = [
				'id' => $row['KEY'],
				'data' => ['ID' => $row['ID']],
				'columns' => $columns,
				'actions' => [
					['text' => 'Открыть задание', 'onclick' => $jsOpen, 'default' => true],
				],
			];
		}
		return $gridRows;
	}

	/* ===================== Выгрузка в Excel ===================== */

	/**
	 * Отдаёт .xlsx с текущей выборкой. Колонки - видимые колонки грида в том же порядке
	 * + ссылка на задание. Даты и числа пишутся настоящими значениями Excel,
	 * поэтому в файле работают сортировка и автофильтр.
	 */
	protected function exportExcel(array $rows, array $props, GridOptions $gridOptions)
	{
		global $APPLICATION;

		$allColumns = [];
		foreach ($this->buildColumns($props) as $col)
		{
			$allColumns[$col['id']] = $col;
		}

		$visible = (array)$gridOptions->GetVisibleColumns();
		$columnIds = [];
		foreach ($visible as $id)
		{
			if (isset($allColumns[$id]))
			{
				$columnIds[] = $id;
			}
		}
		if (!$columnIds)
		{
			foreach ($allColumns as $id => $col)
			{
				if (!empty($col['default']))
				{
					$columnIds[] = $id;
				}
			}
		}
		$columnIds[] = 'LINK';
		$allColumns['LINK'] = ['id' => 'LINK', 'name' => 'Ссылка на задание'];

		$header = [];
		foreach ($columnIds as $id)
		{
			$header[] = $allColumns[$id]['name'];
		}

		$data = [];
		foreach ($rows as $row)
		{
			$line = [];
			foreach ($columnIds as $id)
			{
				$line[] = $this->exportCell($row, $id, $props);
			}
			$data[] = $line;
		}

		$date = date('Y-m-d');
		$APPLICATION->RestartBuffer();
		while (ob_get_level() > 0)
		{
			ob_end_clean();
		}

		if (class_exists('ZipArchive'))
		{
			$file = $this->buildXlsx($header, $data, $columnIds);
			header('Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
			header('Content-Disposition: attachment; filename="bp_tasks_' . $date . '.xlsx"; filename*=UTF-8\'\'' . rawurlencode('Задания БП ' . $date . '.xlsx'));
			header('Content-Length: ' . filesize($file));
			header('Cache-Control: no-store');
			readfile($file);
			@unlink($file);
		}
		else
		{
			// Запасной вариант без zip: CSV, который Excel открывает корректно (BOM + ;)
			header('Content-Type: text/csv; charset=UTF-8');
			header('Content-Disposition: attachment; filename="bp_tasks_' . $date . '.csv"');
			$out = fopen('php://output', 'w');
			fwrite($out, "\xEF\xBB\xBF");
			fputcsv($out, $header, ';');
			foreach ($data as $line)
			{
				$plain = [];
				foreach ($line as [$type, $value])
				{
					if ($type === 'dt') $plain[] = $value ? ConvertTimeStamp($value, 'FULL') : '';
					elseif ($type === 'd') $plain[] = $value ? ConvertTimeStamp($value, 'SHORT') : '';
					else $plain[] = (string)$value;
				}
				fputcsv($out, $plain, ';');
			}
			fclose($out);
		}
		die();
	}

	/**
	 * @return array [тип, значение]; типы: s - текст, n - число, dt - дата и время, d - дата
	 */
	protected function exportCell(array $row, $columnId, array $props)
	{
		switch ($columnId)
		{
			case 'ID': return ['n', $row['ID']];
			case 'TASK_NAME': return ['s', $row['TASK_NAME']];
			case 'DOCUMENT_NAME': return ['s', $row['DOCUMENT_NAME']];
			case 'TEMPLATE_NAME': return ['s', $row['TEMPLATE_NAME']];
			case 'STATE_TITLE': return ['s', $row['STATE_TITLE']];
			case 'MODIFIED': return ['dt', $row['MODIFIED_TS']];
			case 'OVERDUE_DATE': return ['dt', $row['OVERDUE_TS']];
			case 'STARTED': return ['dt', $row['STARTED_TS']];
			case 'STARTED_BY': return ['s', $this->userNames[$row['STARTED_BY']] ?? ''];
			case 'USER': return ['s', $this->userNames[$row['USER_ID']] ?? ''];
			case 'LINK':
				$url = str_replace('#ID#', $row['ID'], $this->arParams['TASK_URL']);
				$host = ($this->request->isHttps() ? 'https://' : 'http://') . $this->request->getHttpHost();
				return ['s', $host . $url];
		}

		if (strpos($columnId, 'PROP_') === 0)
		{
			$propId = (int)substr($columnId, 5);
			$prop = $props[$propId] ?? null;
			$value = $row['PROPS'][$propId] ?? null;
			if (!$prop || !$value)
			{
				return ['s', ''];
			}
			// одно значение числа/даты - пишем как число/дату, несколько - текстом через запятую
			if (count($value['RAW']) === 1)
			{
				if ($prop['KIND'] === 'number')
				{
					return ['n', reset($value['RAW'])];
				}
				if ($prop['KIND'] === 'date')
				{
					return [$prop['WITH_TIME'] ? 'dt' : 'd', reset($value['RAW'])];
				}
			}
			return ['s', $value['TEXT']];
		}

		return ['s', ''];
	}

	/**
	 * Минимальный xlsx без сторонних библиотек: один лист, жирная шапка,
	 * закреплённая первая строка, автофильтр.
	 */
	protected function buildXlsx(array $header, array $data, array $columnIds)
	{
		$esc = static function ($v) {
			$v = preg_replace('/[^\x{9}\x{A}\x{D}\x{20}-\x{D7FF}\x{E000}-\x{FFFD}]/u', '', (string)$v);
			if (mb_strlen($v) > 32000)
			{
				$v = mb_substr($v, 0, 32000);
			}
			return htmlspecialchars($v, ENT_XML1 | ENT_QUOTES, 'UTF-8');
		};
		$colLetter = static function ($i) {
			$s = '';
			for ($i++; $i > 0; $i = intdiv($i - 1, 26))
			{
				$s = chr(65 + ($i - 1) % 26) . $s;
			}
			return $s;
		};
		$excelDate = static function ($ts) {
			return ($ts + (int)date('Z', $ts)) / 86400 + 25569;
		};

		$colCount = count($header);
		$lastCol = $colLetter($colCount - 1);
		$lastRow = count($data) + 1;

		// ширина колонок
		$widths = [];
		foreach ($columnIds as $i => $id)
		{
			$widths[$i] = in_array($id, ['TASK_NAME', 'DOCUMENT_NAME', 'LINK'], true) ? 45
				: (in_array($id, ['ID'], true) ? 8 : 20);
		}

		$sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
			. '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
			. '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
			. '<cols>';
		foreach ($widths as $i => $w)
		{
			$n = $i + 1;
			$sheet .= '<col min="' . $n . '" max="' . $n . '" width="' . $w . '" customWidth="1"/>';
		}
		$sheet .= '</cols><sheetData>';

		$sheet .= '<row r="1">';
		foreach ($header as $i => $title)
		{
			$sheet .= '<c r="' . $colLetter($i) . '1" t="inlineStr" s="1"><is><t>' . $esc($title) . '</t></is></c>';
		}
		$sheet .= '</row>';

		foreach ($data as $r => $line)
		{
			$rowNum = $r + 2;
			$sheet .= '<row r="' . $rowNum . '">';
			foreach ($line as $i => [$type, $value])
			{
				$ref = $colLetter($i) . $rowNum;
				if (($type === 'dt' || $type === 'd') && $value)
				{
					$sheet .= '<c r="' . $ref . '" s="' . ($type === 'dt' ? 2 : 3) . '"><v>' . $excelDate($value) . '</v></c>';
				}
				elseif ($type === 'n' && $value !== '' && $value !== null)
				{
					$sheet .= '<c r="' . $ref . '"><v>' . (0 + $value) . '</v></c>';
				}
				elseif ($type === 's' && (string)$value !== '')
				{
					$sheet .= '<c r="' . $ref . '" t="inlineStr"><is><t xml:space="preserve">' . $esc($value) . '</t></is></c>';
				}
			}
			$sheet .= '</row>';
		}
		$sheet .= '</sheetData>'
			. '<autoFilter ref="A1:' . $lastCol . $lastRow . '"/>'
			. '</worksheet>';

		$workbook = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
			. '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
			. '<sheets><sheet name="Задания" sheetId="1" r:id="rId1"/></sheets>'
			. '<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">\'Задания\'!$A$1:$' . $lastCol . '$' . $lastRow . '</definedName></definedNames>'
			. '</workbook>';

		$styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
			. '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
			. '<numFmts count="1"><numFmt numFmtId="164" formatCode="dd.mm.yyyy hh:mm"/></numFmts>'
			. '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
			. '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'
			. '<fill><patternFill patternType="solid"><fgColor rgb="FFE8EEF5"/><bgColor indexed="64"/></patternFill></fill></fills>'
			. '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
			. '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
			. '<cellXfs count="4">'
			. '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
			. '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>'
			. '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'
			. '<xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'
			. '</cellXfs>'
			. '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>'
			. '</styleSheet>';

		$contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
			. '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
			. '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
			. '<Default Extension="xml" ContentType="application/xml"/>'
			. '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
			. '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
			. '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
			. '</Types>';

		$rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
			. '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
			. '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
			. '</Relationships>';

		$workbookRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
			. '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
			. '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
			. '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
			. '</Relationships>';

		$file = tempnam(sys_get_temp_dir(), 'bpx');
		$zip = new ZipArchive();
		$zip->open($file, ZipArchive::OVERWRITE);
		$zip->addFromString('[Content_Types].xml', $contentTypes);
		$zip->addFromString('_rels/.rels', $rootRels);
		$zip->addFromString('xl/workbook.xml', $workbook);
		$zip->addFromString('xl/_rels/workbook.xml.rels', $workbookRels);
		$zip->addFromString('xl/styles.xml', $styles);
		$zip->addFromString('xl/worksheets/sheet1.xml', $sheet);
		$zip->close();

		return $file;
	}

	/* ===================== Утилиты ===================== */

	protected function toTimestamp($value)
	{
		if ($value instanceof \Bitrix\Main\Type\DateTime || $value instanceof \Bitrix\Main\Type\Date)
		{
			return $value->getTimestamp();
		}
		$value = trim((string)$value);
		if ($value === '' || strpos($value, '0000-00-00') === 0)
		{
			return 0;
		}
		if (preg_match('/^\d{4}-\d{2}-\d{2}/', $value))
		{
			$ts = strtotime($value);
			return $ts ?: 0;
		}
		return (int)MakeTimeStamp($value);
	}
}
