<?php
// Проверка без портала: php tests/run_fill.php [файл_позиций.xlsx] [выходной.docx]
// Собирает служебную записку НИОКР из шаблона templates/sz_niokr.docx на данных из xlsx.
foreach (['positions/xlsxreader', 'positions/positionsparser', 'positions/money', 'positions/positionstable', 'document/templatefiller'] as $f)
{
	require __DIR__ . '/../lib/' . $f . '.php';
}

use Luggar\DocGen\Document\TemplateFiller;
use Luggar\DocGen\Positions\{PositionsParser, PositionsTable};

$xlsx = $argv[1] ?? '';
$out = $argv[2] ?? sys_get_temp_dir() . '/sz_test.docx';

$parsed = $xlsx !== '' ? PositionsParser::parseFile($xlsx) : PositionsParser::parseRows([
	1 => ['Позиция', 'Количество', 'Сумма с НДС'],
	2 => ['1ТБ Жесткий диск Seagate Barracuda ST1000DM014, SATA III, 3.5"', '1', '13990'],
	3 => ['Кабель без цены', '2', ''],
]);
fwrite(STDOUT, "positions={$parsed['count']} missing={$parsed['missing_sum']} total={$parsed['total']} errors=" . count($parsed['errors']) . "\n");
foreach ($parsed['errors'] as $e)
{
	fwrite(STDOUT, "  ! $e\n");
}

$labels = [
	'ГД_ФИО' => 'Петров П.П.',
	'Тема' => 'на закупку оборудования & «комплектующих» <тест>',
	'Текст' => "Прошу произвести закупку оборудования для оснащения рабочего места ведущего инженера-конструктора Иванова И.И.\nВторой абзац текста служебной записки.\n\nТретий абзац после пустой строки.",
	'МВЗ' => 'Отдел НИОКР',
	'Проект' => '------',
	'Направление_расходов' => 'Малоценное оборудование',
	'Срок_поставки' => '20.11.2026',
	'Итого' => PositionsTable::totalText($parsed['total']),
];
$tables = [
	['anchor' => '№', 'rows' => PositionsTable::wordRows($parsed['items'])],
	['anchor' => 'Должность', 'rows' => [
		['cells' => ['Должность' => 'Инициатор: Заместитель директора по НИОКР', 'ФИО' => 'А.Б. Иванов', 'Статус' => 'Согласовано 04.11.2026']],
		['cells' => ['Должность' => 'Руководитель инициатора: Директор по НИОКР', 'ФИО' => 'В.Г. Сидоров', 'Статус' => 'Согласовано 04.11.2026']],
		['cells' => ['Должность' => 'Финансовый директор', 'ФИО' => 'Д.Е. Кузнецов', 'Статус' => "Согласовано 04.11.2026\nКомментарий: ок"]],
		['cells' => ['Должность' => 'Генеральный директор', 'ФИО' => 'Ж.З. Петров', 'Статус' => 'Согласовано 05.11.2026']],
	]],
];

$res = TemplateFiller::fill(__DIR__ . '/../templates/sz_niokr.docx', $out, $labels, $tables);
fwrite(STDOUT, "replaced={$res['replaced']} unknown=" . json_encode($res['unknown'], JSON_UNESCAPED_UNICODE) . " out=$out\n");

// повторный прогон на пустых данных не должен падать
$res = TemplateFiller::fill(__DIR__ . '/../templates/sz_niokr.docx', $out . '.empty.docx', [], [
	['anchor' => '№', 'rows' => []], ['anchor' => 'Должность', 'rows' => []],
]);
fwrite(STDOUT, "empty ok, unknown=" . count($res['unknown']) . "\n");
