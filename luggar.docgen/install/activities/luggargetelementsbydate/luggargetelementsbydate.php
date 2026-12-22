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
 *
 * Ids (необязательно): ограничить выборку этими ID, напр. {=Variable:SelectedPayments}.
 *   Если параметр задан, но ID не пришли — результат пустой (а не весь список).
 *
 * Модификаторы источника в «Полях»:
 *   PROPERTY_КОД:ENUM_ID | :XML_ID — для свойств-списков
 *   PROPERTY_КОД:COMPANY            — ID компании CRM (12 или CO_12) -> название компании
 *   PROPERTY_КОД:DATE               — дата -> d.m.Y
 * ElementsJson собирается json_encode, поэтому кавычки и спецсимволы в значениях безопасны.
 *
 * Отбор по статусу бизнес-процесса (необязательно):
 *   WorkflowTemplateId — ID шаблона БП, запущенного на элементах;
 *   WorkflowStates     — статусы построчно (текст статуса из «Установить текст статуса»
 *                        или системное имя статуса для БП со статусами);
 *                        * — любые символы: «Формирование*», «*реестр*»; без * — точное совпадение;
 *   WorkflowStateField — по чему сравнивать: STATE_TITLE (текст) или STATE (системное имя);
 *   OnlyRunning        — Y: только незавершённые процессы.
 * Сначала отбираются ID элементов по b_bp_workflow_state, затем выполняется обычный GetList
 * только по ним. Если по статусам ничего не найдено — возвращается пустой результат.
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
            'Ids' => '',
            'WorkflowTemplateId' => '',
            'WorkflowStates' => '',
            'WorkflowStateField' => 'STATE_TITLE',
            'OnlyRunning' => 'Y',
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

        // Неизвестный код свойства CIBlockElement::GetList молча игнорирует и отдаёт ВСЕ элементы.
        self::lgCheckFilterProperties($iblockId, $filter);

        // Ограничение по списку ID
        if (trim((string)(is_array($this->Ids) ? implode(',', $this->Ids) : $this->Ids)) !== '') {
            $onlyIds = self::lgParseIds($this->lgVal('Ids'));
            if (isset($filter['ID'])) {
                $onlyIds = array_values(array_intersect($onlyIds, array_map('intval', (array)$filter['ID'])));
            }
            if (!$onlyIds) {
                $this->lgLog('параметр Ids задан, но ID не пришли — GetList не выполняется');
                $this->WriteToTrackingService('Найдено элементов: 0 (не переданы ID)');
                return;
            }
            $filter['ID'] = $onlyIds;
        }

        // Отбор по статусу бизнес-процесса
        $states = self::lgSplitLines($this->lgVal('WorkflowStates'));
        if ($states) {
            $stateIds = $this->lgGetIdsByWorkflowState(
                (int)$this->lgVal('WorkflowTemplateId'),
                $states,
                (string)$this->lgVal('WorkflowStateField'),
                $this->lgVal('OnlyRunning') !== 'N'
            );
            if (isset($filter['ID'])) {
                $stateIds = array_values(array_intersect($stateIds, array_map('intval', (array)$filter['ID'])));
            }
            if (!$stateIds) {
                $this->lgLog('по статусам БП ничего не найдено, GetList не выполняется');
                $this->WriteToTrackingService('Найдено элементов: 0 (нет процессов в указанных статусах)');
                return;
            }
            $filter['ID'] = $stateIds;
        }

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

        $rows = self::lgApplyModifiers($rows, $map);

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

    /** Любое значение (массив, «12, 13», [12], E12...) -> массив положительных int. */
    public static function lgParseIds($value)
    {
        $out = [];
        $walk = function ($v) use (&$walk, &$out) {
            if (is_array($v)) {
                foreach ($v as $x) {
                    $walk($x);
                }
                return;
            }
            if (preg_match_all('/\d+/', (string)$v, $m)) {
                foreach ($m[0] as $id) {
                    if ((int)$id > 0) {
                        $out[(int)$id] = (int)$id;
                    }
                }
            }
        };
        $walk($value);
        return array_values($out);
    }

    /** Модификаторы COMPANY и DATE для уже собранных строк (компании CRM — одним запросом). */
    public static function lgApplyModifiers(array $rows, array $map)
    {
        $mods = [];
        foreach ($map as $key => $source) {
            if (strpos($source, ':') !== false) {
                $mod = strtoupper(trim(substr($source, strpos($source, ':') + 1)));
                if ($mod === 'COMPANY' || $mod === 'DATE') {
                    $mods[$key] = $mod;
                }
            }
        }
        if (!$mods || !$rows) {
            return $rows;
        }

        $toId = function ($v) {
            return (int)preg_replace('/^CO_/i', '', trim((string)$v));
        };

        $names = [];
        if (in_array('COMPANY', $mods, true)) {
            $ids = [];
            foreach ($rows as $row) {
                foreach ($mods as $key => $mod) {
                    if ($mod === 'COMPANY') {
                        foreach ((array)$row[$key] as $v) {
                            if ($toId($v) > 0) {
                                $ids[$toId($v)] = $toId($v);
                            }
                        }
                    }
                }
            }
            if ($ids && \Bitrix\Main\Loader::includeModule('crm')) {
                $res = \Bitrix\Crm\CompanyTable::getList([
                    'select' => ['ID', 'TITLE'],
                    'filter' => ['@ID' => array_values($ids)],
                ]);
                while ($c = $res->fetch()) {
                    $names[(int)$c['ID']] = (string)$c['TITLE'];
                }
            }
        }

        foreach ($rows as &$row) {
            foreach ($mods as $key => $mod) {
                $conv = function ($v) use ($mod, $names, $toId) {
                    if ($v === null || $v === '') {
                        return $v;
                    }
                    if ($mod === 'COMPANY') {
                        return $names[$toId($v)] ?? $v;
                    }
                    $ymd = self::lgParseDate($v);
                    return $ymd === null ? $v : date('d.m.Y', strtotime($ymd));
                };
                $row[$key] = is_array($row[$key])
                    ? implode(', ', array_map($conv, $row[$key]))
                    : $conv($row[$key]);
            }
        }
        unset($row);

        return $rows;
    }

    /** Многострочное значение (или массив) -> массив непустых строк. */
    public static function lgSplitLines($value)
    {
        $items = is_array($value) ? $value : preg_split('/\R/u', (string)$value);
        $out = [];
        foreach ($items as $item) {
            $item = trim((string)$item);
            if ($item !== '') {
                $out[] = $item;
            }
        }
        return array_values(array_unique($out));
    }

    /**
     * ID элементов, на которых запущен БП (шаблон $templateId) в одном из статусов $states.
     * $field: STATE_TITLE — текст статуса, STATE — системное имя статуса.
     */
    private function lgGetIdsByWorkflowState($templateId, array $states, $field, $onlyRunning)
    {
        if (!\Bitrix\Main\Loader::includeModule('bizproc')) {
            throw new \RuntimeException('Не удалось подключить модуль bizproc');
        }
        $field = strtoupper(trim($field)) === 'STATE' ? 'STATE' : 'STATE_TITLE';

        // Строка со звёздочкой — маска (LIKE), без неё — точное совпадение
        $exact = [];
        $masks = [];
        foreach ($states as $s) {
            if (strpos($s, '*') !== false) {
                $masks[] = str_replace(['%', '_', '*'], ['\\%', '\\_', '%'], $s);
            } else {
                $exact[] = $s;
            }
        }

        $or = ['LOGIC' => 'OR'];
        if ($exact) {
            $or[] = ['@' . $field => $exact];
        }
        foreach ($masks as $mask) {
            $or[] = ['%=' . $field => $mask];
        }

        $filter = [
            '=MODULE_ID' => 'lists',
            $or,
        ];
        if ($templateId > 0) {
            $filter['=WORKFLOW_TEMPLATE_ID'] = $templateId;
        }

        $docByWorkflow = [];
        $res = \Bitrix\Bizproc\Workflow\Entity\WorkflowStateTable::getList([
            'select' => ['ID', 'DOCUMENT_ID'],
            'filter' => $filter,
        ]);
        while ($row = $res->fetch()) {
            $docByWorkflow[$row['ID']] = (int)$row['DOCUMENT_ID'];
        }
        $this->lgLog('процессов в статусах [' . implode(' | ', $states) . ']: ' . count($docByWorkflow));

        if (!$docByWorkflow) {
            return [];
        }

        if ($onlyRunning) {
            if (class_exists('\Bitrix\Bizproc\Workflow\Entity\WorkflowInstanceTable')) {
                $running = [];
                foreach (array_chunk(array_keys($docByWorkflow), 500) as $chunk) {
                    $r = \Bitrix\Bizproc\Workflow\Entity\WorkflowInstanceTable::getList([
                        'select' => ['ID'],
                        'filter' => ['@ID' => $chunk],
                    ]);
                    while ($row = $r->fetch()) {
                        $running[$row['ID']] = $docByWorkflow[$row['ID']];
                    }
                }
                $docByWorkflow = $running;
                $this->lgLog('из них запущенных: ' . count($docByWorkflow));
            } else {
                $this->lgLog('WorkflowInstanceTable не найден, отбор по незавершённым пропущен');
            }
        }

        return array_values(array_unique(array_filter($docByWorkflow)));
    }

    /**
     * Проверяет, что все PROPERTY_* в фильтре существуют в списке.
     * Для свойств-списков значение должно быть ID варианта, иначе — ключ PROPERTY_КОД_VALUE.
     */
    public static function lgCheckFilterProperties($iblockId, array $filter)
    {
        $props = [];
        $res = \Bitrix\Iblock\PropertyTable::getList([
            'select' => ['ID', 'CODE', 'PROPERTY_TYPE'],
            'filter' => ['=IBLOCK_ID' => $iblockId],
        ]);
        while ($p = $res->fetch()) {
            $props[strtoupper((string)$p['CODE'])] = $p['PROPERTY_TYPE'];
            $props[(string)$p['ID']] = $p['PROPERTY_TYPE'];
        }

        $walk = function (array $f) use (&$walk, $props) {
            foreach ($f as $key => $value) {
                if (is_int($key) || $key === 'LOGIC') {
                    if (is_array($value)) {
                        $walk($value);
                    }
                    continue;
                }
                if (!preg_match('/^[=!<>%?@~]*PROPERTY_(.+)$/i', $key, $m)) {
                    continue;
                }
                $code = strtoupper($m[1]);
                $isValueKey = false;
                if (!isset($props[$code]) && substr($code, -6) === '_VALUE') {
                    $code = substr($code, 0, -6);
                    $isValueKey = true;
                }
                if (!isset($props[$code])) {
                    throw new \RuntimeException('Фильтр: в списке нет свойства с кодом ' . $m[1]
                        . ' (без проверки такой фильтр вернул бы все элементы)');
                }
                if ($props[$code] === 'L' && !$isValueKey) {
                    foreach ((array)$value as $v) {
                        if ($v !== '' && $v !== false && !ctype_digit((string)$v)) {
                            throw new \RuntimeException('Фильтр: свойство ' . $m[1] . ' — список, укажите ID варианта'
                                . ' или используйте ключ PROPERTY_' . $m[1] . '_VALUE для поиска по тексту');
                        }
                    }
                }
            }
        };
        $walk($filter);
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

        $tpl = trim((string)($arTestProperties['WorkflowTemplateId'] ?? ''));
        if ($tpl !== '' && strpos($tpl, '{') === false && !ctype_digit($tpl)) {
            $errors[] = ['code' => 'Invalid', 'parameter' => 'WorkflowTemplateId', 'message' => 'ID шаблона БП должен быть числом'];
        }
        $states = trim((string)($arTestProperties['WorkflowStates'] ?? ''));
        if ($tpl !== '' && $states === '') {
            $errors[] = ['code' => 'NotExist', 'parameter' => 'WorkflowStates', 'message' => 'Указан шаблон БП, но не указаны статусы'];
        }

        return array_merge($errors, parent::ValidateProperties($arTestProperties, $user));
    }
}
