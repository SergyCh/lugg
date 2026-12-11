<?php

namespace Luggar\Docgen\Tasks;

use Bitrix\Main\Application;
use Bitrix\Main\Config\Option;
use Bitrix\Main\Loader;
use Bitrix\Tasks\CheckList\Internals\CheckList;
use Bitrix\Tasks\CheckList\Task\TaskCheckListFacade;

/**
 * Синхронизация чек-листа задачи с HTML-полем задачи.
 *
 * Обработчики событий tasks: OnTaskAdd и OnTaskUpdate (регистрация в install/register_events.php).
 *
 * Логика:
 *  - срабатывает для любой задачи, где заполнено / изменено HTML-поле (без привязки к пользователям);
 *  - ведёт ОДИН «свой» чек-лист с фиксированным названием, другие чек-листы задачи не трогает;
 *  - формат поля: «Наименование|Кол-во;Наименование|Кол-во;» (см. TableTextParser),
 *    пункт чек-листа: «Наименование — Кол-во»; если формат другой, разбирается HTML-список или строки;
 *  - при изменении поля: новые пункты добавляет, исчезнувшие удаляет, совпадающие по наименованию
 *    оставляет (отметка «выполнено» сохраняется), у них обновляется количество в тексте;
 *  - если поле очистили, свой чек-лист удаляется.
 *
 * Синхронизация запускается фоновым заданием (после ответа сервера). Иначе форма задачи
 * сохраняет свои чек-листы ПОСЛЕ события и затирает добавленные нами пункты.
 *
 * Настройки задаются на странице настроек модуля (options.php), вкладка «Чек-лист из поля задачи»:
 *  task_html_uf              код поля; пусто — обработка выключена
 *  task_html_checklist_title название чек-листа
 */
class HtmlChecklistSync
{
    private const MODULE_ID = 'luggar.docgen';

    /** @var array<int, bool> задачи, синхронизация которых идёт прямо сейчас (защита от рекурсии) */
    private static array $processing = [];

    /** @var array<int, bool> задачи, для которых фоновое задание уже поставлено в этом хите */
    private static array $scheduled = [];

    // ---------------------------------------------------------------------
    // Обработчики событий
    // ---------------------------------------------------------------------

    public static function onTaskAdd($taskId, $fields = []): void
    {
        // Если поле передано и пустое, чек-лист делать не из чего. Если не передано
        // (бывает при создании через API), проверим значение из БД в sync()
        $uf = self::getUfCode();
        if ($uf === '')
        {
            return; // поле не выбрано в настройках модуля
        }

        if (is_array($fields) && array_key_exists($uf, $fields) && self::normalizeHtml($fields[$uf]) === '')
        {
            return;
        }

        self::schedule((int)$taskId);
    }

    public static function onTaskUpdate($taskId, $fields = [], $before = []): void
    {
        $taskId = (int)$taskId;
        if (isset(self::$processing[$taskId]))
        {
            return;
        }

        $uf = self::getUfCode();
        if ($uf === '')
        {
            return;
        }

        // Поле не передавали: значит, его не меняли
        if (!is_array($fields) || !array_key_exists($uf, $fields))
        {
            return;
        }

        // Поле передали, но значение не изменилось (например, форма отправила его как было)
        if (
            is_array($before)
            && array_key_exists($uf, $before)
            && self::normalizeHtml($before[$uf]) === self::normalizeHtml($fields[$uf])
        )
        {
            return;
        }

        self::schedule($taskId);
    }

    // ---------------------------------------------------------------------
    // Синхронизация
    // ---------------------------------------------------------------------

    private static function schedule(int $taskId): void
    {
        if ($taskId <= 0 || isset(self::$scheduled[$taskId]))
        {
            return;
        }
        self::$scheduled[$taskId] = true;

        // В CLI (агенты на cron) фоновых заданий после ответа нет, выполняем сразу
        if (PHP_SAPI === 'cli')
        {
            self::sync($taskId);
            return;
        }

        Application::getInstance()->addBackgroundJob([self::class, 'sync'], [$taskId]);
    }

    public static function sync(int $taskId): void
    {
        if (isset(self::$processing[$taskId]))
        {
            return;
        }
        self::$processing[$taskId] = true;

        try
        {
            if (self::getUfCode() === '' || !Loader::includeModule('tasks'))
            {
                return;
            }

            $task = self::loadTask($taskId);
            if (!$task)
            {
                return;
            }

            // Действуем от имени постановщика: у него точно есть права на чек-лист
            $actorId = (int)$task['CREATED_BY'];
            // Сначала таблица «Наименование|Кол-во;», иначе HTML-список или строки
            $tree = TableTextParser::parse($task['HTML']) ?? HtmlListParser::parse($task['HTML']);

            self::applyTree($taskId, $actorId, $tree);
        }
        catch (\Throwable $e)
        {
            \AddMessage2Log(
                'HtmlChecklistSync, задача ' . $taskId . ': ' . $e->getMessage() . "\n" . $e->getTraceAsString(),
                self::MODULE_ID
            );
        }
        finally
        {
            unset(self::$processing[$taskId]);
        }
    }

    private static function loadTask(int $taskId): ?array
    {
        $row = \CTasks::GetList(
            [],
            ['ID' => $taskId, 'CHECK_PERMISSIONS' => 'N'],
            ['ID', 'CREATED_BY', 'RESPONSIBLE_ID']
        )->Fetch();

        if (!$row)
        {
            return null;
        }

        global $USER_FIELD_MANAGER;
        $row['HTML'] = (string)$USER_FIELD_MANAGER->GetUserFieldValue('TASKS_TASK', self::getUfCode(), $taskId);

        return $row;
    }

    /**
     * Приводит «свой» чек-лист задачи к дереву $tree.
     */
    private static function applyTree(int $taskId, int $actorId, array $tree): void
    {
        $title = self::getChecklistTitle();
        $items = TaskCheckListFacade::getItemsForEntity($taskId, $actorId);
        $items = is_array($items) ? $items : [];

        $childrenByParent = [];
        $root = null;
        foreach ($items as $item)
        {
            $parentId = (int)($item['PARENT_ID'] ?? 0);
            $childrenByParent[$parentId][] = $item;

            if ($parentId === 0 && $root === null && trim((string)$item['TITLE']) === $title)
            {
                $root = $item;
            }
        }

        // Поле пустое: удаляем свой чек-лист, если он есть
        if (empty($tree))
        {
            if ($root)
            {
                self::deleteSubtree($taskId, $actorId, $root, $childrenByParent);
            }
            return;
        }

        if (!$root)
        {
            $rootId = self::addItem($taskId, $actorId, [
                'TITLE' => $title,
                'PARENT_ID' => 0,
                'SORT_INDEX' => count($childrenByParent[0] ?? []),
            ]);
            $existingChildren = [];
        }
        else
        {
            $rootId = (int)$root['ID'];
            $existingChildren = $childrenByParent[$rootId] ?? [];
        }

        self::syncLevel($taskId, $actorId, $rootId, $tree, $existingChildren, $childrenByParent);
    }

    private static function syncLevel(
        int $taskId,
        int $actorId,
        int $parentId,
        array $nodes,
        array $existing,
        array $childrenByParent
    ): void
    {
        // Существующие пункты уровня по нормализованному тексту (дубли идут в очередь)
        $byKey = [];
        foreach ($existing as $item)
        {
            $byKey[TableTextParser::keyFromTitle((string)$item['TITLE'])][] = $item;
        }

        foreach ($nodes as $sort => $node)
        {
            $key = $node['key'] ?? TableTextParser::keyFromTitle($node['title']);

            if (!empty($byKey[$key]))
            {
                // Пункт уже есть: отметка «выполнено» сохраняется,
                // при необходимости обновляем текст (изменилось количество) и порядок
                $item = array_shift($byKey[$key]);
                $itemId = (int)$item['ID'];

                $changes = [];
                if ((string)$item['TITLE'] !== $node['title'])
                {
                    $changes['TITLE'] = $node['title'];
                }
                if ((int)($item['SORT_INDEX'] ?? -1) !== $sort)
                {
                    $changes['SORT_INDEX'] = $sort;
                }
                if ($changes)
                {
                    self::updateItem($taskId, $actorId, $item, $changes);
                }

                $itemChildren = $childrenByParent[$itemId] ?? [];
            }
            else
            {
                $itemId = self::addItem($taskId, $actorId, [
                    'TITLE' => $node['title'],
                    'PARENT_ID' => $parentId,
                    'SORT_INDEX' => $sort,
                    'IS_COMPLETE' => false,
                ]);
                $itemChildren = [];
            }

            if (!empty($node['children']) || !empty($itemChildren))
            {
                self::syncLevel($taskId, $actorId, $itemId, $node['children'], $itemChildren, $childrenByParent);
            }
        }

        // Пунктов, оставшихся без пары, в HTML больше нет: удаляем
        foreach ($byKey as $rest)
        {
            foreach ($rest as $item)
            {
                self::deleteSubtree($taskId, $actorId, $item, $childrenByParent);
            }
        }
    }

    // ---------------------------------------------------------------------
    // Работа с API чек-листов. Только эти три метода зависят от версии модуля tasks,
    // сверять с bitrix/modules/tasks/lib/checklist/internals/checklistfacade.php
    // ---------------------------------------------------------------------

    private static function addItem(int $taskId, int $actorId, array $fields): int
    {
        $result = TaskCheckListFacade::add($taskId, $actorId, $fields);
        if (!$result->isSuccess())
        {
            throw new \RuntimeException('Не удалось добавить пункт: ' . implode('; ', $result->getErrorMessages()));
        }

        /** @var CheckList $checkList */
        $checkList = $result->getData()['ITEM'];

        return (int)$checkList->getFields()['ID'];
    }

    private static function updateItem(int $taskId, int $actorId, array $item, array $fields): void
    {
        $checkList = new CheckList((int)$item['ID'], $actorId, TaskCheckListFacade::class, $item);
        $result = TaskCheckListFacade::update($taskId, $actorId, $checkList, $fields);
        if (!$result->isSuccess())
        {
            throw new \RuntimeException('Не удалось обновить пункт ' . $item['ID'] . ': ' . implode('; ', $result->getErrorMessages()));
        }
    }

    private static function deleteSubtree(int $taskId, int $actorId, array $item, array $childrenByParent): void
    {
        // Сначала дети, потом сам пункт
        foreach ($childrenByParent[(int)$item['ID']] ?? [] as $child)
        {
            self::deleteSubtree($taskId, $actorId, $child, $childrenByParent);
        }

        $checkList = new CheckList((int)$item['ID'], $actorId, TaskCheckListFacade::class, $item);
        $result = TaskCheckListFacade::delete($taskId, $actorId, $checkList);
        if (!$result->isSuccess())
        {
            throw new \RuntimeException('Не удалось удалить пункт ' . $item['ID'] . ': ' . implode('; ', $result->getErrorMessages()));
        }
    }

    // ---------------------------------------------------------------------
    // Вспомогательное
    // ---------------------------------------------------------------------


    private static function normalizeHtml($value): string
    {
        if (is_array($value))
        {
            $value = implode('', $value);
        }
        return trim(preg_replace('~\s+~u', ' ', (string)$value));
    }

    private static function getUfCode(): string
    {
        return trim(Option::get(self::MODULE_ID, 'task_html_uf', ''));
    }


    private static function getChecklistTitle(): string
    {
        $title = trim(Option::get(self::MODULE_ID, 'task_html_checklist_title', ''));
        return $title !== '' ? $title : 'Чек-лист из описания';
    }
}
