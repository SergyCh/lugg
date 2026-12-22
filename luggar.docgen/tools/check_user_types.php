<?php
/**
 * Диагностика пользовательских типов свойств модуля luggar.docgen
 * («Справочник (HL-блок)», «Проект Битрикс24»).
 *
 * Зачем: страница «Списки → Поля» (компонент bitrix:lists.fields) прогоняет через
 * htmlspecialcharsbx() каждый НЕмассивный элемент данных поля. В данные поля попадает
 * описание пользовательского типа (PROPERTY_USER_TYPE), поэтому Closure в описании
 * роняет страницу с ошибкой «Object of class Closure could not be converted to string».
 *
 * Скрипт показывает:
 *   1) какой файл класса реально загружен (Reflection) и есть ли в нём syncPresets();
 *   2) какие обработчики OnIBlockPropertyBuildList зарегистрированы;
 *   3) какие типы luggar_* отдаёт iblock и нет ли внутри описания Closure (с путём до ключа);
 *   4) какие свойства с типами luggar_* реально есть в базе и с какими настройками.
 *
 * Запуск из консоли (из корня сайта):
 *   php -f local/modules/luggar.docgen/tools/check_user_types.php
 * Либо вставить тело файла (без открывающего <?php) в
 *   Настройки → Инструменты → Командная PHP-строка (/bitrix/admin/php_command_line.php).
 */

if (PHP_SAPI === 'cli')
{
	$root = getenv('BITRIX_ROOT') ?: realpath(__DIR__ . '/../../../..');
	$_SERVER['DOCUMENT_ROOT'] = $root;
	define('NO_KEEP_STATISTIC', true);
	define('NOT_CHECK_PERMISSIONS', true);
	require $root . '/bitrix/modules/main/include/prolog_before.php';
}

use Bitrix\Main\Loader;
use Luggar\DocGen\Property\B24Project;
use Luggar\DocGen\Property\HlReference;

Loader::includeModule('iblock');
Loader::includeModule('luggar.docgen');

$out = static function (string $line = ''): void {
	echo $line, PHP_EOL;
};

/** Рекурсивно ищет Closure в массиве описания типа и возвращает пути до них. */
$scanClosures = static function ($value, string $path, array &$found) use (&$scanClosures): void {
	if ($value instanceof \Closure)
	{
		$found[] = $path;
		return;
	}
	if (is_array($value))
	{
		foreach ($value as $k => $v)
		{
			$scanClosures($v, $path . '[' . $k . ']', $found);
		}
	}
};

$out('=== 1. Загруженные файлы классов ===');
$out('версия модуля luggar.docgen: ' . (string)\Bitrix\Main\ModuleManager::getVersion('luggar.docgen'));
foreach ([HlReference::class, B24Project::class] as $class)
{
	if (!class_exists($class))
	{
		$out($class . ': КЛАСС НЕ НАЙДЕН');
		continue;
	}
	$ref = new ReflectionClass($class);
	$out($class);
	$out('    файл:     ' . $ref->getFileName());
	$out('    изменён:  ' . date('Y-m-d H:i:s', (int)@filemtime($ref->getFileName())));
	$out('    USER_TYPE: ' . $class::USER_TYPE);
	$out('    syncPresets(): ' . ($ref->hasMethod('syncPresets') ? 'есть' : 'НЕТ (tools/register_bp_types.php работать не будет)'));
}

$out();
$out('=== 2. Обработчики OnIBlockPropertyBuildList ===');
$handlers = GetModuleEvents('iblock', 'OnIBlockPropertyBuildList', true);
$out('всего: ' . count($handlers));
foreach ($handlers as $i => $event)
{
	$to = strtolower(trim((string)($event['TO_MODULE_ID'] ?? ''), '.'));
	$callback = $event['CALLBACK'] ?? null;
	$kind = 'строка';
	if ($callback instanceof \Closure)
	{
		$kind = 'CLOSURE (проблема!)';
	}
	elseif (is_array($callback))
	{
		$kind = 'массив [' . (is_object($callback[0] ?? null) ? get_class($callback[0]) : (string)($callback[0] ?? '')) . ', ' . (string)($callback[1] ?? '') . ']';
	}
	$out('#' . $i . ' модуль: ' . $to
		. '; класс: ' . (string)($event['TO_CLASS'] ?? '')
		. '; метод: ' . (string)($event['TO_METHOD'] ?? '')
		. '; TO_METHOD_ARG: ' . (isset($event['TO_METHOD_ARG']) ? json_encode($event['TO_METHOD_ARG'], JSON_UNESCAPED_UNICODE) : '—')
		. '; callback: ' . $kind);
}

$out();
$out('=== 3. Типы luggar_* и поиск Closure в описании ===');
$types = CIBlockProperty::GetUserType();
$luggarTypes = 0;
$problems = 0;
foreach ($types as $userType => $description)
{
	if (strpos((string)$userType, 'luggar_') !== 0)
	{
		continue;
	}
	$luggarTypes++;
	$found = [];
	$scanClosures($description, 'description', $found);
	$out('тип ' . $userType . ': ' . (string)($description['DESCRIPTION'] ?? '')
		. '; PROPERTY_TYPE=' . (string)($description['PROPERTY_TYPE'] ?? ''));
	if ($found)
	{
		$problems++;
		foreach ($found as $path)
		{
			$out('    CLOSURE: ' . $path);
		}
	}
	else
	{
		$out('    замыканий нет — для lists.fields безопасно');
	}
}
if ($luggarTypes === 0)
{
	$out('типы luggar_* не зарегистрированы (запустите tools/hlreference_cli.php register)');
}

$out();
$out('=== 4. Свойства luggar_* в базе ===');
$res = CIBlockProperty::GetList(['IBLOCK_ID' => 'ASC', 'ID' => 'ASC'], ['%USER_TYPE' => 'luggar_%']);
$rows = 0;
while ($row = $res->Fetch())
{
	$rows++;
	$settings = $row['USER_TYPE_SETTINGS'];
	if (is_string($settings))
	{
		$settings = @unserialize($settings, ['allowed_classes' => false]);
	}
	$out('IBLOCK_ID=' . (int)$row['IBLOCK_ID']
		. ' PROPERTY_ID=' . (int)$row['ID']
		. ' CODE=' . (string)$row['CODE']
		. ' MULTIPLE=' . (string)$row['MULTIPLE']
		. ' USER_TYPE=' . (string)$row['USER_TYPE']
		. ' settings=' . json_encode($settings, JSON_UNESCAPED_UNICODE));
}
if ($rows === 0)
{
	$out('свойств с типами luggar_* нет');
}

$out();
$out('=== Итог ===');
$out($problems > 0
	? 'НАЙДЕНЫ замыкания в описании типов: ' . $problems . '. Замените их на [Класс::class, \'метод\'] — иначе lists.fields падает.'
	: 'Замыканий в описании типов нет. Если ошибка повторяется, проверьте файл и версию модуля на портале (п.1) и сбросьте кеш.');
