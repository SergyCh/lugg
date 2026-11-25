<?php
define('NOT_CHECK_PERMISSIONS', true);
require $_SERVER['DOCUMENT_ROOT'].'/bitrix/modules/main/include/prolog_before.php';
\Bitrix\Main\Loader::includeModule('luggar.docgen');
echo 'GD: ', extension_loaded('gd') ? 'да' : 'НЕТ', "<br>";
echo 'Классы: ', class_exists(\Luggar\DocGen\Document\DocxQrStamp::class) ? 'да' : 'НЕТ', "<br>";
$tpl = $_SERVER['DOCUMENT_ROOT'] . getLocalPath('modules/luggar.docgen') . '/templates/sz_niokr.docx';
$tmp = sys_get_temp_dir() . '/qrtest.docx';
copy($tpl, $tmp);
try {
  echo 'Колонтитулов с QR: ', \Luggar\DocGen\Document\DocxQrStamp::stamp($tmp, 'LGR1|test.123456|SZ');
} catch (\Throwable $e) { echo 'Ошибка: ', $e->getMessage(); }