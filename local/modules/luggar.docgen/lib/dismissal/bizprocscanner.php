<?php
namespace Luggar\DocGen\Dismissal;

use Bitrix\Main\Loader;

/**
 * Ищет захардкоженного пользователя в бизнес-процессах:
 *  - шаблоны БП и роботов: свойства действий, параметры, переменные, константы шаблона;
 *  - глобальные переменные и глобальные константы.
 *
 * Пользователь в шаблонах хранится как "user_123" (или [USER=123] в тексте).
 * Голые числа "123" не ищутся — слишком много ложных совпадений.
 */
class BizprocScanner
{
    const MAX_HITS_PER_TEMPLATE = 10;

    private $userId;
    private $patterns;

    public function __construct($userId)
    {
        $this->userId = (int)$userId;
        $id = $this->userId;
        $this->patterns = [
            '/(?<![A-Za-z0-9_])user_' . $id . '(?!\d)/',
            '/\[USER=' . $id . '\]/i',
        ];
    }

    /* ================= Шаблоны БП ================= */

    /**
     * @return array [ ['ID','NAME','ACTIVE','DOC','URL','IS_ROBOT','HITS' => ['Путь → Свойство', ...]], ... ]
     */
    public function scanTemplates()
    {
        if (!Loader::includeModule('bizproc')) {
            return [];
        }

        $result = [];
        $res = \CBPWorkflowTemplateLoader::GetList(
            ['ID' => 'ASC'],
            [],
            false,
            false,
            ['ID', 'NAME', 'ACTIVE', 'MODULE_ID', 'ENTITY', 'DOCUMENT_TYPE', 'DOCUMENT_STATUS',
             'TEMPLATE', 'PARAMETERS', 'VARIABLES', 'CONSTANTS']
        );

        while ($tpl = $res->Fetch()) {
            $hits = [];

            $template = $this->normalize($tpl['TEMPLATE']);
            if (is_array($template)) {
                $this->walkActivities($template, [], $hits);
            } elseif ($this->contains($template)) {
                $hits[] = 'тело шаблона';
            }

            $this->checkFieldSet($this->normalize($tpl['PARAMETERS']), 'Параметр', $hits);
            $this->checkFieldSet($this->normalize($tpl['VARIABLES']), 'Переменная', $hits);
            $this->checkFieldSet($this->normalize($tpl['CONSTANTS']), 'Константа', $hits);

            if (!$hits) {
                continue;
            }

            $docType = is_array($tpl['DOCUMENT_TYPE'])
                ? $tpl['DOCUMENT_TYPE']
                : [$tpl['MODULE_ID'], $tpl['ENTITY'], $tpl['DOCUMENT_TYPE']];

            $result[] = [
                'ID'       => (int)$tpl['ID'],
                'NAME'     => $tpl['NAME'],
                'ACTIVE'   => $tpl['ACTIVE'],
                'IS_ROBOT' => !empty($tpl['DOCUMENT_STATUS']),
                'DOC'      => $this->documentLabel($docType, $tpl['DOCUMENT_STATUS']),
                'URL'      => $this->templateUrl($docType, (int)$tpl['ID']),
                'HITS'     => array_values(array_unique($hits)),
            ];
        }

        return $result;
    }

    private function walkActivities(array $activities, array $path, array &$hits)
    {
        foreach ($activities as $act) {
            if (!is_array($act)) {
                continue;
            }
            $title = $act['Properties']['Title'] ?? ($act['Name'] ?? ($act['Type'] ?? '?'));
            $curPath = array_merge($path, [$title]);

            foreach ((array)($act['Properties'] ?? []) as $propName => $propValue) {
                if ($propName === 'Title') {
                    continue;
                }
                if ($this->contains($propValue)) {
                    // путь без корневого действия — он у всех одинаковый
                    $shown = count($curPath) > 1 ? array_slice($curPath, 1) : $curPath;
                    $hits[] = implode(' → ', $shown) . ': «' . $propName . '»';
                }
            }

            if (!empty($act['Children']) && is_array($act['Children'])) {
                $this->walkActivities($act['Children'], $curPath, $hits);
            }
        }
    }

    private function checkFieldSet($fields, $label, array &$hits)
    {
        if (!is_array($fields)) {
            if ($this->contains($fields)) {
                $hits[] = $label;
            }
            return;
        }
        foreach ($fields as $code => $field) {
            if ($this->contains($field['Default'] ?? $field)) {
                $hits[] = $label . ' «' . ($field['Name'] ?? $code) . '»';
            }
        }
    }

    /* ================= Глобальные переменные и константы ================= */

    /**
     * @return array ['VARS' => [ ['ID','NAME'], ... ], 'CONSTS' => [...]]
     */
    public function scanGlobals()
    {
        $out = ['VARS' => [], 'CONSTS' => []];
        if (!Loader::includeModule('bizproc')) {
            return $out;
        }

        $sources = [
            'VARS'   => \Bitrix\Bizproc\Workflow\Type\GlobalVar::class,
            'CONSTS' => \Bitrix\Bizproc\Workflow\Type\GlobalConst::class,
        ];

        foreach ($sources as $key => $class) {
            if (!class_exists($class) || !method_exists($class, 'getAll')) {
                continue;
            }
            try {
                $all = $class::getAll();
            } catch (\Throwable $e) {
                AddMessage2Log('BizprocScanner globals: ' . $e->getMessage(), 'luggar.docgen');
                continue;
            }
            foreach ((array)$all as $id => $item) {
                $value = is_array($item) && array_key_exists('Default', $item) ? $item['Default'] : $item;
                if ($this->contains($value)) {
                    $out[$key][] = [
                        'ID'   => $id,
                        'NAME' => is_array($item) && !empty($item['Name']) ? $item['Name'] : $id,
                    ];
                }
            }
        }

        return $out;
    }

    /* ================= Вспомогательное ================= */

    public function contains($value)
    {
        if (is_array($value)) {
            foreach ($value as $k => $v) {
                if ($this->contains($k) || $this->contains($v)) {
                    return true;
                }
            }
            return false;
        }
        if (is_object($value)) {
            return $this->contains(get_object_vars($value));
        }
        if ($value === null || $value === '' || is_bool($value)) {
            return false;
        }
        $s = (string)$value;
        foreach ($this->patterns as $p) {
            if (preg_match($p, $s)) {
                return true;
            }
        }
        return false;
    }

    /** На случай, если поле пришло строкой (сериализованное / сжатое) */
    private function normalize($value)
    {
        if (!is_string($value) || $value === '') {
            return $value;
        }
        $data = $value;
        if (strpos($data, 'a:') !== 0) {
            $unz = @gzuncompress($data);
            if ($unz !== false) {
                $data = $unz;
            }
        }
        $arr = @unserialize($data, ['allowed_classes' => false]);
        return is_array($arr) ? $arr : $data;
    }

    private function documentLabel(array $docType, $status)
    {
        [$module, $entity, $type] = array_pad($docType, 3, '');
        $label = $module . ': ' . $type;

        if (preg_match('/^iblock_(\d+)$/', (string)$type, $m) && Loader::includeModule('iblock')) {
            $ib = \CIBlock::GetArrayByID((int)$m[1]);
            if ($ib) {
                $label = ($ib['IBLOCK_TYPE_ID'] === 'bitrix_processes' ? 'Процесс' : 'Список')
                    . ' «' . $ib['NAME'] . '»';
            }
        } elseif ($module === 'crm') {
            $map = ['DEAL' => 'Сделки', 'LEAD' => 'Лиды', 'CONTACT' => 'Контакты',
                    'COMPANY' => 'Компании', 'QUOTE' => 'Предложения', 'SMART_INVOICE' => 'Счета'];
            $label = 'CRM: ' . ($map[$type] ?? $type);
        } elseif ($module === 'tasks') {
            $label = 'Задачи';
        } elseif ($module === 'disk') {
            $label = 'Диск';
        }

        if ($status) {
            $label .= ', робот на стадии ' . $status;
        }
        return $label;
    }

    private function templateUrl(array $docType, $templateId)
    {
        $type = (string)($docType[2] ?? '');
        if (!preg_match('/^iblock_(\d+)$/', $type, $m) || !Loader::includeModule('iblock')) {
            return '';
        }
        $ib = \CIBlock::GetArrayByID((int)$m[1]);
        if (!$ib) {
            return '';
        }
        if ($ib['IBLOCK_TYPE_ID'] === 'bitrix_processes') {
            return '/bizproc/processes/' . $ib['ID'] . '/bp_edit/' . $templateId . '/';
        }
        if ($ib['IBLOCK_TYPE_ID'] === 'lists') {
            return '/services/lists/' . $ib['ID'] . '/bp_edit/' . $templateId . '/';
        }
        return '';
    }
}
