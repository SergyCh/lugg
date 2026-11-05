<?php
// Проверка без портала: php tests/run.php [число_согласующих] [выходной.docx]
require __DIR__ . '/../lib/approvalsheet/docxfiller.php';
// SheetBuilder использует Bitrix-классы только в build(); prepare() и разбор журнала работают без портала
require __DIR__ . '/../lib/approvalsheet/sheetbuilder.php';

use Luggar\DocGen\ApprovalSheet\{DocxFiller, SheetBuilder};

$n = (int)($argv[1] ?? 40);
$out = $argv[2] ?? sys_get_temp_dir() . '/sheet_test.docx';

$users = [1 => ['name' => 'Петров Пётр Петрович', 'position' => 'Директор по развитию']];
$ids = []; $log = [];
for ($i = 2; $i < 2 + $n; $i++)
{
	$users[$i] = ['name' => "Иванов-Сидоров{$i} Иван Иванович", 'position' => "Начальник отдела №{$i} & «управление» <тест>"];
	$ids[] = $i;
	if ($i % 3 !== 0)
	{
		$log[] = ['u' => $i, 'by' => $i % 7 === 0 ? 1 : $i, 'd' => 'approved', 't' => '29.10.2026 1' . ($i % 10) . ':05', 'c' => $i % 4 === 0 ? "Согласен,\nс замечанием" : ''];
	}
}
$log[] = ['u' => 3, 'd' => 'rework', 't' => '30.10.2026 09:00', 'c' => 'Нужна правка'];

$data = SheetBuilder::prepare([
	'log_json' => json_encode($log, JSON_UNESCAPED_UNICODE),
	'approvers' => $ids,
	'header_lines' => "Номер: 17/2026\nКонтрагент: ООО «Ромашка» & Ко\nПредмет договора: поставка <оборудования>\n\nСумма: 1 500 000,00",
	'doc_number' => '17/2026',
	'doc_date' => '2026-10-29 10:00:00',
	'initiator_id' => 1,
], $users);

DocxFiller::fill(__DIR__ . '/../templates/approval_sheet.docx', $out, $data['scalars'], $data['header'], $data['rows']);
echo "rows=" . count($data['rows']) . " title={$data['scalars']['title']} out=$out\n";

// пустые данные тоже не должны падать
DocxFiller::fill(__DIR__ . '/../templates/approval_sheet.docx', $out . '.empty.docx', [], [], []);
echo "empty ok\n";
