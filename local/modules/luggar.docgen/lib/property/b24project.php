<?php
namespace Luggar\DocGen\Property;

use Bitrix\Main\Loader;

/**
 * Тип свойства «Проект Битрикс24»: выпадающий список проектов портала (раздел «Проекты»).
 * Список строится автоматически из b_sonet_group, ничего вручную поддерживать не нужно:
 * новый проект сразу появляется в списке, переименование видно сразу.
 * Хранится ID проекта (рабочей группы).
 *
 * Настройки (USER_TYPE_SETTINGS), все необязательные:
 *   ONLY_PROJECTS  Y (по умолчанию) — только проекты; N — также обычные рабочие группы
 *   SHOW_CLOSED    N (по умолчанию) — архивные проекты не показываются; Y — показываются
 *   CHECK_ACCESS   N (по умолчанию) — все проекты; Y — только доступные текущему пользователю
 */
class B24Project extends HlReference
{
    const USER_TYPE = 'luggar_b24_project';
    const DESCRIPTION = 'Проект Битрикс24';

    public static $testItems = null;

    public static function getSettings($property)
    {
        $s = isset($property['USER_TYPE_SETTINGS']) ? $property['USER_TYPE_SETTINGS'] : [];
        if (is_string($s)) {
            $u = @unserialize($s, ['allowed_classes' => false]);
            $s = is_array($u) ? $u : [];
        }
        if (!is_array($s)) {
            $s = [];
        }
        $yn = function ($v, $def) {
            $v = strtoupper(trim((string)$v));
            return $v === 'Y' || $v === 'N' ? $v : $def;
        };
        return [
            'ONLY_PROJECTS' => $yn($s['ONLY_PROJECTS'] ?? '', 'Y'),
            'SHOW_CLOSED' => $yn($s['SHOW_CLOSED'] ?? '', 'N'),
            'CHECK_ACCESS' => $yn($s['CHECK_ACCESS'] ?? '', 'N'),
        ];
    }

    public static function GetSettingsHTML($property, $ctrl, &$fields)
    {
        $fields = ['HIDE' => ['ROW_COUNT', 'COL_COUNT']];
        $s = static::getSettings($property);
        $n = htmlspecialcharsbx($ctrl['NAME']);
        $cb = function ($key, $label) use ($s, $n) {
            return '<tr><td>' . $label . ':</td><td><input type="hidden" name="' . $n . '[' . $key . ']" value="N">'
                . '<input type="checkbox" name="' . $n . '[' . $key . ']" value="Y"' . ($s[$key] === 'Y' ? ' checked' : '') . '></td></tr>';
        };
        return $cb('ONLY_PROJECTS', 'Только проекты (без обычных рабочих групп)')
            . $cb('SHOW_CLOSED', 'Показывать архивные проекты')
            . $cb('CHECK_ACCESS', 'Только проекты, доступные текущему пользователю');
    }

    public static function getItems($property, $includeValues = [])
    {
        $s = static::getSettings($property);
        $key = md5(static::class . json_encode([$s, $includeValues]));
        if (isset(static::$cache[$key])) {
            return static::$cache[$key];
        }
        $items = [];
        if (static::$testItems !== null) {
            foreach (static::$testItems as $r) {
                $items[] = ['value' => (string)$r[0], 'name' => (string)$r[1]];
            }
        } elseif (Loader::includeModule('socialnetwork')) {
            try {
                $items = $s['CHECK_ACCESS'] === 'Y' ? static::loadWithAccess($s) : static::load($s, $includeValues);
            } catch (\Throwable $e) {
                $items = [];
            }
        }
        return static::$cache[$key] = $items;
    }

    protected static function load(array $s, array $includeValues)
    {
        $items = [];
        $filter = ['=ACTIVE' => 'Y'];
        if ($s['ONLY_PROJECTS'] === 'Y') {
            $filter['=PROJECT'] = 'Y';
        }
        if ($s['SHOW_CLOSED'] !== 'Y') {
            $filter['=CLOSED'] = 'N';
        }
        $ids = array_values(array_filter(array_map('intval', $includeValues)));
        if ($ids) { // уже выбранный проект показываем, даже если его отправили в архив
            $filter = ['LOGIC' => 'OR', $filter, ['@ID' => $ids]];
            $filter = [$filter];
        }
        $res = \Bitrix\Socialnetwork\WorkgroupTable::getList([
            'select' => ['ID', 'NAME'], 'filter' => $filter, 'order' => ['NAME' => 'ASC'],
        ]);
        while ($r = $res->fetch()) {
            $items[] = ['value' => (string)$r['ID'], 'name' => (string)$r['NAME']];
        }
        return $items;
    }

    protected static function loadWithAccess(array $s)
    {
        global $USER;
        $items = [];
        $filter = ['ACTIVE' => 'Y', 'CHECK_PERMISSIONS' => is_object($USER) ? (int)$USER->GetID() : 0];
        if ($s['ONLY_PROJECTS'] === 'Y') {
            $filter['PROJECT'] = 'Y';
        }
        if ($s['SHOW_CLOSED'] !== 'Y') {
            $filter['CLOSED'] = 'N';
        }
        $res = \CSocNetGroup::GetList(['NAME' => 'ASC'], $filter, false, false, ['ID', 'NAME']);
        while ($r = $res->Fetch()) {
            $items[] = ['value' => (string)$r['ID'], 'name' => (string)$r['NAME']];
        }
        return $items;
    }
}
