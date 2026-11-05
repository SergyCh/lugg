<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true) {
    die();
}

/**
 * Луггар: Получить элементы списка по фильтру.
 *
 * Универсальная выборка элементов инфоблока (списка) по произвольному фильтру в формате
 * CIBlockElement::GetList (JSON). Возвращает JSON-массив строк (поля задаются картой "ключ=ИСТОЧНИК").
 *
 * ВАЖНО: все собственные методы имеют префикс lg, чтобы не пересекаться с методами CBPActivity.
 *
 * Макросы в значениях фильтра (для дат; внутри можно подставлять {=Template:..}):
 *   "@ymd:03.11.2026"      -> "2026-11-03"            (для свойств-дат, хранятся как Y-m-d)
 *   "@ymd_end:03.11.2026"  -> "2026-11-03 23:59:59"   (верхняя граница дня для свойств)
 *   "@site:03.11.2026"     -> начало дня в формате сайта  (для полей DATE_CREATE и т.п.)
 *   "@site_end:03.11.2026" -> конец дня в формате сайта
 */
class CBPLuggarGetElementsByDate extends CBPActivity
{
    const LG_LOG_FILE = '/upload/luggar_getelements.log';

    public function __construct($name)
    {
        parent::__construct($name);
        $this->arProperties = array_merge(self::lgDefaults(), [
            'ElementsJson' => '[]',
            'ElementIds' => [],
            'ElementIdsString' => '',
            'Count' => 0,
            'ErrorText' => '',
        ]);

        if (method_exists($this, 'SetPropertiesTypes')) {
            $this->SetPropertiesTypes([
                'ElementsJson' => ['Type' => 'text'],
                'ElementIds' => ['Type' => 'int', 'Multiple' => true],
                'ElementIdsString' => ['Type' => 'string'],
                'Count' => ['Type' => 'int'],
                'ErrorText' => ['Type' => 'string'],
            ]);
        }
    }

    public static function lgDefaults()
    {
        return [
            'Title' => '',
            'IblockId' => '',
            'Filter' => '',
            'Fields' => "id=ID\nname=NAME",
            'SortBy' => 'ID',
            'SortOrder' => 'ASC',
            'Limit' => '1000',
            'Debug' => 'N',
        ];
    }

    /* ------------------------------------------------------------------ */
    /*  Выполнение                                                         */
    /* ------------------------------------------------------------------ */

    public function Execute()
    {
        $this->ElementsJson = '[]';
        $this->ElementIds = [];
        $this->ElementIdsString = '';
        $this->Count = 0;
        $this->ErrorText = '';

        try {
            $this->lgRun();
        } catch (\Throwable $e) {
            $this->ErrorText = $e->getMessage();
            $this->lgLog('ОШИБКА: ' . $e->getMessage());
            $this->WriteToTrackingService('Ошибка получения элементов: ' . $e->getMessage());
        }

        return CBPActivityExecutionStatus::Closed;
    }

    private function lgRun()
    {
        if (!\Bitrix\Main\Loader::includeModule('iblock')) {
            throw new \RuntimeException('Не удалось подключить модуль iblock');
        }

        $iblockId = (int)$this->lgVal('IblockId');
        $filterRaw = trim((string)$this->lgVal('Filter'));
        $fieldsRaw = (string)$this->lgVal('Fields');
        $sortBy = trim((string)$this->lgVal('SortBy')) ?: 'ID';
        $sortOrder = strtoupper(trim((string)$this->lgVal('SortOrder'))) === 'DESC' ? 'DESC' : 'ASC';
        $limit = (int)$this->lgVal('Limit');
        if ($limit <= 0) {
            $limit = 1000;
        }

        $this->lgLog('--- старт --- iblock=' . $iblockId . ' фильтр(после подстановки)=' . $filterRaw);

        if ($iblockId <= 0) {
            throw new \RuntimeException('Не указан ID списка (инфоблока)');
        }

        $filter = [];
        if ($filterRaw !== '') {
            $decoded = json_decode($filterRaw, true);
            if (!is_array($decoded)) {
                throw new \RuntimeException('Фильтр: некорректный JSON после подстановки значений ('
                    . json_last_error_msg() . ')');
            }
            $filter = self::lgResolveMacros($decoded);
        }
        $filter['IBLOCK_ID'] = $iblockId;
        $filter['CHECK_PERMISSIONS'] = 'N';

        $this->lgLog('итоговый фильтр: ' . json_encode($filter, JSON_UNESCAPED_UNICODE));

        $map = self::lgParseFieldMap($fieldsRaw);

        $rows = [];
        $ids = [];
        $res = \CIBlockElement::GetList(
            [$sortBy => $sortOrder],
            $filter,
            false,
            ['nTopCount' => $limit + 1],
            ['*']
        );
        $truncated = false;
        while ($ob = $res->GetNextElement(false, true)) {
            if (count($rows) >= $limit) {
                $truncated = true;
                break;
            }
            $fields = $ob->GetFields();
            $props = $ob->GetProperties();
            $row = [];
            foreach ($map as $key => $source) {
                $row[$key] = self::lgExtract($source, $fields, $props);
            }
            $rows[] = $row;
            $ids[] = (int)$fields['ID'];
        }

        if ($truncated) {
            $this->ErrorText = 'Достигнут лимит ' . $limit . ' элементов, остальные не выбраны';
            $this->lgLog('ПРЕДУПРЕЖДЕНИЕ: ' . $this->ErrorText);
        }

        $this->ElementsJson = json_encode($rows, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $this->ElementIds = $ids;
        $this->ElementIdsString = implode(',', $ids);
        $this->Count = count($ids);

        $this->lgLog('найдено: ' . count($ids) . '; ID: ' . implode(',', array_slice($ids, 0, 50)));
        $this->WriteToTrackingService('Найдено элементов: ' . count($ids));
    }

    /* ------------------------------------------------------------------ */
    /*  Хелперы                                                            */
    /* ------------------------------------------------------------------ */

    /** Значение свойства активности с раскрытием выражений {=Variable:..}. */
    private function lgVal($name)
    {
        $v = $this->$name;
        if (is_string($v) && strpos($v, '{') !== false && method_exists($this, 'ParseValue')) {
            $v = $this->ParseValue($v);
        }
        if (is_array($v) && count($v) === 1) {
            $v = reset($v);
        }
        return $v;
    }

    /** Дата (d.m.Y, Y-m-d, объект даты Bitrix, timestamp) -> 'Y-m-d' или null. */
    public static function lgParseDate($value)
    {
        if ($value === null || $value === '' || $value === false) {
            return null;
        }
        if (is_array($value)) {
            $value = reset($value);
        }
        if ($value instanceof \Bitrix\Main\Type\Date) {
            return date('Y-m-d', $value->getTimestamp());
        }
        if (is_object($value)) {
            $value = method_exists($value, '__toString') ? (string)$value : '';
        }
        $value = trim((string)$value);
        if ($value === '') {
            return null;
        }
        if (preg_match('/^(\d{4})-(\d{2})-(\d{2})/', $value, $m)) {
            return checkdate((int)$m[2], (int)$m[3], (int)$m[1]) ? "{$m[1]}-{$m[2]}-{$m[3]}" : null;
        }
        if (preg_match('/^(\d{1,2})\.(\d{1,2})\.(\d{4})/', $value, $m)) {
            return checkdate((int)$m[2], (int)$m[1], (int)$m[3])
                ? sprintf('%04d-%02d-%02d', $m[3], $m[2], $m[1]) : null;
        }
        if (preg_match('/^\d{9,10}$/', $value)) {
            return date('Y-m-d', (int)$value);
        }
        return null;
    }

    /** Рекурсивно раскрывает макросы @ymd:, @ymd_end:, @site:, @site_end: в значениях фильтра. */
    public static function lgResolveMacros($data)
    {
        if (is_array($data)) {
            $out = [];
            foreach ($data as $k => $v) {
                $out[$k] = self::lgResolveMacros($v);
            }
            return $out;
        }
        if (!is_string($data) || $data === '' || $data[0] !== '@'
            || !preg_match('/^@(ymd_end|ymd|site_end|site):(.*)$/s', $data, $m)) {
            return $data;
        }
        $ymd = self::lgParseDate(trim($m[2]));
        if ($ymd === null) {
            throw new \RuntimeException('Макрос ' . $data . ': дата не распознана');
        }
        switch ($m[1]) {
            case 'ymd':
                return $ymd;
            case 'ymd_end':
                return $ymd . ' 23:59:59';
            case 'site':
                return ConvertTimeStamp(strtotime($ymd . ' 00:00:00'), 'FULL');
            default: // site_end
                return ConvertTimeStamp(strtotime($ymd . ' 23:59:59'), 'FULL');
        }
    }

    /** "ключ=ИСТОЧНИК" построчно -> ['ключ' => 'ИСТОЧНИК']. */
    public static function lgParseFieldMap($raw)
    {
        $map = [];
        foreach (preg_split('/\R/u', (string)$raw) as $line) {
            $line = trim($line);
            if ($line === '' || $line[0] === '#') {
                continue;
            }
            if (strpos($line, '=') === false) {
                $map[$line] = $line;
                continue;
            }
            list($k, $v) = array_map('trim', explode('=', $line, 2));
            if ($k !== '' && $v !== '') {
                $map[$k] = $v;
            }
        }
        if (!$map) {
            $map = ['id' => 'ID', 'name' => 'NAME'];
        }
        return $map;
    }

    /** Источник: ID | NAME | любое поле элемента | PROPERTY_КОД[:ENUM_ID|:XML_ID]. */
    public static function lgExtract($source, array $fields, array $props)
    {
        $modifier = null;
        if (strpos($source, ':') !== false) {
            list($source, $modifier) = explode(':', $source, 2);
            $modifier = strtoupper(trim($modifier));
        }

        if (stripos($source, 'PROPERTY_') === 0) {
            $code = substr($source, 9);
            $prop = $props[$code] ?? null;
            if ($prop === null) {
                foreach ($props as $p) {
                    if ((string)$p['ID'] === $code) {
                        $prop = $p;
                        break;
                    }
                }
            }
            if ($prop === null) {
                return null;
            }
            if ($modifier === 'ENUM_ID') {
                return $prop['VALUE_ENUM_ID'] ?? null;
            }
            if ($modifier === 'XML_ID') {
                return $prop['VALUE_XML_ID'] ?? null;
            }
            $value = $prop['VALUE'];
            if (is_array($value)) {
                if (isset($value['TEXT'])) {
                    return $value['TEXT'];
                }
                $value = array_map(function ($v) {
                    return (is_array($v) && isset($v['TEXT'])) ? $v['TEXT'] : $v;
                }, $value);
            }
            return $value;
        }

        $key = '~' . $source;
        if (array_key_exists($key, $fields)) {
            return $fields[$key];
        }
        return $fields[$source] ?? null;
    }

    private function lgLog($message)
    {
        if ($this->lgVal('Debug') !== 'Y') {
            return;
        }
        @file_put_contents(
            $_SERVER['DOCUMENT_ROOT'] . self::LG_LOG_FILE,
            '[' . date('Y-m-d H:i:s') . '] [wf ' . $this->GetWorkflowInstanceId() . '] ' . $message . "\n",
            FILE_APPEND
        );
    }

    /* ------------------------------------------------------------------ */
    /*  Диалог свойств активности в конструкторе БП                        */
    /* ------------------------------------------------------------------ */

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
        $defaults = self::lgDefaults();

        if (!is_array($arCurrentValues)) {
            $arCurrentValues = $defaults;
            $arCurrentActivity = &CBPWorkflowTemplateLoader::FindActivityByName($arWorkflowTemplate, $activityName);
            if (is_array($arCurrentActivity['Properties'])) {
                foreach ($defaults as $k => $v) {
                    if (array_key_exists($k, $arCurrentActivity['Properties'])) {
                        $arCurrentValues[$k] = $arCurrentActivity['Properties'][$k];
                    }
                }
            }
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
        $arErrors = [];
        $arCurrentActivity = &CBPWorkflowTemplateLoader::FindActivityByName($arWorkflowTemplate, $activityName);

        $props = [];
        foreach (self::lgDefaults() as $k => $default) {
            $props[$k] = isset($arCurrentValues[$k]) ? $arCurrentValues[$k] : $default;
        }
        if (empty($props['Title']) && !empty($arCurrentActivity['Properties']['Title'])) {
            $props['Title'] = $arCurrentActivity['Properties']['Title'];
        }

        $arErrors = self::ValidateProperties($props, new CBPWorkflowTemplateUser(CBPWorkflowTemplateUser::CurrentUser));
        if ($arErrors) {
            return false;
        }

        $arCurrentActivity['Properties'] = $props;
        return true;
    }

    public static function ValidateProperties($arTestProperties = [], CBPWorkflowTemplateUser $user = null)
    {
        $errors = [];

        $iblock = (string)($arTestProperties['IblockId'] ?? '');
        if ($iblock === '' || (strpos($iblock, '{') === false && (int)$iblock <= 0)) {
            $errors[] = ['code' => 'NotExist', 'parameter' => 'IblockId', 'message' => 'Не указан ID списка (инфоблока)'];
        }

        // Выражения {=...} заменяем заглушкой, чтобы проверить структуру JSON
        $filter = trim((string)($arTestProperties['Filter'] ?? ''));
        if ($filter !== '') {
            $probe = preg_replace('/\{=[^}]*\}/', '1', $filter);
            if (!is_array(json_decode($probe, true))) {
                $errors[] = ['code' => 'Invalid', 'parameter' => 'Filter',
                    'message' => 'Фильтр: некорректный JSON (' . json_last_error_msg() . '). Выражения {=...} должны быть внутри кавычек'];
            }
        }

        return array_merge($errors, parent::ValidateProperties($arTestProperties, $user));
    }
}
