<?php
namespace Luggar\DocGen\Property;

use Bitrix\Main\Config\Option;
use Bitrix\Main\Loader;

/**
 * Пользовательский тип свойства инфоблока / универсальных списков:
 * «Справочник (HL-блок)». Хранит значение одного из полей записи HL-блока
 * (по умолчанию ID), показывает выпадающий список (одиночный и множественный).
 * Один и тот же тип подходит для любого справочника: проекты, счета оплаты и т. д.
 *
 * Настройки свойства (USER_TYPE_SETTINGS):
 *   HL_ID        ID HL-блока (обязательно)
 *   VALUE_FIELD  поле, значение которого хранится (по умолчанию ID)
 *   NAME_FIELD   поле, которое показывается (по умолчанию UF_NAME)
 *   ACTIVE_FIELD необязательно: поле-признак активности (например UF_ACTIVE); неактивные в списке не показываются
 *   SORT_FIELD   необязательно: поле сортировки (по умолчанию NAME_FIELD)
 */
class HlReference
{
    const USER_TYPE = 'luggar_hl_reference';
    const DESCRIPTION = 'Справочник (HL-блок)';

    /** Префикс кода типа для пресета: USER_TYPE = luggar_hl_<code>. */
    public const PRESET_PREFIX = 'luggar_hl_';

    /** Опция модуля, где хранятся зарегистрированные пресеты (JSON). */
    private const PRESETS_OPTION = 'HL_REFERENCE_PRESETS';

    /** Для тестов без портала: [hlId => [[value, name, ...], ...]] */
    public static $testItems = null;

    protected static $cache = [];

    public static function GetUserTypeDescription()
    {
        return [
            'PROPERTY_TYPE' => 'S',
            'USER_TYPE' => static::USER_TYPE,
            'DESCRIPTION' => static::DESCRIPTION,
            'GetSettingsHTML' => [static::class, 'GetSettingsHTML'],
            'PrepareSettings' => [static::class, 'PrepareSettings'],
            'GetPropertyFieldHtml' => [static::class, 'GetPropertyFieldHtml'],
            'GetPropertyFieldHtmlMulty' => [static::class, 'GetPropertyFieldHtmlMulty'],
            'GetAdminListViewHTML' => [static::class, 'GetPublicViewHTML'],
            'GetPublicViewHTML' => [static::class, 'GetPublicViewHTML'],
            'GetPublicEditHTML' => [static::class, 'GetPublicEditHTML'],
            'GetPublicEditHTMLMulty' => [static::class, 'GetPublicEditHTMLMulty'],
            'GetAdminFilterHTML' => [static::class, 'GetAdminFilterHTML'],
            'GetPublicFilterHTML' => [static::class, 'GetPublicFilterHTML'],
            'GetUIFilterProperty' => [static::class, 'GetUIFilterProperty'],
            'GetExtendedValue' => [static::class, 'GetExtendedValue'],
            'GetSearchContent' => [static::class, 'GetSearchContent'],
            'ConvertToDB' => [static::class, 'ConvertToDB'],
            'ConvertFromDB' => [static::class, 'ConvertFromDB'],
        ];
    }

    /* ------------------------------------------------------------ settings */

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
        // Тип-пресет (luggar_hl_<code>): недостающие настройки берём из пресета.
        // Нужно для переменных БП и полей «Запроса доп. информации» — у них
        // USER_TYPE_SETTINGS пустые, поэтому без этого HL_ID = 0 и список пуст.
        $code = is_array($property) ? self::presetCode($property) : '';
        if ($code !== '') {
            $preset = static::getPresets()[$code] ?? null;
            if (is_array($preset)) {
                foreach (['HL_ID', 'VALUE_FIELD', 'NAME_FIELD', 'ACTIVE_FIELD', 'SORT_FIELD'] as $k) {
                    if (empty($s[$k]) && !empty($preset[$k])) {
                        $s[$k] = $preset[$k];
                    }
                }
            }
        }
        $clean = function ($v, $def) {
            $v = isset($v) ? trim((string)$v) : '';
            return preg_match('/^[A-Za-z0-9_]+$/', $v) ? $v : $def;
        };
        return [
            'HL_ID' => (int)($s['HL_ID'] ?? 0),
            'VALUE_FIELD' => $clean($s['VALUE_FIELD'] ?? '', 'ID'),
            'NAME_FIELD' => $clean($s['NAME_FIELD'] ?? '', 'UF_NAME'),
            'ACTIVE_FIELD' => $clean($s['ACTIVE_FIELD'] ?? '', ''),
            'SORT_FIELD' => $clean($s['SORT_FIELD'] ?? '', ''),
        ];
    }

    public static function PrepareSettings($property)
    {
        return static::getSettings($property);
    }

    public static function GetSettingsHTML($property, $ctrl, &$fields)
    {
        $fields = ['HIDE' => ['ROW_COUNT', 'COL_COUNT']];
        $s = static::getSettings($property);
        $name = $ctrl['NAME'];

        $opts = '<option value="">(выберите HL-блок)</option>';
        if (Loader::includeModule('highloadblock')) {
            $res = \Bitrix\Highloadblock\HighloadBlockTable::getList(['order' => ['NAME' => 'ASC']]);
            while ($hl = $res->fetch()) {
                $opts .= '<option value="' . (int)$hl['ID'] . '"' . ((int)$hl['ID'] === $s['HL_ID'] ? ' selected' : '') . '>'
                    . htmlspecialcharsbx($hl['NAME'] . ' [' . $hl['ID'] . ']') . '</option>';
            }
        }
        $in = function ($key, $val, $ph) use ($name) {
            return '<input type="text" size="30" name="' . htmlspecialcharsbx($name) . '[' . $key . ']" value="'
                . htmlspecialcharsbx($val) . '" placeholder="' . htmlspecialcharsbx($ph) . '">';
        };
        return '<tr><td>HL-блок:</td><td><select name="' . htmlspecialcharsbx($name) . '[HL_ID]">' . $opts . '</select></td></tr>'
            . '<tr><td>Поле значения (хранится):</td><td>' . $in('VALUE_FIELD', $s['VALUE_FIELD'], 'ID') . '</td></tr>'
            . '<tr><td>Поле названия (показывается):</td><td>' . $in('NAME_FIELD', $s['NAME_FIELD'], 'UF_NAME') . '</td></tr>'
            . '<tr><td>Поле активности (необязательно):</td><td>' . $in('ACTIVE_FIELD', $s['ACTIVE_FIELD'], 'UF_ACTIVE') . '</td></tr>'
            . '<tr><td>Поле сортировки (необязательно):</td><td>' . $in('SORT_FIELD', $s['SORT_FIELD'], 'UF_SORT') . '</td></tr>';
    }

    /* ------------------------------------------------------------- presets */

    /**
     * Зарегистрированные пресеты справочников (для удобных типов «Проекты», «Счета» и т.п.):
     * code => [TITLE, HL_ID, VALUE_FIELD, NAME_FIELD, ACTIVE_FIELD, SORT_FIELD].
     * @return array<string, array>
     */
    public static function getPresets(): array
    {
        $raw = (string)Option::get('luggar.docgen', self::PRESETS_OPTION, '');
        $data = $raw === '' ? [] : json_decode($raw, true);
        return is_array($data) ? $data : [];
    }

    /**
     * Регистрирует отдельные пользовательские типы для пресетов: S:luggar_hl_<code>.
     * На каждый пресет — свой обработчик OnIBlockPropertyBuildList с кодом в TO_METHOD_ARG.
     * Важно: в описаниях типов используются только строки и массивы [Класс, 'метод'] —
     * замыкания недопустимы, иначе падает страница «Списки → Поля» (lists.fields).
     *
     * @param array $presets code => [TITLE, HL_NAME|HL_ID, VALUE_FIELD, NAME_FIELD, ACTIVE_FIELD, SORT_FIELD]
     * @return string[] строки журнала для вывода
     */
    public static function syncPresets(array $presets): array
    {
        $log = [];
        $stored = static::getPresets();

        if (!Loader::includeModule('highloadblock'))
        {
            return ['Модуль highloadblock не установлен — типы не зарегистрированы'];
        }

        foreach ($presets as $code => $preset)
        {
            $code = strtolower(trim((string)preg_replace('/[^A-Za-z0-9_]+/', '_', (string)$code), '_'));
            if ($code === '')
            {
                $log[] = '? пустой код пресета — пропущен';
                continue;
            }

            $title = trim((string)($preset['TITLE'] ?? ''));
            $hlId = (int)($preset['HL_ID'] ?? 0);
            $hlName = trim((string)($preset['HL_NAME'] ?? ''));
            if ($hlId <= 0 && $hlName !== '')
            {
                $hl = \Bitrix\Highloadblock\HighloadBlockTable::getList([
                    'filter' => ['=NAME' => $hlName],
                    'select' => ['ID', 'NAME'],
                    'limit' => 1,
                ])->fetch();
                if ($hl)
                {
                    $hlId = (int)$hl['ID'];
                }
            }
            if ($hlId <= 0)
            {
                $log[] = '? ' . $code . ': HL-блок «' . $hlName . '» не найден'
                    . ' (в HL_NAME указывается NAME из «Highload-блоки», не TABLE_NAME)';
                continue;
            }

            $stored[$code] = [
                'TITLE' => $title !== '' ? $title : $code,
                'HL_ID' => $hlId,
                'VALUE_FIELD' => trim((string)($preset['VALUE_FIELD'] ?? '')) ?: 'ID',
                'NAME_FIELD' => trim((string)($preset['NAME_FIELD'] ?? '')) ?: 'UF_NAME',
                'ACTIVE_FIELD' => trim((string)($preset['ACTIVE_FIELD'] ?? '')),
                'SORT_FIELD' => trim((string)($preset['SORT_FIELD'] ?? '')),
            ];

            // Повторная регистрация безопасна: INSERT IGNORE по UNIQUE_ID.
            RegisterModuleDependences(
                'iblock',
                'OnIBlockPropertyBuildList',
                'luggar.docgen',
                static::class,
                'GetPresetUserTypeDescription',
                100,
                '',
                [$code]
            );

            $log[] = '+ ' . $code . ': тип S:' . self::PRESET_PREFIX . $code
                . ' → HL #' . $hlId . ' «' . $stored[$code]['TITLE'] . '»';
        }

        Option::set('luggar.docgen', self::PRESETS_OPTION, json_encode($stored, JSON_UNESCAPED_UNICODE));

        return $log;
    }

    /**
     * Описание пользовательского типа пресета. Вызывается событием OnIBlockPropertyBuildList
     * с кодом пресета в аргументе (TO_METHOD_ARG).
     */
    public static function GetPresetUserTypeDescription($code = ''): array
    {
        $code = strtolower(trim((string)$code));
        $presets = static::getPresets();
        if ($code === '' || !isset($presets[$code]))
        {
            return [];
        }

        // Бизнес-процесс передаёт в обработчики «голый» $property (только LINK_IBLOCK_ID и т.п.),
        // без USER_TYPE и настроек. Поэтому код пресета зашиваем в имя метода:
        // GetPublicEditHTML__<code> → __callStatic() разберёт его и подставит USER_TYPE.
        // Методы с параметром по ссылке (&$fields) через __callStatic не пройдут — их оставляем как есть,
        // они вызываются только из настроек/фильтров инфоблока, где USER_TYPE в $property есть.
        $m = static function (string $method) use ($code): array {
            return [static::class, $method . self::PRESET_SEPARATOR . $code];
        };

        return [
            'PROPERTY_TYPE' => 'S',
            'USER_TYPE' => self::PRESET_PREFIX . $code,
            'DESCRIPTION' => 'Справочник (HL-блок): ' . (string)$presets[$code]['TITLE'],
            'GetSettingsHTML' => [static::class, 'GetPresetSettingsHTML'],
            'PrepareSettings' => [static::class, 'GetPresetPrepareSettings'],
            'GetPropertyFieldHtml' => $m('GetPropertyFieldHtml'),
            'GetPropertyFieldHtmlMulty' => $m('GetPropertyFieldHtmlMulty'),
            'GetAdminListViewHTML' => $m('GetPublicViewHTML'),
            'GetPublicViewHTML' => $m('GetPublicViewHTML'),
            'GetPublicEditHTML' => $m('GetPublicEditHTML'),
            'GetPublicEditHTMLMulty' => $m('GetPublicEditHTMLMulty'),
            'GetAdminFilterHTML' => $m('GetAdminFilterHTML'),
            'GetPublicFilterHTML' => $m('GetPublicFilterHTML'),
            'GetUIFilterProperty' => [static::class, 'GetUIFilterProperty'],
            'GetExtendedValue' => $m('GetExtendedValue'),
            'GetSearchContent' => $m('GetSearchContent'),
            'ConvertToDB' => [static::class, 'ConvertToDB'],
            'ConvertFromDB' => [static::class, 'ConvertFromDB'],
        ];
    }

    /** Разделитель «метод__кодпресета» в именах обработчиков пресета. */
    private const PRESET_SEPARATOR = '__';

    /** Методы, которые можно вызывать с суффиксом кода пресета. */
    private const PRESET_METHODS = [
        'GetPropertyFieldHtml', 'GetPropertyFieldHtmlMulty', 'GetPublicViewHTML',
        'GetPublicEditHTML', 'GetPublicEditHTMLMulty', 'GetAdminFilterHTML',
        'GetPublicFilterHTML', 'GetExtendedValue', 'GetSearchContent',
    ];

    /**
     * Обработчики пресетов: GetPublicEditHTML__payaccounts(...) и т.п.
     * Подставляет USER_TYPE пресета в $property и вызывает обычный метод.
     */
    public static function __callStatic($name, $args)
    {
        $pos = strpos((string)$name, self::PRESET_SEPARATOR);
        $method = $pos === false ? '' : substr($name, 0, $pos);
        $code = $pos === false ? '' : strtolower(substr($name, $pos + strlen(self::PRESET_SEPARATOR)));

        $allowed = array_map('strtolower', self::PRESET_METHODS);
        if ($method === '' || $code === '' || !in_array(strtolower($method), $allowed, true))
        {
            throw new \BadMethodCallException(static::class . '::' . $name . ' не существует');
        }

        $property = (isset($args[0]) && is_array($args[0])) ? $args[0] : [];
        if (empty($property['USER_TYPE']))
        {
            $property['USER_TYPE'] = self::PRESET_PREFIX . $code;
        }
        $args[0] = $property;

        return static::$method(...$args);
    }

/** Совместимость: старые регистрации в БД вызывают метод под прежним именем. */
public static function GetUserTypeDescriptionPreset($code = ''): array
{
    return method_exists(static::class, 'GetPresetUserTypeDescription')
        ? static::GetPresetUserTypeDescription($code)
        : [];
}

    /** Настройки свойства-пресета: HL_ID и поля по умолчанию берутся из пресета. */
    public static function GetPresetPrepareSettings($property): array
    {
        // Подстановка из пресета теперь выполняется в getSettings().
        return static::getSettings($property);
    }

    /** Форма настроек пресета: HL-блок зафиксирован, правятся только имена полей. */
    public static function GetPresetSettingsHTML($property, $ctrl, &$fields)
    {
        $fields = ['HIDE' => ['ROW_COUNT', 'COL_COUNT']];
        $code = self::presetCode($property);
        $preset = static::getPresets()[$code] ?? [];
        $settings = static::GetPresetPrepareSettings($property);
        $name = (string)($ctrl['NAME'] ?? '');

        $hlTitle = '';
        if (!empty($preset['HL_ID']))
        {
            $hl = \Bitrix\Highloadblock\HighloadBlockTable::getById((int)$preset['HL_ID'])->fetch();
            $hlTitle = $hl
                ? (string)$hl['NAME'] . ' [' . (int)$hl['ID'] . ']'
                : '#' . (int)$preset['HL_ID'];
        }

        $input = static function (string $key, string $value, string $placeholder) use ($name): string {
            return '<input type="text" size="30" name="' . htmlspecialcharsbx($name) . '[' . $key . ']" value="'
                . htmlspecialcharsbx($value) . '" placeholder="' . htmlspecialcharsbx($placeholder) . '">';
        };

        return '<tr><td>HL-блок:</td><td>' . htmlspecialcharsbx($hlTitle)
            . '<input type="hidden" name="' . htmlspecialcharsbx($name) . '[HL_ID]" value="' . (int)$settings['HL_ID'] . '"></td></tr>'
            . '<tr><td>Поле значения (хранится):</td><td>' . $input('VALUE_FIELD', (string)$settings['VALUE_FIELD'], 'ID') . '</td></tr>'
            . '<tr><td>Поле названия (показывается):</td><td>' . $input('NAME_FIELD', (string)$settings['NAME_FIELD'], 'UF_NAME') . '</td></tr>'
            . '<tr><td>Поле активности (необязательно):</td><td>' . $input('ACTIVE_FIELD', (string)$settings['ACTIVE_FIELD'], 'UF_ACTIVE') . '</td></tr>'
            . '<tr><td>Поле сортировки (необязательно):</td><td>' . $input('SORT_FIELD', (string)$settings['SORT_FIELD'], 'UF_SORT') . '</td></tr>';
    }

    /** Код пресета из свойства (по USER_TYPE вида luggar_hl_<code>). */
    private static function presetCode(array $property): string
    {
        $userType = (string)($property['USER_TYPE'] ?? '');
        // В бизнес-процессах (Bitrix\Iblock\BizprocType\UserTypeProperty) ключа USER_TYPE нет,
        // описание типа приходит в PROPERTY_USER_TYPE.
        if ($userType === '' && isset($property['PROPERTY_USER_TYPE']['USER_TYPE'])) {
            $userType = (string)$property['PROPERTY_USER_TYPE']['USER_TYPE'];
        }
        if (strpos($userType, self::PRESET_PREFIX) !== 0)
        {
            return '';
        }

        return strtolower(substr($userType, strlen(self::PRESET_PREFIX)));
    }

    /* ---------------------------------------------------------------- data */

    /** @return array[] [['value'=>..., 'name'=>...], ...] */
    public static function getItems($property, $includeValues = [])
    {
        $s = static::getSettings($property);
        if ($s['HL_ID'] <= 0) {
            return [];
        }
        $key = md5(static::class . json_encode([$s, $includeValues]));
        if (isset(self::$cache[$key])) {
            return self::$cache[$key];
        }
        $items = [];
        if (self::$testItems !== null) {
            foreach ((self::$testItems[$s['HL_ID']] ?? []) as $r) {
                $items[] = ['value' => (string)$r[0], 'name' => (string)$r[1]];
            }
        } elseif (Loader::includeModule('highloadblock')) {
            $hl = \Bitrix\Highloadblock\HighloadBlockTable::getById($s['HL_ID'])->fetch();
            if ($hl) {
                $class = \Bitrix\Highloadblock\HighloadBlockTable::compileEntity($hl)->getDataClass();
                $select = array_unique([$s['VALUE_FIELD'], $s['NAME_FIELD']]);
                $filter = [];
                if ($s['ACTIVE_FIELD'] !== '') {
                    $filter = ['LOGIC' => 'OR', ['=' . $s['ACTIVE_FIELD'] => 1]];
                    if ($includeValues) {
                        $filter[] = ['@' . $s['VALUE_FIELD'] => $includeValues];
                    }
                    $filter = [$filter];
                }
                $order = [($s['SORT_FIELD'] !== '' ? $s['SORT_FIELD'] : $s['NAME_FIELD']) => 'ASC'];
                try {
                    $res = $class::getList(['select' => $select, 'filter' => $filter, 'order' => $order]);
                    while ($r = $res->fetch()) {
                        $items[] = ['value' => (string)$r[$s['VALUE_FIELD']], 'name' => (string)$r[$s['NAME_FIELD']]];
                    }
                } catch (\Throwable $e) {
                    // неверное имя поля в настройках: не ломаем форму, список просто пуст
                    $items = [];
                }
            }
        }
        return self::$cache[$key] = $items;
    }

    public static function getNames($property, array $values)
    {
        $values = array_values(array_filter(array_map('strval', $values), 'strlen'));
        if (!$values) {
            return [];
        }
        $map = [];
        foreach (static::getItems($property, $values) as $it) {
            $map[$it['value']] = $it['name'];
        }
        $out = [];
        foreach ($values as $v) {
            $out[] = isset($map[$v]) ? $map[$v] : $v;
        }
        return $out;
    }

    protected static function scalar($value)
    {
        if (is_array($value)) {
            $value = isset($value['VALUE']) ? $value['VALUE'] : '';
        }
        return trim((string)$value);
    }

    protected static function selectHtml($property, $name, array $selected, $multiple, $attrs = '')
    {
        $selected = array_map('strval', $selected);
        $items = static::getItems($property, $selected);
        $html = '<select name="' . htmlspecialcharsbx($name) . ($multiple ? '[]' : '') . '"' . ($multiple ? ' multiple size="6"' : '') . ' ' . $attrs . '>';
        if (!$multiple) {
            $html .= '<option value="">(не выбрано)</option>';
        }
        $known = [];
        foreach ($items as $it) {
            $known[$it['value']] = true;
            $html .= '<option value="' . htmlspecialcharsbx($it['value']) . '"' . (in_array($it['value'], $selected, true) ? ' selected' : '') . '>'
                . htmlspecialcharsbx($it['name']) . '</option>';
        }
        foreach ($selected as $v) { // значение уже сохранено, но в справочнике его нет: не теряем при сохранении
            if ($v !== '' && !isset($known[$v])) {
                $html .= '<option value="' . htmlspecialcharsbx($v) . '" selected>' . htmlspecialcharsbx($v) . ' (нет в справочнике)</option>';
            }
        }
        return $html . '</select>';
    }

    /* ---------------------------------------------------------------- edit */

    public static function GetPropertyFieldHtml($property, $value, $ctrl)
    {
        return static::selectHtml($property, $ctrl['VALUE'], [static::scalar($value)], false);
    }

    public static function GetPropertyFieldHtmlMulty($property, $values, $ctrl)
    {
        $sel = [];
        foreach ((array)$values as $v) {
            $x = static::scalar($v);
            if ($x !== '') {
                $sel[] = $x;
            }
        }
        return static::selectHtml($property, $ctrl['VALUE'], $sel, true);
    }

    public static function GetPublicEditHTML($property, $value, $ctrl)
    {
        return static::selectHtml($property, $ctrl['VALUE'], [static::scalar($value)], false, 'class="main-grid-editor main-grid-editor-select"');
    }

    public static function GetPublicEditHTMLMulty($property, $values, $ctrl)
    {
        return static::GetPropertyFieldHtmlMulty($property, $values, $ctrl);
    }

    /* ---------------------------------------------------------------- view */

    public static function GetPublicViewHTML($property, $value, $ctrl = [])
    {
        $v = static::scalar($value);
        if ($v === '') {
            return '';
        }
        $names = static::getNames($property, [$v]);
        return htmlspecialcharsbx($names[0]);
    }

    public static function GetExtendedValue($property, $value)
    {
        $v = static::scalar($value);
        if ($v === '') {
            return false;
        }
        $names = static::getNames($property, [$v]);
        return $names[0];
    }

    public static function GetSearchContent($property, $value, $ctrl)
    {
        $r = static::GetExtendedValue($property, $value);
        return $r === false ? '' : $r;
    }

    /* -------------------------------------------------------------- filter */

    public static function GetAdminFilterHTML($property, $ctrl)
    {
        $cur = isset($GLOBALS[$ctrl['VALUE']]) ? $GLOBALS[$ctrl['VALUE']] : '';
        return static::selectHtml($property, $ctrl['VALUE'], [is_array($cur) ? '' : (string)$cur], false);
    }

    public static function GetPublicFilterHTML($property, $ctrl)
    {
        return static::GetAdminFilterHTML($property, $ctrl);
    }

    public static function GetUIFilterProperty($property, $ctrl, &$fields)
    {
        $items = [];
        foreach (static::getItems($property) as $it) {
            $items[$it['value']] = $it['name'];
        }
        $fields['type'] = 'list';
        $fields['items'] = $items;
        $fields['params'] = ['multiple' => 'Y'];
        $fields['operators'] = ['default' => '='];
    }

    /* ------------------------------------------------------------- storage */

    public static function ConvertToDB($property, $value)
    {
        $v = static::scalar($value);
        return ['VALUE' => $v, 'DESCRIPTION' => is_array($value) && isset($value['DESCRIPTION']) ? $value['DESCRIPTION'] : ''];
    }

    public static function ConvertFromDB($property, $value)
    {
        if (!is_array($value)) {
            $value = ['VALUE' => (string)$value];
        }
        return $value;
    }
}
