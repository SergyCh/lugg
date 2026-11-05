<?php
/**
 * Служебный скрипт для типа свойства «Справочник (HL-блок)».
 * Запуск из консоли (из корня сайта):  php -f local/modules/luggar.docgen/tools/hlreference_cli.php -- <команда> [аргументы]
 *
 *   register                        зарегистрировать тип свойства (один раз)
 *   unregister                      снять регистрацию
 *   hl                              список HL-блоков и их полей (чтобы найти справочник проектов)
 *   create <IBLOCK_ID> <CODE> "<Название>" <HL_ID> [multiple] [VALUE_FIELD] [NAME_FIELD] [ACTIVE_FIELD]
 *                                   создать свойство в инфоблоке/списке
 *   settings <PROPERTY_ID> <HL_ID> [VALUE_FIELD] [NAME_FIELD] [ACTIVE_FIELD]
 *                                   поменять настройки уже созданного свойства
 *
 * Тип «Проект Битрикс24» (список проектов портала строится автоматически):
 *   create-project <IBLOCK_ID> <CODE> "<Название>" [multiple] [ONLY_PROJECTS=Y|N] [SHOW_CLOSED=Y|N] [CHECK_ACCESS=Y|N]
 *   project-settings <PROPERTY_ID> [ONLY_PROJECTS=Y|N] [SHOW_CLOSED=Y|N] [CHECK_ACCESS=Y|N]
 */
if (PHP_SAPI !== 'cli') {
    die('CLI only');
}
$root = getenv('BITRIX_ROOT') ?: realpath(__DIR__ . '/../../../..');
$_SERVER['DOCUMENT_ROOT'] = $root;
define('NO_KEEP_STATISTIC', true);
define('NOT_CHECK_PERMISSIONS', true);
define('BX_NO_ACCELERATOR_RESET', true);
require $root . '/bitrix/modules/main/include/prolog_before.php';

use Bitrix\Main\Loader;

Loader::includeModule('iblock');
Loader::includeModule('highloadblock');
Loader::includeModule('luggar.docgen');

$cmd = $argv[1] ?? '';
if ($cmd === '--' ) { array_shift($argv); $cmd = $argv[1] ?? ''; }
$args = array_slice($argv, 2);
$H = '\\Luggar\\DocGen\\Property\\HlReference';
$P = '\\Luggar\\DocGen\\Property\\B24Project';
$kv = function (array $a) { $o = []; foreach ($a as $x) { if (strpos($x, '=') !== false) { [$k, $v] = explode('=', $x, 2); $o[strtoupper($k)] = strtoupper($v); } } return $o; };

switch ($cmd) {
    case 'register':
        RegisterModuleDependences('iblock', 'OnIBlockPropertyBuildList', 'luggar.docgen', $H, 'GetUserTypeDescription');
        RegisterModuleDependences('iblock', 'OnIBlockPropertyBuildList', 'luggar.docgen', $P, 'GetUserTypeDescription');
        echo "Зарегистрировано: «Справочник (HL-блок)» и «Проект Битрикс24».\n";
        break;
    case 'unregister':
        UnRegisterModuleDependences('iblock', 'OnIBlockPropertyBuildList', 'luggar.docgen', $H, 'GetUserTypeDescription');
        UnRegisterModuleDependences('iblock', 'OnIBlockPropertyBuildList', 'luggar.docgen', $P, 'GetUserTypeDescription');
        echo "Снято.\n";
        break;
    case 'hl':
        $res = \Bitrix\Highloadblock\HighloadBlockTable::getList(['order' => ['ID' => 'ASC']]);
        while ($hl = $res->fetch()) {
            echo "[{$hl['ID']}] {$hl['NAME']} ({$hl['TABLE_NAME']})\n";
            $fields = [];
            $r = CUserTypeEntity::GetList([], ['ENTITY_ID' => 'HLBLOCK_' . $hl['ID']]);
            while ($f = $r->Fetch()) { $fields[] = $f['FIELD_NAME']; }
            echo '    ID' . ($fields ? ', ' . implode(', ', $fields) : '') . "\n";
        }
        break;
    case 'create':
        [$ib, $code, $title, $hlId] = array_pad($args, 4, null);
        if (!$ib || !$code || !$title || !$hlId) { echo "Нужно: IBLOCK_ID CODE \"Название\" HL_ID\n"; exit(1); }
        $multiple = (($args[4] ?? '') === 'multiple');
        $settings = ['HL_ID' => (int)$hlId, 'VALUE_FIELD' => $args[5] ?? 'ID', 'NAME_FIELD' => $args[6] ?? 'UF_NAME', 'ACTIVE_FIELD' => $args[7] ?? ''];
        $exists = CIBlockProperty::GetList([], ['IBLOCK_ID' => (int)$ib, 'CODE' => $code])->Fetch();
        if ($exists) { echo "Свойство {$code} уже есть (ID {$exists['ID']}). Для смены настроек: settings {$exists['ID']} ...\n"; exit(1); }
        $p = new CIBlockProperty();
        $id = $p->Add([
            'IBLOCK_ID' => (int)$ib, 'NAME' => $title, 'CODE' => $code, 'ACTIVE' => 'Y',
            'PROPERTY_TYPE' => 'S', 'USER_TYPE' => $H::USER_TYPE, 'MULTIPLE' => $multiple ? 'Y' : 'N',
            'USER_TYPE_SETTINGS' => $settings,
        ]);
        echo $id ? "Создано, ID свойства: {$id}\n" : "Ошибка: " . $p->LAST_ERROR . "\n";
        break;
    case 'settings':
        [$pid, $hlId] = array_pad($args, 2, null);
        if (!$pid || !$hlId) { echo "Нужно: PROPERTY_ID HL_ID\n"; exit(1); }
        $p = new CIBlockProperty();
        $ok = $p->Update((int)$pid, ['USER_TYPE_SETTINGS' => ['HL_ID' => (int)$hlId, 'VALUE_FIELD' => $args[2] ?? 'ID', 'NAME_FIELD' => $args[3] ?? 'UF_NAME', 'ACTIVE_FIELD' => $args[4] ?? '']]);
        echo $ok ? "Настройки обновлены.\n" : "Ошибка: " . $p->LAST_ERROR . "\n";
        break;
    case 'create-project':
        [$ib, $code, $title] = array_pad($args, 3, null);
        if (!$ib || !$code || !$title) { echo "Нужно: IBLOCK_ID CODE \"Название\"\n"; exit(1); }
        $exists = CIBlockProperty::GetList([], ['IBLOCK_ID' => (int)$ib, 'CODE' => $code])->Fetch();
        if ($exists) { echo "Свойство {$code} уже есть (ID {$exists['ID']}). Для смены настроек: project-settings {$exists['ID']} ...\n"; exit(1); }
        $p = new CIBlockProperty();
        $id = $p->Add([
            'IBLOCK_ID' => (int)$ib, 'NAME' => $title, 'CODE' => $code, 'ACTIVE' => 'Y',
            'PROPERTY_TYPE' => 'S', 'USER_TYPE' => $P::USER_TYPE, 'MULTIPLE' => in_array('multiple', $args, true) ? 'Y' : 'N',
            'USER_TYPE_SETTINGS' => $kv($args),
        ]);
        echo $id ? "Создано, ID свойства: {$id}\n" : "Ошибка: " . $p->LAST_ERROR . "\n";
        break;
    case 'project-settings':
        $pid = $args[0] ?? null;
        if (!$pid) { echo "Нужно: PROPERTY_ID [ONLY_PROJECTS=Y|N] [SHOW_CLOSED=Y|N] [CHECK_ACCESS=Y|N]\n"; exit(1); }
        $p = new CIBlockProperty();
        $ok = $p->Update((int)$pid, ['USER_TYPE_SETTINGS' => $kv($args)]);
        echo $ok ? "Настройки обновлены.\n" : "Ошибка: " . $p->LAST_ERROR . "\n";
        break;
    default:
        echo file_get_contents(__FILE__, false, null, 0, 1400) . "\n";
}
