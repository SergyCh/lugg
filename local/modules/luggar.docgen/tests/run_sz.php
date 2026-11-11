<?php
// Проверка без портала: php tests/run_sz.php [позиции.xlsx] [out.docx]
// Полная цепочка СЗ: xlsx -> позиции -> SzBuilder::prepare() (метки, журнал, роли) -> шаблон Word.
foreach (['positions/xlsxreader', 'positions/positionsparser', 'positions/money', 'positions/positionstable', 'document/templatefiller', 'approvalsheet/sheetbuilder', 'document/szbuilder'] as $f)
{
	require __DIR__ . '/../lib/' . $f . '.php';
}

use Luggar\DocGen\Document\{SzBuilder, TemplateFiller};
use Luggar\DocGen\Positions\PositionsParser;

$p = ($argv[1] ?? '') !== '' ? PositionsParser::parseFile($argv[1]) : PositionsParser::parseRows([
	1 => ['Позиция', 'Количество', 'Сумма с НДС'], 2 => ['Диск', '1', '13990'], 3 => ['Кабель', '2', ''],
]);
$out = $argv[2] ?? sys_get_temp_dir() . '/sz_chain.docx';
$tpl = __DIR__ . '/../templates/sz_niokr.docx';

$users = [
	1 => ['name' => 'Иванов Алексей Борисович', 'position' => 'Заместитель директора по НИОКР'],
	2 => ['name' => 'Сидоров Василий Геннадьевич', 'position' => 'Директор по НИОКР'],
	3 => ['name' => 'Кузнецов Дмитрий Евгеньевич', 'position' => 'Финансовый директор'],
	4 => ['name' => 'Петров Жан Зиновьевич', 'position' => 'Генеральный директор'],
	5 => ['name' => 'Орлова Мария Ивановна', 'position' => 'Главный инженер'],
	6 => ['name' => 'Белов Игорь Павлович', 'position' => 'Начальник отдела закупок'],
];
$log = json_encode([
	['u' => 2, 'by' => 2, 'd' => 'approved', 't' => '2026-11-04 10:00:00', 'c' => ''],
	['u' => 3, 'by' => 3, 'd' => 'approved', 't' => '04.11.2026 12:00:00', 'c' => 'ок'],
	['u' => 4, 'by' => 4, 'd' => 'approved', 't' => '2026-11-05 09:00:00', 'c' => ''],
]);
$labels = "ГД_ФИО=user_4\nТекст=Прошу закупить.\nА=Б внутри текста\n\nВторой абзац.\nМВЗ=Отдел НИОКР\nПроект=\nНаправление_расходов=Малоценное оборудование\nСрок_поставки=20.11.2026 00:00:00\nНеизвестная=1";

$in = [
	'labels_text' => $labels, 'items' => $p['items'], 'total' => $p['total'], 'log_json' => $log,
	'extra_approvers' => [5, 6],
	'extra_log_json' => json_encode([
		['u' => 5, 'by' => 5, 'd' => 'approved', 't' => '2026-11-03 15:00:00', 'c' => ''],
		['u' => 6, 'by' => 6, 'd' => 'approved', 't' => '2026-11-03 16:30:00', 'c' => 'нет возражений'],
	]),
	'approvers' => [2, 3, 4], 'roles' => "Руководитель инициатора\nФинансовый директор\nГенеральный директор",
	'initiator_id' => 1, 'doc_date' => '2026-11-03', 'no_sheet' => (bool)getenv('NO_SHEET'),
];
$d = SzBuilder::prepare($in, $tpl, $users);
echo 'labels: ' . implode(', ', array_keys($d['labels'])) . "\n";
echo 'Текст=' . json_encode($d['labels']['Текст'], JSON_UNESCAPED_UNICODE) . "\n";
foreach ($d['tables'][1]['rows'] as $r)
{
	echo '  ' . json_encode($r['cells'], JSON_UNESCAPED_UNICODE) . "\n";
}
$res = TemplateFiller::fill($tpl, $out, $d['labels'], $d['tables']);
echo "replaced={$res['replaced']} unknown=" . json_encode($res['unknown'], JSON_UNESCAPED_UNICODE) . " out=$out\n";
