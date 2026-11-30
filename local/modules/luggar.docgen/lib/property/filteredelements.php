<?php
namespace Luggar\DocGen\Property;

use Bitrix\Main\Config\Option;
use Bitrix\Main\Loader;

/**
 * Пользовательский тип свойства инфоблока / универсальных списков:
 * «Элементы списка по фильтру». Хранит ID элементов другого списка, но для выбора
 * показывает ТОЛЬКО элементы, подходящие под фильтр (таблица с чекбоксами, поиском
 * и столбцами). Нужен, чтобы в «Запросе доп. информации» не рисовать селекты
 * со всеми элементами большого списка.
 *
 * Настройки (USER_TYPE_SETTINGS или пресет):
 *   IBLOCK_ID      ID списка, из которого выбираем (обязательно)
 *   FILTER         JSON-фильтр CIBlockElement::GetList, напр. {"=PROPERTY_TEKUSHCHIY_ETAP":"Формирование реестра"}
 *   COLUMNS        столбцы построчно: «Заголовок=ИСТОЧНИК[:МОДИФИКАТОР]»
 *                  ИСТОЧНИК: поле элемента (ID, DATE_CREATE...) или PROPERTY_КОД
 *                  МОДИФИКАТОР: COMPANY (ID компании CRM -> название), DATE (-> d.m.Y), MONEY (-> 1 234,56)
 *   NAME_FIELD     что показывать как название (по умолчанию NAME)
 *   SORT_BY        поле сортировки (по умолчанию ID)
 *   SORT_ORDER     ASC | DESC
 *   LIMIT          максимум строк (по умолчанию 500)
 *   LINK_TEMPLATE  необязательно: ссылка на элемент, напр. /services/lists/#IBLOCK_ID#/element/0/#ID#/
 *
 * Для переменных БП и полей «Запроса доп. информации» настройки пустые, поэтому
 * используются пресеты: тип S:luggar_fe_<code> со своими настройками (см. syncPresets()).
 */
class FilteredElements
{
    const USER_TYPE = 'luggar_filtered_elements';
    const DESCRIPTION = 'Элементы списка по фильтру';

    /** Префикс кода типа для пресета: USER_TYPE = luggar_fe_<code>. */
    public const PRESET_PREFIX = 'luggar_fe_';

    /** Опция модуля с пресетами (JSON). */
    private const PRESETS_OPTION = 'FILTERED_ELEMENTS_PRESETS';

    private const PRESET_SEPARATOR = '__';

    private const PRESET_METHODS = [
        'GetPropertyFieldHtml', 'GetPropertyFieldHtmlMulty', 'GetPublicViewHTML',
        'GetPublicEditHTML', 'GetPublicEditHTMLMulty', 'GetAdminFilterHTML',
        'GetPublicFilterHTML', 'GetExtendedValue', 'GetSearchContent',
    ];

    private const SETTING_KEYS = ['IBLOCK_ID', 'FILTER', 'COLUMNS', 'NAME_FIELD', 'SORT_BY', 'SORT_ORDER', 'LIMIT', 'LINK_TEMPLATE'];

    /** Для тестов без портала: [['ID'=>..,'NAME'=>.., 'cols'=>[..]], ...] */
    public static $testRows = null;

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
        $s = (is_array($property) && isset($property['USER_TYPE_SETTINGS'])) ? $property['USER_TYPE_SETTINGS'] : [];
        if (is_string($s)) {
            $u = @unserialize($s, ['allowed_classes' => false]);
            $s = is_array($u) ? $u : [];
        }
        if (!is_array($s)) {
            $s = [];
        }

        $code = is_array($property) ? self::presetCode($property) : '';
        if ($code !== '') {
            $preset = static::getPresets()[$code] ?? null;
            if (is_array($preset)) {
                foreach (self::SETTING_KEYS as $k) {
                    if (empty($s[$k]) && !empty($preset[$k])) {
                        $s[$k] = $preset[$k];
                    }
                }
            }
        }

        $ident = function ($v, $def) {
            $v = isset($v) ? trim((string)$v) : '';
            return preg_match('/^[A-Za-z0-9_]+$/', $v) ? $v : $def;
        };
        $limit = (int)($s['LIMIT'] ?? 0);

        return [
            'IBLOCK_ID' => (int)($s['IBLOCK_ID'] ?? 0),
            'FILTER' => trim((string)($s['FILTER'] ?? '')),
            'COLUMNS' => (string)($s['COLUMNS'] ?? ''),
            'NAME_FIELD' => $ident($s['NAME_FIELD'] ?? '', 'NAME'),
            'SORT_BY' => $ident($s['SORT_BY'] ?? '', 'ID'),
            'SORT_ORDER' => strtoupper((string)($s['SORT_ORDER'] ?? '')) === 'DESC' ? 'DESC' : 'ASC',
            'LIMIT' => $limit > 0 ? min($limit, 5000) : 500,
            'LINK_TEMPLATE' => trim((string)($s['LINK_TEMPLATE'] ?? '')),
        ];
    }

    public static function PrepareSettings($property)
    {
        return static::getSettings($property);
    }

    public static function GetSettingsHTML($property, $ctrl, &$fields)
    {
        $fields = ['HIDE' => ['ROW_COUNT', 'COL_COUNT']];
        return static::settingsFormHtml(static::getSettings($property), (string)$ctrl['NAME'], false);
    }

    protected static function settingsFormHtml(array $s, string $name, bool $iblockFixed): string
    {
        $n = htmlspecialcharsbx($name);
        $in = function ($key, $val, $ph, $size = 30) use ($n) {
            return '<input type="text" size="' . $size . '" name="' . $n . '[' . $key . ']" value="'
                . htmlspecialcharsbx((string)$val) . '" placeholder="' . htmlspecialcharsbx($ph) . '">';
        };
        $ta = function ($key, $val, $ph) use ($n) {
            return '<textarea rows="4" cols="50" name="' . $n . '[' . $key . ']" placeholder="' . htmlspecialcharsbx($ph) . '">'
                . htmlspecialcharsbx((string)$val) . '</textarea>';
        };

        $iblock = $iblockFixed
            ? (int)$s['IBLOCK_ID'] . '<input type="hidden" name="' . $n . '[IBLOCK_ID]" value="' . (int)$s['IBLOCK_ID'] . '">'
            : $in('IBLOCK_ID', $s['IBLOCK_ID'] ?: '', '33', 10);

        return '<tr><td>ID списка:</td><td>' . $iblock . '</td></tr>'
            . '<tr><td>Фильтр (JSON):</td><td>' . $ta('FILTER', $s['FILTER'], '{"=PROPERTY_TEKUSHCHIY_ETAP":"Формирование реестра"}') . '</td></tr>'
            . '<tr><td>Столбцы (Заголовок=ИСТОЧНИК[:МОДИФИКАТОР]):</td><td>' . $ta('COLUMNS', $s['COLUMNS'], "Контрагент=PROPERTY_KONTRAGENT:COMPANY\nСумма=PROPERTY_SUMMA:MONEY") . '</td></tr>'
            . '<tr><td>Поле названия:</td><td>' . $in('NAME_FIELD', $s['NAME_FIELD'], 'NAME') . '</td></tr>'
            . '<tr><td>Сортировка:</td><td>' . $in('SORT_BY', $s['SORT_BY'], 'ID', 15) . ' ' . $in('SORT_ORDER', $s['SORT_ORDER'], 'ASC', 5) . '</td></tr>'
            . '<tr><td>Лимит строк:</td><td>' . $in('LIMIT', $s['LIMIT'], '500', 6) . '</td></tr>'
            . '<tr><td>Ссылка на элемент:</td><td>' . $in('LINK_TEMPLATE', $s['LINK_TEMPLATE'], '/services/lists/#IBLOCK_ID#/element/0/#ID#/', 50) . '</td></tr>';
    }

    /* ------------------------------------------------------------- presets */

    /** @return array<string, array> code => [TITLE, IBLOCK_ID, FILTER, COLUMNS, ...] */
    public static function getPresets(): array
    {
        $raw = (string)Option::get('luggar.docgen', self::PRESETS_OPTION, '');
        $data = $raw === '' ? [] : json_decode($raw, true);
        return is_array($data) ? $data : [];
    }

    /**
     * Регистрирует типы-пресеты S:luggar_fe_<code>. Повторный вызов обновляет настройки.
     * @param array $presets code => [TITLE, IBLOCK_ID, FILTER, COLUMNS, NAME_FIELD, SORT_BY, SORT_ORDER, LIMIT, LINK_TEMPLATE]
     * @return string[] журнал
     */
    public static function syncPresets(array $presets): array
    {
        $log = [];
        $stored = static::getPresets();

        foreach ($presets as $code => $preset) {
            $code = strtolower(trim((string)preg_replace('/[^A-Za-z0-9_]+/', '_', (string)$code), '_'));
            if ($code === '') {
                $log[] = '? пустой код пресета — пропущен';
                continue;
            }
            $iblockId = (int)($preset['IBLOCK_ID'] ?? 0);
            if ($iblockId <= 0) {
                $log[] = '? ' . $code . ': не указан IBLOCK_ID';
                continue;
            }
            $filter = trim((string)($preset['FILTER'] ?? ''));
            if ($filter !== '' && !is_array(json_decode($filter, true))) {
                $log[] = '? ' . $code . ': FILTER — некорректный JSON (' . json_last_error_msg() . ')';
                continue;
            }

            $title = trim((string)($preset['TITLE'] ?? ''));
            $item = ['TITLE' => $title !== '' ? $title : $code];
            foreach (self::SETTING_KEYS as $k) {
                $item[$k] = $k === 'IBLOCK_ID' ? $iblockId : trim((string)($preset[$k] ?? ''));
            }
            $stored[$code] = $item;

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
                . ' → список #' . $iblockId . ' «' . $item['TITLE'] . '»';
        }

        Option::set('luggar.docgen', self::PRESETS_OPTION, json_encode($stored, JSON_UNESCAPED_UNICODE));

        return $log;
    }

    public static function GetPresetUserTypeDescription($code = ''): array
    {
        $code = strtolower(trim((string)$code));
        $presets = static::getPresets();
        if ($code === '' || !isset($presets[$code])) {
            return [];
        }

        $m = static function (string $method) use ($code): array {
            return [static::class, $method . self::PRESET_SEPARATOR . $code];
        };

        return [
            'PROPERTY_TYPE' => 'S',
            'USER_TYPE' => self::PRESET_PREFIX . $code,
            'DESCRIPTION' => 'Элементы по фильтру: ' . (string)$presets[$code]['TITLE'],
            'GetSettingsHTML' => [static::class, 'GetPresetSettingsHTML'],
            'PrepareSettings' => [static::class, 'PrepareSettings'],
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

    public static function __callStatic($name, $args)
    {
        $pos = strpos((string)$name, self::PRESET_SEPARATOR);
        $method = $pos === false ? '' : substr($name, 0, $pos);
        $code = $pos === false ? '' : strtolower(substr($name, $pos + strlen(self::PRESET_SEPARATOR)));

        $allowed = array_map('strtolower', self::PRESET_METHODS);
        if ($method === '' || $code === '' || !in_array(strtolower($method), $allowed, true)) {
            throw new \BadMethodCallException(static::class . '::' . $name . ' не существует');
        }

        $property = (isset($args[0]) && is_array($args[0])) ? $args[0] : [];
        if (empty($property['USER_TYPE'])) {
            $property['USER_TYPE'] = self::PRESET_PREFIX . $code;
        }
        $args[0] = $property;

        return static::$method(...$args);
    }

    /** Форма настроек пресета: список зафиксирован, остальное можно переопределить в свойстве. */
    public static function GetPresetSettingsHTML($property, $ctrl, &$fields)
    {
        $fields = ['HIDE' => ['ROW_COUNT', 'COL_COUNT']];
        return static::settingsFormHtml(static::getSettings($property), (string)($ctrl['NAME'] ?? ''), true);
    }

    private static function presetCode(array $property): string
    {
        $userType = (string)($property['USER_TYPE'] ?? '');
        if ($userType === '' && isset($property['PROPERTY_USER_TYPE']['USER_TYPE'])) {
            $userType = (string)$property['PROPERTY_USER_TYPE']['USER_TYPE'];
        }
        if (strpos($userType, self::PRESET_PREFIX) !== 0) {
            return '';
        }
        return strtolower(substr($userType, strlen(self::PRESET_PREFIX)));
    }

    /* ---------------------------------------------------------------- data */

    /** «Заголовок=ИСТОЧНИК[:МОД]» -> [['title','source','mod'], ...] */
    public static function parseColumns(string $raw): array
    {
        $cols = [];
        foreach (preg_split('/\R/u', $raw) as $line) {
            $line = trim($line);
            if ($line === '' || $line[0] === '#' || strpos($line, '=') === false) {
                continue;
            }
            [$title, $source] = array_map('trim', explode('=', $line, 2));
            $mod = '';
            if (strpos($source, ':') !== false) {
                [$source, $mod] = array_map('trim', explode(':', $source, 2));
                $mod = strtoupper($mod);
            }
            if ($title !== '' && preg_match('/^[A-Za-z0-9_]+$/', $source)) {
                $cols[] = ['title' => $title, 'source' => strtoupper($source), 'mod' => $mod];
            }
        }
        return $cols;
    }

    /**
     * Строки для выбора: элементы по фильтру + уже выбранные значения (даже если под фильтр больше не подходят).
     * @return array[] [['id'=>'12','name'=>'...','cols'=>['...'],'matched'=>true], ...]
     */
    public static function getRows($property, array $includeIds = [], bool $onlyIncluded = false): array
    {
        $s = static::getSettings($property);
        $includeIds = array_values(array_unique(array_filter(array_map('intval', $includeIds))));
        $cols = static::parseColumns($s['COLUMNS']);

        $key = md5(static::class . json_encode([$s, $includeIds, $onlyIncluded]));
        if (isset(self::$cache[$key])) {
            return self::$cache[$key];
        }

        if (self::$testRows !== null) {
            $rows = [];
            foreach (self::$testRows as $r) {
                $matched = !empty($r['matched']);
                if (($onlyIncluded || !$matched) && !in_array((int)$r['ID'], $includeIds, true)) {
                    continue;
                }
                $rows[] = ['id' => (string)$r['ID'], 'name' => (string)$r['NAME'], 'cols' => $r['cols'] ?? [], 'matched' => $matched];
            }
            return self::$cache[$key] = $rows;
        }

        if ($s['IBLOCK_ID'] <= 0 || !Loader::includeModule('iblock')) {
            return self::$cache[$key] = [];
        }

        $select = ['ID', 'IBLOCK_ID', $s['NAME_FIELD']];
        foreach ($cols as $c) {
            $select[] = $c['source'];
        }
        $select = array_values(array_unique($select));

        $raw = [];
        try {
            if (!$onlyIncluded) {
                $filter = $s['FILTER'] !== '' ? json_decode($s['FILTER'], true) : [];
                if (!is_array($filter)) {
                    throw new \RuntimeException('FILTER: некорректный JSON');
                }
                foreach (static::fetch($s, $filter, $select, $s['LIMIT']) as $id => $r) {
                    $r['_matched'] = true;
                    $raw[$id] = $r;
                }
            }
            $missing = array_values(array_diff($includeIds, array_keys($raw)));
            if ($missing) {
                foreach (static::fetch($s, ['ID' => $missing], $select, count($missing)) as $id => $r) {
                    $r['_matched'] = false;
                    $raw[$id] = $r;
                }
            }
        } catch (\Throwable $e) {
            return self::$cache[$key] = [['id' => '', 'name' => 'Ошибка выборки: ' . $e->getMessage(), 'cols' => [], 'matched' => false, 'error' => true]];
        }

        // Названия компаний CRM одним запросом
        $companyNames = [];
        $companyIds = [];
        foreach ($cols as $c) {
            if ($c['mod'] === 'COMPANY') {
                foreach ($raw as $r) {
                    foreach ((array)static::rawValue($r, $c['source']) as $v) {
                        $cid = (int)preg_replace('/^CO_/i', '', (string)$v);
                        if ($cid > 0) {
                            $companyIds[$cid] = $cid;
                        }
                    }
                }
            }
        }
        if ($companyIds && Loader::includeModule('crm')) {
            $res = \Bitrix\Crm\CompanyTable::getList(['select' => ['ID', 'TITLE'], 'filter' => ['@ID' => array_values($companyIds)]]);
            while ($c = $res->fetch()) {
                $companyNames[(int)$c['ID']] = (string)$c['TITLE'];
            }
        }

        $rows = [];
        foreach ($raw as $id => $r) {
            $values = [];
            foreach ($cols as $c) {
                $values[] = static::formatValue(static::rawValue($r, $c['source']), $c['mod'], $companyNames);
            }
            $rows[] = [
                'id' => (string)$id,
                'name' => (string)static::rawValue($r, $s['NAME_FIELD']),
                'cols' => $values,
                'matched' => $r['_matched'],
            ];
        }

        return self::$cache[$key] = $rows;
    }

    /** CIBlockElement::GetList с дедупликацией по ID (множественные свойства дают дубли строк). */
    protected static function fetch(array $s, array $filter, array $select, int $limit): array
    {
        $filter['IBLOCK_ID'] = $s['IBLOCK_ID'];
        $filter['CHECK_PERMISSIONS'] = 'N';

        $out = [];
        $res = \CIBlockElement::GetList([$s['SORT_BY'] => $s['SORT_ORDER']], $filter, false, false, $select);
        while ($r = $res->Fetch()) {
            $id = (int)$r['ID'];
            if (!isset($out[$id])) {
                if (count($out) >= $limit) {
                    break;
                }
                $out[$id] = $r;
            }
        }
        return $out;
    }

    protected static function rawValue(array $r, string $source)
    {
        if (strpos($source, 'PROPERTY_') === 0) {
            return $r[$source . '_VALUE'] ?? null;
        }
        return $r[$source] ?? null;
    }

    protected static function formatValue($value, string $mod, array $companyNames): string
    {
        $parts = [];
        foreach ((array)$value as $v) {
            if (is_array($v)) {
                $v = $v['TEXT'] ?? reset($v);
            }
            $v = trim((string)$v);
            if ($v === '') {
                continue;
            }
            switch ($mod) {
                case 'COMPANY':
                    $cid = (int)preg_replace('/^CO_/i', '', $v);
                    $v = $companyNames[$cid] ?? $v;
                    break;
                case 'DATE':
                    if (preg_match('/^(\d{4})-(\d{2})-(\d{2})/', $v, $m)) {
                        $v = "{$m[3]}.{$m[2]}.{$m[1]}";
                    }
                    break;
                case 'MONEY':
                    if (is_numeric(str_replace(',', '.', $v))) {
                        $v = number_format((float)str_replace(',', '.', $v), 2, ',', ' ');
                    }
                    break;
            }
            $parts[] = $v;
        }
        return implode(', ', $parts);
    }

    protected static function scalar($value)
    {
        if (is_array($value)) {
            $value = $value['VALUE'] ?? '';
        }
        return trim((string)$value);
    }

    protected static function collect($values): array
    {
        $out = [];
        foreach ((array)$values as $k => $v) {
            if ($k === 'VALUE' || $k === 'DESCRIPTION') { // одиночное значение вида ['VALUE'=>..]
                $x = static::scalar($values);
                return $x !== '' ? [$x] : [];
            }
            $x = static::scalar($v);
            if ($x !== '') {
                $out[] = $x;
            }
        }
        return array_values(array_unique($out));
    }

    /* ---------------------------------------------------------------- html */

    /** Таблица с чекбоксами (multiple) или радиокнопками (single), поиском и «отметить все». */
    protected static function tableHtml($property, string $name, array $selected, bool $multiple): string
    {
        $s = static::getSettings($property);
        $cols = static::parseColumns($s['COLUMNS']);
        $rows = static::getRows($property, $selected);
        $inputName = htmlspecialcharsbx($name) . ($multiple ? '[]' : '');
        $type = $multiple ? 'checkbox' : 'radio';
        $matchedCount = count(array_filter($rows, function ($r) { return $r['matched']; }));

        $js = "var w=this.closest('.luggar-fe');";
        $html = '<div class="luggar-fe" style="max-width:100%">';
        // пустое значение: поле приходит в форме даже если ничего не отмечено
        $html .= '<input type="hidden" name="' . $inputName . '" value="">';
        $html .= '<div style="margin:0 0 6px">'
            . '<input type="text" placeholder="Поиск по таблице" style="width:220px" oninput="' . htmlspecialcharsbx($js
                . "var q=this.value.toLowerCase();w.querySelectorAll('tbody tr').forEach(function(tr){tr.style.display=tr.textContent.toLowerCase().indexOf(q)>-1?'':'none';});") . '"> ';
        if ($multiple) {
            $html .= '<a href="#" onclick="' . htmlspecialcharsbx($js
                    . "w.querySelectorAll('tbody tr').forEach(function(tr){if(tr.style.display!=='none'){tr.querySelector('input').checked=true;}});return false;") . '">Отметить все</a> · '
                . '<a href="#" onclick="' . htmlspecialcharsbx($js
                    . "w.querySelectorAll('tbody input').forEach(function(c){c.checked=false;});return false;") . '">Снять все</a> · ';
        }
        $html .= 'Найдено: ' . $matchedCount . ($matchedCount >= $s['LIMIT'] ? ' (показаны первые ' . $s['LIMIT'] . ')' : '') . '</div>';

        $html .= '<div style="max-height:420px;overflow:auto;border:1px solid #dfe3e8">'
            . '<table style="border-collapse:collapse;width:100%;font-size:13px">'
            . '<thead><tr style="background:#f5f7f8;position:sticky;top:0">'
            . '<th style="padding:4px 6px;width:24px"></th><th style="padding:4px 6px;text-align:left">Название</th>';
        foreach ($cols as $c) {
            $html .= '<th style="padding:4px 6px;text-align:left">' . htmlspecialcharsbx($c['title']) . '</th>';
        }
        $html .= '</tr></thead><tbody>';

        if (!$rows) {
            $html .= '<tr><td colspan="' . (2 + count($cols)) . '" style="padding:8px;color:#828b95">Нет элементов, подходящих под фильтр</td></tr>';
        }
        $selected = array_map('strval', $selected);
        foreach ($rows as $r) {
            if (!empty($r['error'])) {
                $html .= '<tr><td colspan="' . (2 + count($cols)) . '" style="padding:8px;color:#c00">' . htmlspecialcharsbx($r['name']) . '</td></tr>';
                continue;
            }
            $checked = in_array($r['id'], $selected, true) ? ' checked' : '';
            $title = htmlspecialcharsbx($r['name'] !== '' ? $r['name'] : ('#' . $r['id']));
            if ($s['LINK_TEMPLATE'] !== '') {
                $url = str_replace(['#IBLOCK_ID#', '#ID#'], [$s['IBLOCK_ID'], $r['id']], $s['LINK_TEMPLATE']);
                $title = '<a href="' . htmlspecialcharsbx($url) . '" target="_blank">' . $title . '</a>';
            }
            if (!$r['matched']) {
                $title .= ' <span style="color:#c48300">(не подходит под фильтр)</span>';
            }
            $html .= '<tr style="border-top:1px solid #eef2f4">'
                . '<td style="padding:4px 6px"><input type="' . $type . '" name="' . $inputName . '" value="' . htmlspecialcharsbx($r['id']) . '"' . $checked . '></td>'
                . '<td style="padding:4px 6px">' . $title . '</td>';
            foreach ($r['cols'] as $v) {
                $html .= '<td style="padding:4px 6px">' . htmlspecialcharsbx($v) . '</td>';
            }
            $html .= '</tr>';
        }

        return $html . '</tbody></table></div></div>';
    }

    /* ---------------------------------------------------------------- edit */

    public static function GetPropertyFieldHtml($property, $value, $ctrl)
    {
        return static::tableHtml($property, (string)$ctrl['VALUE'], static::collect([$value]), false);
    }

    public static function GetPropertyFieldHtmlMulty($property, $values, $ctrl)
    {
        return static::tableHtml($property, (string)$ctrl['VALUE'], static::collect($values), true);
    }

    public static function GetPublicEditHTML($property, $value, $ctrl)
    {
        return static::GetPropertyFieldHtml($property, $value, $ctrl);
    }

    public static function GetPublicEditHTMLMulty($property, $values, $ctrl)
    {
        return static::GetPropertyFieldHtmlMulty($property, $values, $ctrl);
    }

    /* ---------------------------------------------------------------- view */

    public static function getNames($property, array $ids): array
    {
        $ids = array_values(array_filter(array_map('strval', $ids), 'strlen'));
        if (!$ids) {
            return [];
        }
        $map = [];
        foreach (static::getRows($property, $ids, true) as $r) {
            $map[$r['id']] = $r['name'];
        }
        $out = [];
        foreach ($ids as $id) {
            $out[] = $map[$id] ?? $id;
        }
        return $out;
    }

    public static function GetPublicViewHTML($property, $value, $ctrl = [])
    {
        $v = static::scalar($value);
        if ($v === '') {
            return '';
        }
        $s = static::getSettings($property);
        $name = htmlspecialcharsbx(static::getNames($property, [$v])[0]);
        if ($s['LINK_TEMPLATE'] !== '') {
            $url = str_replace(['#IBLOCK_ID#', '#ID#'], [$s['IBLOCK_ID'], (int)$v], $s['LINK_TEMPLATE']);
            return '<a href="' . htmlspecialcharsbx($url) . '" target="_blank">' . $name . '</a>';
        }
        return $name;
    }

    public static function GetExtendedValue($property, $value)
    {
        $v = static::scalar($value);
        if ($v === '') {
            return false;
        }
        return static::getNames($property, [$v])[0];
    }

    public static function GetSearchContent($property, $value, $ctrl)
    {
        $r = static::GetExtendedValue($property, $value);
        return $r === false ? '' : $r;
    }

    /* -------------------------------------------------------------- filter */

    public static function GetAdminFilterHTML($property, $ctrl)
    {
        $cur = isset($GLOBALS[$ctrl['VALUE']]) && !is_array($GLOBALS[$ctrl['VALUE']]) ? (string)$GLOBALS[$ctrl['VALUE']] : '';
        return '<input type="text" name="' . htmlspecialcharsbx($ctrl['VALUE']) . '" value="' . htmlspecialcharsbx($cur) . '" placeholder="ID элемента">';
    }

    public static function GetPublicFilterHTML($property, $ctrl)
    {
        return static::GetAdminFilterHTML($property, $ctrl);
    }

    public static function GetUIFilterProperty($property, $ctrl, &$fields)
    {
        $items = [];
        foreach (static::getRows($property) as $r) {
            if (empty($r['error'])) {
                $items[$r['id']] = $r['name'];
            }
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
        $v = ctype_digit($v) ? $v : '';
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
