<?php
// Запуск: /bitrix/admin/php_command_line.php
// Регистрирует типы S:luggar_hl_<code> для бизнес-процессов. Повторный запуск безопасен.
// HL_NAME — поле NAME HL-блока (Настройки → Highload-блоки), не TABLE_NAME.

use Bitrix\Main\Loader;

Loader::includeModule('luggar.docgen');

$presets = [
    'projects' => [
        'TITLE'        => 'Проекты',
        'HL_NAME'      => 'Projects',     // заменить на реальное имя
        'VALUE_FIELD'  => 'ID',
        'NAME_FIELD'   => 'UF_NAME',
        'ACTIVE_FIELD' => '',             // например UF_ACTIVE
        'SORT_FIELD'   => '',             // например UF_SORT
    ],
    'payaccounts' => [
        'TITLE'        => 'Счета',
        'HL_NAME'      => 'BankAccount',  // заменить на реальное имя
        'VALUE_FIELD'  => 'ID',
        'NAME_FIELD'   => 'UF_NAME',
    ],
];

$log = \Luggar\DocGen\Property\HlReference::syncPresets($presets);

// Пресеты, у которых не нашёлся HL-блок, отбрасываются — проверяем:
$ok = array_keys(\Luggar\DocGen\Property\HlReference::getPresets());
foreach (array_diff(array_keys($presets), $ok) as $bad) {
    $log[] = '? ' . $bad . ': HL-блок с таким NAME не найден, тип не зарегистрирован';
}

echo implode("\n", $log), "\n";
