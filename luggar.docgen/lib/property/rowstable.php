<?php
namespace Luggar\DocGen\Property;

use Bitrix\Main\Config\Option;

/**
 * Пользовательский тип свойства инфоблока / универсальных списков: «Табличное поле».
 * Одно значение = таблица строк с фиксированными колонками; хранится JSON-ом
 * [{"UPD_NOMER":"…","UPD_KOLICHESTVO":"…"}, …] — строки не могут «рассыпаться».
 *
 * Колонки задаются кодами. Если в инфоблоке есть множественное свойство с таким же кодом
 * (скрытое с формы), то после сохранения элемента значения колонки раскладываются в него
 * по порядку строк (syncElement) — для фильтра и поиска по списку.
 *
 * Настройки (USER_TYPE_SETTINGS): COLUMNS = [[CODE, TITLE, REQUIRED(Y|N)], …].
 * Для бизнес-процессов (переменные, поля заданий) настройки не передаются, поэтому, как и в HlReference,
 * колонки берутся из пресета: тип S:luggar_rows_<code>, пресеты регистрирует syncPresets().
 */
class RowsTable
{
    const USER_TYPE = 'luggar_rows';
    const DESCRIPTION = 'Табличное поле (строки)';

    public const PRESET_PREFIX = 'luggar_rows_';
    private const PRESETS_OPTION = 'ROWS_PRESETS';
    private const PRESET_SEPARATOR = '__';
    private const PRESET_METHODS = [
        'GetPropertyFieldHtml', 'GetPublicEditHTML', 'GetPublicViewHTML', 'GetAdminListViewHTML',
        'CheckFields', 'GetLength', 'ConvertToDB', 'GetSearchContent',
    ];

    /** Защита от повторного входа при раскладке по скрытым свойствам. */
    private static $syncing = false;

    public static function GetUserTypeDescription()
    {
        return static::description(static::USER_TYPE, static::DESCRIPTION, null);
    }

    private static function description(string $userType, string $title, ?string $code): array
    {
        $m = static function (string $method) use ($code): array {
            return [static::class, $code === null ? $method : $method . self::PRESET_SEPARATOR . $code];
        };

        return [
            'PROPERTY_TYPE' => 'S',
            'USER_TYPE' => $userType,
            'DESCRIPTION' => $title,
            'GetSettingsHTML' => [static::class, 'GetSettingsHTML'],
            'PrepareSettings' => [static::class, 'PrepareSettings'],
            'GetPropertyFieldHtml' => $m('GetPropertyFieldHtml'),
            'GetPublicEditHTML' => $m('GetPublicEditHTML'),
            'GetPublicViewHTML' => $m('GetPublicViewHTML'),
            'GetAdminListViewHTML' => $m('GetAdminListViewHTML'),
            'CheckFields' => $m('CheckFields'),
            'GetLength' => $m('GetLength'),
            'ConvertToDB' => $m('ConvertToDB'),
            'ConvertFromDB' => [static::class, 'ConvertFromDB'],
            'GetSearchContent' => $m('GetSearchContent'),
        ];
    }

    /* ------------------------------------------------------------ settings */

    /** @return array{COLUMNS: array<int,array{0:string,1:string,2:string}>} */
    public static function getSettings($property): array
    {
        $s = is_array($property) && isset($property['USER_TYPE_SETTINGS']) ? $property['USER_TYPE_SETTINGS'] : [];
        if (is_string($s)) {
            $u = @unserialize($s, ['allowed_classes' => false]);
            $s = is_array($u) ? $u : [];
        }
        $columns = static::normalizeColumns($s['COLUMNS'] ?? []);

        $code = is_array($property) ? static::presetCode($property) : '';
        if (!$columns && $code !== '') {
            $columns = static::normalizeColumns(static::getPresets()[$code]['COLUMNS'] ?? []);
        }

        return ['COLUMNS' => $columns];
    }

    /** Колонки из массива или из текста «CODE|Название|*» (по строке на колонку, * — обязательная). */
    private static function normalizeColumns($raw): array
    {
        if (is_string($raw)) {
            $lines = preg_split('/\R/u', $raw) ?: [];
            $raw = [];
            foreach ($lines as $line) {
                $parts = array_map('trim', explode('|', $line));
                if (($parts[0] ?? '') !== '') {
                    $raw[] = [$parts[0], $parts[1] ?? $parts[0], (($parts[2] ?? '') === '*') ? 'Y' : 'N'];
                }
            }
        }
        $out = [];
        $seen = [];
        foreach ((array)$raw as $col) {
            $col = array_values((array)$col);
            $code = strtoupper(trim((string)($col[0] ?? '')));
            if (!preg_match('/^[A-Z0-9_]+$/', $code) || isset($seen[$code])) {
                continue;
            }
            $seen[$code] = true;
            $title = trim((string)($col[1] ?? '')) ?: $code;
            $req = in_array(strtoupper((string)($col[2] ?? 'N')), ['Y', '*', '1'], true) ? 'Y' : 'N';
            $out[] = [$code, $title, $req];
        }

        return $out;
    }

    public static function PrepareSettings($property)
    {
        $s = is_array($property) && isset($property['USER_TYPE_SETTINGS']) ? $property['USER_TYPE_SETTINGS'] : [];

        return ['COLUMNS' => static::normalizeColumns(is_array($s) ? ($s['COLUMNS'] ?? []) : [])];
    }

    public static function GetSettingsHTML($property, $ctrl, &$fields)
    {
        $fields = [
            'HIDE' => ['ROW_COUNT', 'COL_COUNT', 'MULTIPLE', 'WITH_DESCRIPTION', 'DEFAULT_VALUE', 'SMART_FILTER'],
            'SET' => ['MULTIPLE' => 'N', 'WITH_DESCRIPTION' => 'N'],
        ];
        $name = htmlspecialcharsbx((string)($ctrl['NAME'] ?? ''));
        $text = [];
        foreach (static::getSettings($property)['COLUMNS'] as [$code, $title, $req]) {
            $text[] = $code . '|' . $title . ($req === 'Y' ? '|*' : '');
        }
        $preset = static::presetCode((array)$property);

        return '<tr><td class="adm-detail-valign-top">Колонки:</td><td>'
            . '<textarea name="' . $name . '[COLUMNS]" rows="6" cols="50">' . htmlspecialcharsbx(implode("\n", $text)) . '</textarea>'
            . '<br><small>По строке на колонку: <b>КОД|Название</b>, для обязательной добавьте <b>|*</b>.<br>'
            . 'Если в списке есть множественное поле с тем же кодом, значения колонки будут записываться и в него (для фильтра и поиска).'
            . ($preset !== '' ? '<br>Пусто — колонки из пресета «' . htmlspecialcharsbx($preset) . '».' : '')
            . '</small></td></tr>';
    }

    /* ------------------------------------------------------------- presets */

    /** code => [TITLE, COLUMNS] */
    public static function getPresets(): array
    {
        $raw = (string)Option::get('luggar.docgen', self::PRESETS_OPTION, '');
        $data = $raw === '' ? [] : json_decode($raw, true);

        return is_array($data) ? $data : [];
    }

    /**
     * Регистрирует типы-пресеты S:luggar_rows_<code>.
     * @param array $presets code => ['TITLE' => '…', 'COLUMNS' => [[CODE, TITLE, 'Y'|'N'], …] или текст]
     * @return string[] журнал
     */
    public static function syncPresets(array $presets): array
    {
        $log = [];
        $stored = static::getPresets();
        foreach ($presets as $code => $preset) {
            $code = strtolower(trim((string)preg_replace('/[^A-Za-z0-9_]+/', '_', (string)$code), '_'));
            $columns = static::normalizeColumns($preset['COLUMNS'] ?? []);
            if ($code === '' || !$columns) {
                $log[] = '? ' . ($code ?: '(пусто)') . ': нет кода или колонок — пропущен';
                continue;
            }
            $stored[$code] = ['TITLE' => trim((string)($preset['TITLE'] ?? '')) ?: $code, 'COLUMNS' => $columns];
            RegisterModuleDependences('iblock', 'OnIBlockPropertyBuildList', 'luggar.docgen',
                static::class, 'GetPresetUserTypeDescription', 100, '', [$code]);
            $log[] = '+ ' . $code . ': тип S:' . self::PRESET_PREFIX . $code . ', колонок ' . count($columns);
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

        return static::description(self::PRESET_PREFIX . $code, 'Табличное поле: ' . (string)$presets[$code]['TITLE'], $code);
    }

    /** GetPublicEditHTML__upd(...) и т.п.: подставляет USER_TYPE пресета в «голое» свойство из БП. */
    public static function __callStatic($name, $args)
    {
        $pos = strpos((string)$name, self::PRESET_SEPARATOR);
        $method = $pos === false ? '' : substr($name, 0, $pos);
        $code = $pos === false ? '' : strtolower(substr($name, $pos + strlen(self::PRESET_SEPARATOR)));
        if ($method === '' || $code === '' || !in_array(strtolower($method), array_map('strtolower', self::PRESET_METHODS), true)) {
            throw new \BadMethodCallException(static::class . '::' . $name . ' не существует');
        }
        $property = (isset($args[0]) && is_array($args[0])) ? $args[0] : [];
        if (empty($property['USER_TYPE'])) {
            $property['USER_TYPE'] = self::PRESET_PREFIX . $code;
        }
        $args[0] = $property;

        return static::$method(...$args);
    }

    private static function presetCode(array $property): string
    {
        $userType = (string)($property['USER_TYPE'] ?? '');
        if ($userType === '' && isset($property['PROPERTY_USER_TYPE']['USER_TYPE'])) {
            $userType = (string)$property['PROPERTY_USER_TYPE']['USER_TYPE'];
        }

        return strpos($userType, self::PRESET_PREFIX) === 0 ? strtolower(substr($userType, strlen(self::PRESET_PREFIX))) : '';
    }

    /* ---------------------------------------------------------------- data */

    /**
     * Строки из значения в любом виде: JSON, массив строк, ['VALUE' => …]. Пустые строки отбрасываются.
     * @return array<int,array<string,string>>
     */
    public static function rows($value, array $columns = []): array
    {
        if (is_array($value) && array_key_exists('VALUE', $value)) {
            $value = $value['VALUE'];
        }
        if (is_array($value) && isset($value['TEXT'])) {
            $value = $value['TEXT'];
        }
        if (is_array($value) && (isset($value['ROWS']) || isset($value['ROWS_SENT']))) {
            $value = is_array($value['ROWS'] ?? null) ? array_values($value['ROWS']) : []; // значение из формы
        }
        if (is_string($value)) {
            $value = trim($value) === '' ? [] : json_decode($value, true);
        }
        if (!is_array($value)) {
            return [];
        }
        $codes = array_column($columns, 0);
        $out = [];
        foreach ($value as $row) {
            if (!is_array($row)) {
                continue;
            }
            $clean = [];
            $any = false;
            foreach ($codes ?: array_keys($row) as $code) {
                $v = $row[$code] ?? '';
                $v = trim(preg_replace('/[\s\x{00A0}]+/u', ' ', is_scalar($v) ? (string)$v : '') ?? '');
                $clean[(string)$code] = $v;
                $any = $any || $v !== '';
            }
            if ($any) {
                $out[] = $clean;
            }
        }

        return $out;
    }

    /* ---------------------------------------------------------------- edit */

    public static function GetPropertyFieldHtml($property, $value, $ctrl)
    {
        return static::editHtml($property, $value, $ctrl);
    }

    public static function GetPublicEditHTML($property, $value, $ctrl)
    {
        return static::editHtml($property, $value, $ctrl);
    }

    /**
     * Два режима отправки, по имени поля:
     * - форма списка / админка (имя с [ ], например PROPERTY_123[n0][VALUE]): каждая ячейка отправляется сама,
     *   <имя>[ROWS][i][CODE] — сохранение не зависит от JS;
     * - формы бизнес-процесса (имя без [ ], например FixUpdRows): процесс берёт значение поля целиком как строку,
     *   поэтому отправляется одно скрытое поле с JSON. Оно заранее заполнено текущими строками
     *   (без правок данные не теряются) и обновляется скриптом при вводе.
     * JS нужен для «Добавить строку» / «Удалить» и для обновления JSON в формах процесса.
     */
    private static function editHtml($property, $value, $ctrl): string
    {
        $columns = static::getSettings($property)['COLUMNS'];
        if (!$columns) {
            return '<span style="color:#a00">Табличное поле: не заданы колонки</span>';
        }
        $rows = static::rows($value, $columns);
        $json = $rows ? json_encode($rows, JSON_UNESCAPED_UNICODE) : '';
        $rows[] = array_fill_keys(array_column($columns, 0), ''); // запасная пустая строка
        $name = (string)$ctrl['VALUE'];
        $jsonMode = strpos($name, '[') === false;
        $base = htmlspecialcharsbx($name);

        $head = '<th style="width:28px">№</th>';
        foreach ($columns as [$code, $title, $req]) {
            $head .= '<th style="text-align:left;padding:4px">' . htmlspecialcharsbx($title) . ($req === 'Y' ? ' <span style="color:#d00">*</span>' : '') . '</th>';
        }
        $head .= '<th style="width:28px"></th>';

        $body = '';
        foreach ($rows as $i => $row) {
            $body .= '<tr><td class="luggar-rows-n" style="text-align:center">' . ($i + 1) . '</td>';
            foreach ($columns as [$code]) {
                $body .= '<td style="padding:2px 4px"><input type="text" data-col="' . htmlspecialcharsbx($code) . '"'
                    . ($jsonMode ? '' : ' name="' . $base . '[ROWS][' . $i . '][' . htmlspecialcharsbx($code) . ']"')
                    . ' value="' . htmlspecialcharsbx($row[$code] ?? '') . '" style="width:100%;box-sizing:border-box"'
                    . ' oninput="if(window.LuggarRows){LuggarRows.sync(this)}" onchange="if(window.LuggarRows){LuggarRows.sync(this)}"></td>';
            }
            $body .= '<td><a href="javascript:void(0)" title="Удалить строку" onclick="if(window.LuggarRows){LuggarRows.del(this)}" style="text-decoration:none;font-size:16px">&times;</a></td></tr>';
        }

        $hidden = $jsonMode
            ? '<input type="hidden" class="luggar-rows-json" name="' . $base . '" value="' . htmlspecialcharsbx($json) . '">'
            : '<input type="hidden" name="' . $base . '[ROWS_SENT]" value="Y">';

        return '<div class="luggar-rows" data-base="' . $base . '" data-mode="' . ($jsonMode ? 'json' : 'cells') . '">'
            . $hidden
            . '<table style="width:100%;border-collapse:collapse"><thead><tr>' . $head . '</tr></thead><tbody>' . $body . '</tbody></table>'
            . '<a href="javascript:void(0)" onclick="if(window.LuggarRows){LuggarRows.add(this)}" style="display:inline-block;margin-top:6px">+ Добавить строку</a>'
            . '</div>' . static::script();
    }

    private static function script(): string
    {
        return <<<'JS'
<script>
if (!window.LuggarRows) {
    window.LuggarRows = {
        root: function (el) { while (el && !(el.classList && el.classList.contains('luggar-rows'))) { el = el.parentNode; } return el; },
        reindex: function (root) {
            var base = root.getAttribute('data-base'), cells = root.getAttribute('data-mode') === 'cells', trs = root.querySelectorAll('tbody tr');
            for (var i = 0; i < trs.length; i++) {
                var n = trs[i].querySelector('td.luggar-rows-n');
                if (n) { n.textContent = String(i + 1); }
                if (cells) {
                    var inputs = trs[i].querySelectorAll('input[data-col]');
                    for (var j = 0; j < inputs.length; j++) {
                        inputs[j].name = base + '[ROWS][' + i + '][' + inputs[j].getAttribute('data-col') + ']';
                    }
                }
            }
        },
        sync: function (el) {
            var root = this.root(el), hidden = root ? root.querySelector('input.luggar-rows-json') : null;
            if (!hidden) { return; }
            var rows = [], trs = root.querySelectorAll('tbody tr');
            for (var i = 0; i < trs.length; i++) {
                var row = {}, any = false, inputs = trs[i].querySelectorAll('input[data-col]');
                for (var j = 0; j < inputs.length; j++) {
                    row[inputs[j].getAttribute('data-col')] = inputs[j].value;
                    if (inputs[j].value.replace(/\s+/g, '') !== '') { any = true; }
                }
                if (any) { rows.push(row); }
            }
            hidden.value = rows.length ? JSON.stringify(rows) : '';
        },
        add: function (el) {
            var root = this.root(el), tbody = root.querySelector('tbody'), tr = tbody.querySelector('tr').cloneNode(true);
            var inputs = tr.querySelectorAll('input');
            for (var i = 0; i < inputs.length; i++) { inputs[i].value = ''; }
            tbody.appendChild(tr);
            this.reindex(root);
            if (inputs.length) { inputs[0].focus(); }
        },
        del: function (el) {
            var root = this.root(el), tr = el.parentNode.parentNode, tbody = root.querySelector('tbody');
            if (tbody.querySelectorAll('tr').length > 1) { tbody.removeChild(tr); }
            else { var inputs = tr.querySelectorAll('input'); for (var i = 0; i < inputs.length; i++) { inputs[i].value = ''; } }
            this.reindex(root);
            this.sync(root);
        }
    };
}
</script>
JS;
    }

    /* ---------------------------------------------------------------- view */

    public static function GetPublicViewHTML($property, $value, $ctrl = [])
    {
        $columns = static::getSettings($property)['COLUMNS'];
        $rows = static::rows($value, $columns);
        if (!$rows) {
            return '';
        }
        $mode = is_array($ctrl) ? (string)($ctrl['MODE'] ?? '') : '';
        if ($mode === 'SIMPLE_TEXT' || $mode === 'CSV_EXPORT' || $mode === 'ELEMENT_TEMPLATE') {
            return static::text($rows, $columns);
        }
        $html = '<table style="border-collapse:collapse"><tr><th style="border:1px solid #ccc;padding:2px 6px">№</th>';
        foreach ($columns as [, $title]) {
            $html .= '<th style="border:1px solid #ccc;padding:2px 6px">' . htmlspecialcharsbx($title) . '</th>';
        }
        $html .= '</tr>';
        foreach ($rows as $i => $row) {
            $html .= '<tr><td style="border:1px solid #ccc;padding:2px 6px">' . ($i + 1) . '</td>';
            foreach ($columns as [$code]) {
                $html .= '<td style="border:1px solid #ccc;padding:2px 6px">' . htmlspecialcharsbx($row[$code] ?? '') . '</td>';
            }
            $html .= '</tr>';
        }

        return $html . '</table>';
    }

    public static function GetAdminListViewHTML($property, $value, $ctrl = [])
    {
        $columns = static::getSettings($property)['COLUMNS'];
        $rows = static::rows($value, $columns);

        return $rows ? nl2br(htmlspecialcharsbx(static::text($rows, $columns))) : '';
    }

    /** Текст: «1. Номер УПД: …; Количество: …» по строке на строку таблицы. */
    public static function text(array $rows, array $columns): string
    {
        $lines = [];
        foreach ($rows as $i => $row) {
            $cells = [];
            foreach ($columns ?: array_map(static fn($c) => [$c, $c], array_keys($row)) as $col) {
                $cells[] = $col[1] . ': ' . ($row[$col[0]] ?? '');
            }
            $lines[] = ($i + 1) . '. ' . implode('; ', $cells);
        }

        return implode("\n", $lines);
    }

    public static function GetSearchContent($property, $value, $ctrl = [])
    {
        $columns = static::getSettings($property)['COLUMNS'];

        return static::text(static::rows($value, $columns), $columns);
    }

    /* ----------------------------------------------------- check / storage */

    /** Обязательные колонки должны быть заполнены в каждой непустой строке. @return string[] */
    public static function CheckFields($property, $value)
    {
        $columns = static::getSettings($property)['COLUMNS'];
        $errors = [];
        foreach (static::rows($value, $columns) as $i => $row) {
            foreach ($columns as [$code, $title, $req]) {
                if ($req === 'Y' && ($row[$code] ?? '') === '') {
                    $errors[] = '«' . ($property['NAME'] ?? 'Таблица') . '», строка ' . ($i + 1) . ': не заполнено «' . $title . '»';
                }
            }
        }

        return $errors;
    }

    public static function GetLength($property, $value)
    {
        return count(static::rows($value, static::getSettings($property)['COLUMNS']));
    }

    public static function ConvertToDB($property, $value)
    {
        $rows = static::rows($value, static::getSettings($property)['COLUMNS']);

        return [
            'VALUE' => $rows ? json_encode($rows, JSON_UNESCAPED_UNICODE) : '',
            'DESCRIPTION' => is_array($value) && isset($value['DESCRIPTION']) ? $value['DESCRIPTION'] : '',
        ];
    }

    public static function ConvertFromDB($property, $value)
    {
        return is_array($value) ? $value : ['VALUE' => (string)$value];
    }

    /* ---------------------------------------------- раскладка по свойствам */

    /** OnAfterIBlockElementAdd / OnAfterIBlockElementUpdate */
    public static function onAfterElementSave(&$fields)
    {
        if (empty($fields['RESULT']) || (int)($fields['ID'] ?? 0) <= 0) {
            return;
        }
        static::syncElement((int)$fields['ID'], (int)($fields['IBLOCK_ID'] ?? 0));
    }

    /** Пишет значения колонок табличных полей элемента в одноимённые множественные свойства. */
    public static function syncElement(int $elementId, int $iblockId = 0): void
    {
        if (self::$syncing || $elementId <= 0 || !\Bitrix\Main\Loader::includeModule('iblock')) {
            return;
        }
        if ($iblockId <= 0) {
            $iblockId = (int)\CIBlockElement::GetIBlockByID($elementId);
        }
        if ($iblockId <= 0) {
            return;
        }

        $props = [];
        $tables = [];
        $res = \CIBlockProperty::GetList([], ['IBLOCK_ID' => $iblockId, 'ACTIVE' => 'Y']);
        while ($p = $res->Fetch()) {
            $props[strtoupper((string)$p['CODE'])] = $p;
            $ut = (string)$p['USER_TYPE'];
            if ($ut === self::USER_TYPE || strpos($ut, self::PRESET_PREFIX) === 0) {
                $tables[] = $p;
            }
        }
        if (!$tables) {
            return;
        }

        $values = [];
        foreach ($tables as $p) {
            $columns = static::getSettings($p)['COLUMNS'];
            $cur = \CIBlockElement::GetProperty($iblockId, $elementId, [], ['ID' => $p['ID']])->Fetch();
            $rows = static::rows($cur['VALUE'] ?? '', $columns);
            foreach ($columns as [$code]) {
                if (!isset($props[$code]) || $props[$code]['MULTIPLE'] !== 'Y' || (string)$props[$code]['USER_TYPE'] !== '') {
                    continue; // нет такого свойства, оно не множественное или не простое
                }
                $list = [];
                foreach ($rows as $row) {
                    if (($row[$code] ?? '') !== '') {
                        $list[] = ['VALUE' => $row[$code]];
                    }
                }
                $values[$code] = $list ?: false;
            }
        }
        if (!$values) {
            return;
        }

        self::$syncing = true;
        try {
            \CIBlockElement::SetPropertyValuesEx($elementId, $iblockId, $values);
        } finally {
            self::$syncing = false;
        }
    }
}
