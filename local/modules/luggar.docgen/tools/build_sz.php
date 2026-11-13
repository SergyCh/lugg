<?php
/**
 * Генератор шаблона БП «СЗ НИОКР», часть 1: проверки, позиции из xlsx, последовательное согласование,
 * доработка, итоговый Word. Формат .bpt: обычный serialize() (как в «Согласование v6.bpt»).
 *
 * Запуск (без портала):
 *   DISK_FOLDER=72785 FD_VAR=Financial_Director GD_VAR=General_Director php tools/build_sz.php [выход.bpt]
 *
 * Настройки через переменные окружения:
 *   DISK_FOLDER  ID папки Диска для итогового Word (обязательно)
 *   FD_VAR, GD_VAR  коды глобальных переменных «Финансовый директор» и «Генеральный директор» (тип «Пользователь»)
 *   TEMPLATE_PATH  необязательно: путь к другому шаблону .docx
 *   RESERVE_USER  кто согласует вместо руководителя инициатора, если у него нет руководителя (user_12 или {=GlobalVar:Код}); по умолчанию ФД
 *
 * Что проверить после импорта в сохранённый пустой шаблон списка «Служебные записки НИОКР» — см. README, раздел «Шаблон БП».
 */

// ---------------------------------------------------------------- параметры

$cfg = [
	'folder' => (string)(getenv('DISK_FOLDER') ?: ''),
	'fd' => (string)(getenv('FD_VAR') ?: 'Financial_Director'),
	'gd' => (string)(getenv('GD_VAR') ?: 'General_Director'),
	'template' => (string)(getenv('TEMPLATE_PATH') ?: ''),
	'reserve' => (string)(getenv('RESERVE_USER') ?: ''),
	'group' => (string)(getenv('MANAGER_GROUP') ?: '26'),
	'gdcase' => (string)(getenv('GD_CASE') ?: 'дат'), // падеж ФИО генерального директора в шапке (им, род, дат, вин, тв, пр)
];
// резерв для «руководитель инициатора», если руководителя нет: по умолчанию финансовый директор
if ($cfg['reserve'] === '')
{
	$cfg['reserve'] = '{=GlobalVar:' . $cfg['fd'] . '}';
}
$out = $argv[1] ?? 'sz_niokr_part1.bpt';
if ($cfg['folder'] === '' || !ctype_digit($cfg['folder']))
{
	fwrite(STDERR, "Не задан DISK_FOLDER (ID папки Диска для итогового Word)\n");
	exit(1);
}

// ---------------------------------------------------------------- построитель

$counter = 0;
function nm(): string
{
	global $counter;
	$counter++;

	return sprintf('A%d_%d_%d_%d', 10000 + $counter * 37, ($counter * 7919) % 99991, ($counter * 104729) % 99991, ($counter * 1299709) % 9973);
}

function act(string $type, string $title, array $props = [], array $children = [], ?string &$name = null): array
{
	$name = nm();
	$props = $props + ['Title' => $title, 'EditorComment' => ''];

	return [
		'Type' => $type, 'Name' => $name, 'Activated' => 'Y', 'Node' => null,
		'Properties' => $props, 'Children' => $children,
	];
}

function seq(string $title, array $children): array
{
	$a = act('SequenceActivity', $title, [], $children);
	unset($a['Properties']['EditorComment']); // как в экспорте портала

	return $a;
}

function setField(string $title, array $values): array
{
	return act('SetFieldActivity', $title, ['FieldValue' => $values, 'MergeMultipleFields' => 'N']);
}

function setVar(string $title, array $values): array
{
	return act('SetVariableActivity', $title, ['VariableValue' => $values]);
}

/** @param array<int,array> $branches из branch() */
function ifElse(string $title, array $branches): array
{
	return act('IfElseActivity', $title, ['_DesMinimized' => 'N'], $branches);
}

function branchField(string $title, string $field, string $op, array $children): array
{
	return act('IfElseBranchActivity', $title, ['fieldcondition' => [[$field, $op, '', '0']]], $children);
}

function branchMixed(string $title, string $object, string $field, string $op, string $value, array $children): array
{
	return act('IfElseBranchActivity', $title, ['mixedcondition' => [[
		'object' => $object, 'field' => $field, 'operator' => $op, 'value' => $value, 'joiner' => '0',
	]]], $children);
}

function branchElse(string $title, array $children = []): array
{
	return act('IfElseBranchActivity', $title, ['truecondition' => '1'], $children);
}

function terminate(string $state): array
{
	return act('TerminateActivity', 'Прерывание', ['StateTitle' => $state, 'KillWorkflow' => 'N', 'TerminateType' => 'current']);
}


/** Проверка состава согласующих после автоопределения: пустой состав — остановка с понятной причиной и записью в историю. */
function branchGuard(): array
{
	global $HIST, $NOW;

	return ifElse('Согласующие определены?', [
		branchField('Нет — состав пуст', 'PROPERTY_OSNOVNYE_SOGLASUYUSHCHIE', 'empty', [
			setField('Ошибка: нет согласующих', [
				'PROPERTY_STATUS' => 'Ошибка: не определены согласующие',
				'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — ОШИБКА: не удалось определить согласующих (руководитель инициатора, финансовый директор). Проверьте группу руководителей и глобальную переменную финансового директора.',
			]),
			terminate('ОШИБКА: не определены согласующие'),
		]),
		branchElse('Да — записать состав в историю', [
			setField('Состав согласующих в историю', [
				'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — состав согласующих: {=Document:PROPERTY_OSNOVNYE_SOGLASUYUSHCHIE > user,friendly}',
			]),
		]),
	]);
}

$NOW = '{=System:NowLocal}';
$HIST = '{=Document:PROPERTY_ISTORIYA}';

// ---------------------------------------------------------------- проверки при старте

$required = [
	['NAME', 'Тема'],
	['PROPERTY_TEKST', 'Текст СЗ'],
	['PROPERTY_POZICII_FAYL', 'Файл позиций (xlsx)'],
	['PROPERTY_MVZ_LIST', 'МВЗ'],
	['PROPERTY_NAPRAVLENIE_RASKHODOV_LIST', 'Направление расходов'],
	['PROPERTY_SROK_POSTAVKI', 'Срок поставки'],
];
// по одному простому условию на поле: названия незаполненных копятся в переменной Missing
$fieldChecks = [setVar('Сброс списка незаполненных', ['Missing' => ''])];
foreach ($required as [$code, $label])
{
	$fieldChecks[] = ifElse('Заполнено: ' . $label . '?', [
		branchField('Не заполнено', $code, 'empty', [
			setVar('Запомнить: ' . $label, ['Missing' => '{=Variable:Missing}' . $label . '; ']),
		]),
		branchElse('Заполнено'),
	]);
}

$start = setField('Старт: статус, номер, очистка служебных полей', [
	'PROPERTY_STATUS' => 'На согласовании',
	'PROPERTY_NOMER' => 'СЗ-{=Document:ID}',
	'PROPERTY_SOGLASOVALI' => '',
	'PROPERTY_OZHIDAET' => '',
	'PROPERTY_PROGRESS' => '',
	'PROPERTY_MARSHRUT_BP' => '',
	'PROPERTY_ZHURNAL' => '',
	'PROPERTY_DOP_SOGLASOVALI' => '',
	'PROPERTY_DOP_OZHIDAET' => '',
	'PROPERTY_DOP_ZHURNAL' => '',
	'PROPERTY_OTMENA' => '',
	'PROPERTY_SBROS' => '',
	'PROPERTY_PRICHINA_OTKAZA' => '',
	'PROPERTY_ISTORIYA' => $NOW . ' — процесс запущен, инициатор: {=Document:CREATED_BY > user,friendly}',
]);

// ---------------------------------------------------------------- цикл согласования

// 1. позиции из xlsx
$posName = null;
$positions = act('LuggarPositionsXlsx', 'Прочитать позиции из xlsx', ['File' => '{=Document:PROPERTY_POZICII_FAYL}'], [], $posName);

$savePositions = setField('Позиции: записать в карточку', [
	'PROPERTY_POZICII_JSON' => '{=' . $posName . ':ItemsJson}',
	'PROPERTY_POZICII_KOL' => '{=' . $posName . ':Count}',
	'PROPERTY_POZICII_ITOGO' => '{=' . $posName . ':Total}',
	'PROPERTY_POZICII_BEZ_SUMMY' => '{=' . $posName . ':MissingSum}',
	'PROPERTY_TABLICA_POZICIY' => '{=' . $posName . ':Html}',
	'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — позиции прочитаны: {=' . $posName . ':Count}, без суммы: {=' . $posName . ':MissingSum}',
]);

// 2. состав согласующих (один раз; правки инициатора при доработке сохраняются)
// Руководитель инициатора: поднимаемся по цепочке руководителей до первого из группы
// «БП:Руководители 1 уровня» (MANAGER_GROUP, по умолчанию 26)
$bossName = null;
$boss = act('LuggarFindManager', 'Найти руководителя инициатора из группы', [
	'User' => '{=Document:CREATED_BY}',
	'GroupId' => $cfg['group'],
	'MaxLevels' => 10,
], [], $bossName);

$setApproversStep = seq('Основные согласующие: руководитель → ФД', [
		$boss,
		ifElse('Руководитель из группы найден?', [
			branchMixed('Нет — резервный пользователь', $bossName, 'Found', '!=', 'Y', [
				setField('Состав: резерв → ФД', [
					'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — руководитель из группы не найден (' . '{=' . $bossName . ':ErrorText}' . ' {=' . $bossName . ':Path}), подставлен резервный пользователь',
					'PROPERTY_OSNOVNYE_SOGLASUYUSHCHIE' => [
						$cfg['reserve'],
						'{=GlobalVar:' . $cfg['fd'] . '}',
					],
				]),
			]),
			branchElse('Да', [
				setField('Состав: руководитель → ФД', [
					'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — руководитель инициатора найден (уровень {=' . $bossName . ':Level}): {=' . $bossName . ':ManagerId > user,friendly}',
					'PROPERTY_OSNOVNYE_SOGLASUYUSHCHIE' => [
						'{=' . $bossName . ':ManagerId}',
						'{=GlobalVar:' . $cfg['fd'] . '}',
					],
				]),
			]),
		]),
]);

$setApprovers = seq('Состав согласующих', [
	$setApproversStep,
	branchGuard(),
]);

$labels = implode("\n", [
	'ГД_ФИО={=GlobalVar:' . $cfg['gd'] . '}' . ($cfg['gdcase'] !== 'им' ? ':' . $cfg['gdcase'] : ''),
	'Номер={=Document:PROPERTY_NOMER}',
	'Текст={=Document:PROPERTY_TEKST}',
	'МВЗ={=Document:PROPERTY_MVZ_LIST}',
	'Проект={=Document:PROPERTY_PROEKT}',
	'Направление_расходов={=Document:PROPERTY_NAPRAVLENIE_RASKHODOV_LIST}',
	'Срок_поставки={=Document:PROPERTY_SROK_POSTAVKI}',
]);

// документ на согласование: Word без листа согласования, формируется до выдачи заданий
$draftName = null;
$draft = act('LuggarSzNword', 'Документ на согласование (PDF без листа согласования)', [
	'TemplatePath' => $cfg['template'],
	'LabelsText' => $labels,
	'ItemsJson' => '{=Document:PROPERTY_POZICII_JSON}',
	'ApproversField' => 'PROPERTY_OSNOVNYE_SOGLASUYUSHCHIE',
	'LogField' => 'PROPERTY_ZHURNAL',
	'ExtraApproversField' => 'PROPERTY_SOGLASUYUSHCHIE',
	'ExtraLogField' => 'PROPERTY_DOP_ZHURNAL',
	'InitiatorField' => '',
	'RolesText' => '',
	'DocDate' => '{=Variable:SubmitDate}',
	'DiskFolderId' => $cfg['folder'],
	'FileNameText' => 'Служебная записка {=Document:PROPERTY_NOMER} (на согласование)',
	'NoSheet' => 'Y',
	'OutputFormat' => 'pdf',
], [], $draftName);
$draftDetailName = null;
$draftDetail = act('DiskDetailActivity', 'Документ на согласование: информация', ['SourceId' => '{=' . $draftName . ':ObjectId}'], [], $draftDetailName);
$draftStep = seq('Документ на согласование', [
	$draft,
	ifElse('Документ на согласование создан?', [
		branchMixed('Да', $draftName, 'ObjectId', '>', '0', [
			setField('Документ на согласование: записать', [
				'PROPERTY_DOKUMENT_NA_SOGLASOVANIE' => ['{=' . $draftName . ':ObjectId}'],
				'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — сформирован документ на согласование (без листа согласования) {=' . $draftName . ':Warning}',
			]),
			$draftDetail,
		]),
		branchElse('Нет — не удалось сформировать', [
			setField('Документ на согласование: ошибка', [
				'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — ВНИМАНИЕ: документ на согласование не сформирован: {=' . $draftName . ':ErrorText}',
			]),
		]),
	]),
]);


// проверка документа инициатором перед согласованием (на каждом круге, в т.ч. после доработки)
$reviewName = null;
$review = act('RequestInformationOptionalActivity', 'Проверка документа инициатором', [
	'Users' => ['{=Document:CREATED_BY}'],
	'Name' => 'Проверьте служебную записку {=Document:PROPERTY_NOMER} перед согласованием',
	'Description' => "[b]{=Document:PROPERTY_NOMER}[/b] {=Document:NAME}\n\n[b]Документ:[/b] {=" . $draftDetailName . ":Name} [url={=" . $draftDetailName . ":DownloadUrl}]Скачать[/url]\n{=" . $draftName . ":ErrorText}\n\nПроверьте документ.\n• Всё верно — выберите «Отправить на согласование» и нажмите «Подтвердить».\n• Нужны правки — сначала исправьте поля в записи (или загрузите новый файл позиций ниже), затем выберите «Сформировать заново» и нажмите «Подтвердить». Документ сформируется по новым данным, и это задание придёт снова.\n• Записка не нужна — нажмите «Отменить записку».\n\n[url={=Constant:XlsxTemplateUrl}]Шаблон файла позиций (xlsx)[/url]",
	'TaskButtonMessage' => 'Подтвердить',
	'ShowComment' => 'N',
	'CommentRequired' => 'N',
	'CommentLabelMessage' => 'Комментарий',
	'SetStatusMessage' => 'Y',
	'StatusMessage' => 'Проверка документа инициатором',
	'TimeoutDuration' => '',
	'TimeoutDurationType' => 's',
	'AccessControl' => 'N',
	'DelegationType' => '0',
	'RequestedInformation' => [
		[
			// имя поля совпадает с переменной шаблона InitDecision: значение сохраняется в переменную
			'Title' => 'Решение', 'Name' => 'InitDecision', 'Description' => '',
			'Type' => 'select', 'Required' => '1', 'Multiple' => '0',
			'Options' => ['send' => 'Отправить на согласование', 'regen' => 'Сформировать заново'],
			'Default' => 'send',
		],
		[
			'Title' => 'Новый файл позиций (xlsx), если нужен', 'Name' => 'NewFile', 'Description' => 'Заменит файл позиций в записи; используйте вместе с «Сформировать заново»',
			'Type' => 'file', 'Required' => '0', 'Multiple' => '0',
		],
	],
	'OverdueDate' => '',
	'CancelType' => 'any',
	'TaskButtonCancelMessage' => 'Отменить записку',
	'SaveVariables' => 'N',
], [
	seq('Подтверждено', [
		ifElse('Загружен новый файл?', [
			branchMixed('Да — заменить файл позиций', 'Variable', 'NewFile', '!empty', '', [
				setField('Файл позиций из проверки', [
					'PROPERTY_POZICII_FAYL' => '{=Variable:NewFile}',
					'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — инициатор загрузил новый файл позиций при проверке документа',
				]),
				setVar('Сброс файла из задания', ['NewFile' => '']),
				setVar('Новый файл: формируем заново', ['InitDecision' => 'regen']),
			]),
			branchElse('Нет'),
		]),
		ifElse('Решение инициатора', [
			branchMixed('Сформировать заново', 'Variable', 'InitDecision', '=', 'regen', [
				setField('Статус «Формируется заново»', [
					'PROPERTY_STATUS' => 'Черновик: формируется заново',
					'PROPERTY_DOKUMENT_NA_SOGLASOVANIE' => '',
					'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — инициатор отправил документ на повторное формирование',
				]),
			]),
			branchElse('Отправить на согласование', [
				setField('Документ проверен', [
					'PROPERTY_STATUS' => 'На согласовании',
					'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — инициатор проверил документ и отправил на согласование',
				]),
				setVar('Документ проверен инициатором', ['ReviewOk' => 'Y']),
			]),
		]),
	]),
	seq('Отменено инициатором', [
		setField('Статус «Отменена инициатором»', [
			'PROPERTY_STATUS' => 'Отменена инициатором',
			'PROPERTY_DATA_ZAVERSHENIYA' => $NOW,
			'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — инициатор отменил записку при проверке документа',
		]),
		setVar('Выход из цикла', ['Finish' => 'Y', 'CancelFlag' => 'Y']),
	]),
], $reviewName);

$reviewStep = seq('Проверка документа инициатором', [
	setVar('Проверка: по умолчанию не пройдена', ['ReviewOk' => 'N', 'InitDecision' => 'send']),
	$review,
]);

// 3. согласование
$apprName = null;

$reworkRequestFn = fn () => act('RequestInformationOptionalActivity', 'Доработка инициатором', [
	'Users' => ['{=Document:CREATED_BY}'],
	'Name' => 'Согласование возвращено на доработку',
	'Description' => "[B]{=Document:PROPERTY_NOMER}[/B] {=Document:NAME}\nПричина: {=Document:PROPERTY_PRICHINA_OTKAZA}\nХод согласования:\n{=Document:PROPERTY_ISTORIYA}\n\nОтредактируйте запись и файл позиций и нажмите «Отправить повторно».\n\nЕсли согласовавшие тоже должны согласовать заново, отметьте в записи «Сбросить голоса при доработке».",
	'TaskButtonMessage' => 'Отправить повторно',
	'ShowComment' => 'N',
	'CommentRequired' => 'N',
	'CommentLabelMessage' => 'Комментарий',
	'SetStatusMessage' => 'Y',
	'StatusMessage' => 'Доработка инициатором',
	'TimeoutDuration' => '',
	'TimeoutDurationType' => 's',
	'AccessControl' => 'N',
	'DelegationType' => '2',
	'RequestedInformation' => [[
		'Title' => 'Комментарий инициатора', 'Name' => 'InitComment', 'Description' => '',
		'Type' => 'string', 'Required' => '0', 'Multiple' => '0',
	]],
	'OverdueDate' => '',
	'CancelType' => 'any',
	'TaskButtonCancelMessage' => 'Отменить процесс',
	'SaveVariables' => 'N',
], [
	seq('Отправлено повторно', [
		setVar('Сброс файла из задания', ['NewFile' => '']),
		ifElse('Сбросить голоса всех?', [
			branchField('Да — согласовывают заново все', 'PROPERTY_SBROS', '!empty', [
				setField('Сброс голосов', [
					'PROPERTY_SOGLASOVALI' => '',
					'PROPERTY_DOP_SOGLASOVALI' => '',
					'PROPERTY_SBROS' => '',
					'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — при доработке сброшены голоса всех согласующих',
				]),
			]),
			branchElse('Нет — сохраняем тех, кто согласовал', [
				setField('Сохраняем согласовавших', [
					'PROPERTY_SBROS' => '',
					'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — доработка: голоса согласовавших сохранены',
				]),
			]),
		]),
		setField('Новый круг', [
			'PROPERTY_STATUS' => 'На согласовании',
			'PROPERTY_OZHIDAET' => '',
			'PROPERTY_DOP_OZHIDAET' => '',
			'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — инициатор отправил повторно, новый круг для не согласовавших',
		]),
	]),
	seq('Отменено инициатором', [
		setField('Статус «Завершена досрочно»', [
			'PROPERTY_STATUS' => 'Завершена досрочно',
			'PROPERTY_OZHIDAET' => '',
			'PROPERTY_DATA_ZAVERSHENIYA' => $NOW,
			'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — инициатор отменил процесс',
		]),
		setVar('Выход из цикла', ['Finish' => 'Y', 'CancelFlag' => 'Y']),
	]),
]);

$approvalOnApproved = seq('Согласовано', [
	setField('Статус «Согласовано»', [
		'PROPERTY_STATUS' => 'Согласовано',
		'PROPERTY_OZHIDAET' => '',
		'PROPERTY_PROGRESS' => 'Все согласовали',
		'PROPERTY_DATA_ZAVERSHENIYA' => $NOW,
		'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — согласование завершено',
	]),
	setVar('Выход из цикла', ['Finish' => 'Y']),
]);

$approvalOnRework = seq('Отправлено на доработку', [
	ifElse('Завершить досрочно?', [
		branchField('Да — отмечено «Завершить досрочно»', 'PROPERTY_OTMENA', '!empty', [
			setField('Статус «Завершена досрочно»', [
				'PROPERTY_STATUS' => 'Завершена досрочно',
				'PROPERTY_OZHIDAET' => '',
				'PROPERTY_DATA_ZAVERSHENIYA' => $NOW,
				'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — согласование завершено досрочно',
			]),
			setVar('Выход из цикла', ['Finish' => 'Y', 'CancelFlag' => 'Y']),
		]),
		branchElse('Нет — обычная доработка', [
			setField('Статус «На доработке»', [
				'PROPERTY_STATUS' => 'На доработке',
				'PROPERTY_OZHIDAET' => '',
				'PROPERTY_PRICHINA_OTKAZA' => '{=__APPR__:LastApproverComment}', // имя активности подставляется ниже
				'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — возвращено на доработку',
			]),
			$reworkRequestFn(),
		]),
	]),
]);

$approval = act('DynamicApproveActivity', 'Согласование (динамический состав)', [
	'ApproversField' => 'PROPERTY_OSNOVNYE_SOGLASUYUSHCHIE',
	'Name' => 'Согласуйте служебную записку {=Document:PROPERTY_NOMER}: {=Document:NAME}',
	'Description' => "[b]Согласование {=Document:PROPERTY_NOMER}[/b]\n[b]{=Document:NAME}[/b]\nИнициатор: {=Document:CREATED_BY > user,friendly}\nМВЗ: {=Document:PROPERTY_MVZ_LIST > printable}; направление расходов: {=Document:PROPERTY_NAPRAVLENIE_RASKHODOV_LIST > printable}\nПозиций: {=Document:PROPERTY_POZICII_KOL}, итого: {=Document:PROPERTY_POZICII_ITOGO}, без суммы: {=Document:PROPERTY_POZICII_BEZ_SUMMY}\n\n{=Document:PROPERTY_TEKST}\n\n[b]Позиции:[/b]\n{=' . $posName . ':Bb}\n\n[b]Документ на согласование:[/b] {=' . $draftDetailName . ':Name} [url={=' . $draftDetailName . ':DownloadUrl}]Скачать[/url]\n\nОткройте запись, если нужен файл или вложения. Отказ без комментария невозможен.",
	'TaskButton1Message' => 'Согласовать',
	'TaskButton2Message' => 'Отправить на доработку',
	'CommentLabelMessage' => 'Комментарий',
	'ShowComment' => 'Y',
	'CommentRequired' => 'YR',
	'Sequential' => 'Y',
	'TailUsers' => '{=GlobalVar:' . $cfg['fd'] . '}', // финдиректор всегда в конце очереди
	'ReminderDays' => '3',
	'DelegationType' => '0',
	'PendingField' => 'PROPERTY_OZHIDAET',
	'DoneField' => 'PROPERTY_SOGLASOVALI',
	'HistoryField' => 'PROPERTY_ISTORIYA',
	'RouteField' => 'PROPERTY_MARSHRUT_BP',
	'CancelField' => 'PROPERTY_OTMENA',
	'ResetField' => 'PROPERTY_SBROS',
	'LogField' => 'PROPERTY_ZHURNAL',
], [$approvalOnApproved, $approvalOnRework], $apprName);
if ((string)getenv('APPROVE_OFF') === '1')
{
	$approval['Activated'] = 'N'; // (доп. этап тоже)
	$approvalDop['Activated'] = 'N'; // тест без рассылки заданий согласующим
}

// ---------------------------------------------------------------- дополнительные согласующие (параллельно, до руководителя)

$apprDopName = null;
$approvalDopOnApproved = seq('Дополнительные согласующие согласовали', [
	setField('Доп. согласующие: итог', [
		'PROPERTY_DOP_OZHIDAET' => '',
		'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — дополнительные согласующие согласовали, далее руководитель и финдиректор',
	]),
	setVar('Доп. этап пройден', ['DopOk' => 'Y']),
]);

$approvalDopOnRework = seq('Дополнительные согласующие: на доработку', [
	ifElse('Завершить досрочно?', [
		branchField('Да — отмечено «Завершить досрочно»', 'PROPERTY_OTMENA', '!empty', [
			setField('Статус «Завершена досрочно»', [
				'PROPERTY_STATUS' => 'Завершена досрочно',
				'PROPERTY_DOP_OZHIDAET' => '',
				'PROPERTY_DATA_ZAVERSHENIYA' => $NOW,
				'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — согласование завершено досрочно',
			]),
			setVar('Выход из цикла', ['Finish' => 'Y', 'CancelFlag' => 'Y']),
		]),
		branchElse('Нет — обычная доработка', [
			setField('Статус «На доработке»', [
				'PROPERTY_STATUS' => 'На доработке',
				'PROPERTY_DOP_OZHIDAET' => '',
			]),
			setField('Причина отказа доп. согласующего', [
				'PROPERTY_PRICHINA_OTKAZA' => '{=__APPRDOP__:LastApproverComment}',
				'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — возвращено на доработку дополнительным согласующим',
			]),
			$reworkRequestFn(),
		]),
	]),
]);

$approvalDop = act('DynamicApproveActivity', 'Согласование дополнительными согласующими (параллельно)', [
	'ApproversField' => 'PROPERTY_SOGLASUYUSHCHIE',
	'Name' => 'Согласуйте служебную записку {=Document:PROPERTY_NOMER}: {=Document:NAME}',
	'Description' => $approval['Properties']['Description'],
	'TaskButton1Message' => 'Согласовать',
	'TaskButton2Message' => 'Отправить на доработку',
	'CommentLabelMessage' => 'Комментарий',
	'ShowComment' => 'Y',
	'CommentRequired' => 'YR',
	'Sequential' => 'N',
	'ReminderDays' => '3',
	'DelegationType' => '0',
	'PendingField' => 'PROPERTY_DOP_OZHIDAET',
	'DoneField' => 'PROPERTY_DOP_SOGLASOVALI',
	'HistoryField' => 'PROPERTY_ISTORIYA',
	'RouteField' => 'PROPERTY_MARSHRUT_BP',
	'CancelField' => 'PROPERTY_OTMENA',
	'ResetField' => 'PROPERTY_SBROS',
	'LogField' => 'PROPERTY_DOP_ZHURNAL',
], [$approvalDopOnApproved, $approvalDopOnRework], $apprDopName);

// дополнительные согласующие (если указаны), затем основная цепочка, если доп. этап пройден
$approvalStage = seq('Согласование: доп. согласующие, затем руководитель → ФД', [
	setVar('Доп. этап по умолчанию пройден', ['DopOk' => 'Y']),
	ifElse('Есть дополнительные согласующие?', [
		branchField('Да', 'PROPERTY_SOGLASUYUSHCHIE', '!empty', [
			setVar('Доп. этап не пройден', ['DopOk' => 'N']),
			setField('Доп. согласующие: старт', [
				'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — дополнительные согласующие (параллельно): {=Document:PROPERTY_SOGLASUYUSHCHIE > user,friendly}',
			]),
			$approvalDop,
		]),
		branchElse('Нет'),
	]),
	ifElse('Доп. этап пройден?', [
		branchMixed('Да — согласует руководитель, ФД', 'Variable', 'DopOk', '=', 'Y', [$approval]),
		branchElse('Нет — доработка или отмена, новый круг'),
	]),
]);


// подстановка реального имени активности запроса вместо __REQ__ (ссылки на её поля внутри её же веток)
$replaceReq = function ($v, string $name) use (&$replaceReq)
{
	if (is_array($v))
	{
		return array_map(fn ($x) => $replaceReq($x, $name), $v);
	}

	return is_string($v) ? str_replace('__REQ__', $name, $v) : $v;
};

// ошибка в файле позиций: исправить и отправить повторно (тот же цикл)
$fixRequest = function (string $title, string $name, string $description, string $status, bool $withFile = false) use (&$replaceReq, $HIST, $NOW): array
{
	$reqName = null;
	$extra = $withFile ? [[
		'Title' => 'Исправленный файл позиций (xlsx)', 'Name' => 'NewFile', 'Description' => 'Если загрузить файл здесь, он заменит файл позиций в записи',
		'Type' => 'file', 'Required' => '0', 'Multiple' => '0',
	]] : [];

	$act = act('RequestInformationOptionalActivity', $title, [
	'Users' => ['{=Document:CREATED_BY}'],
	'Name' => $name,
	'Description' => $description,
	'TaskButtonMessage' => 'Отправить повторно',
	'ShowComment' => 'N',
	'CommentRequired' => 'N',
	'CommentLabelMessage' => 'Комментарий',
	'SetStatusMessage' => 'Y',
	'StatusMessage' => $status,
	'TimeoutDuration' => '',
	'TimeoutDurationType' => 's',
	'AccessControl' => 'N',
	'DelegationType' => '2',
	'RequestedInformation' => array_merge([[
		'Title' => 'Комментарий инициатора', 'Name' => 'InitComment', 'Description' => '',
		'Type' => 'string', 'Required' => '0', 'Multiple' => '0',
	]], $extra),
	'OverdueDate' => '',
	'CancelType' => 'any',
	'TaskButtonCancelMessage' => 'Отменить процесс',
	'SaveVariables' => 'N',
], [
	seq('Отправлено повторно', $withFile ? [
		// поле запроса NewFile совпадает по имени с переменной шаблона NewFile (тип «Файл»): значение сохраняется в переменную
		ifElse('Загружен новый файл?', [
			branchMixed('Да — заменить файл позиций', 'Variable', 'NewFile', '!empty', '', [
				setField('Файл позиций из задания', [
					'PROPERTY_POZICII_FAYL' => '{=Variable:NewFile}',
					'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — инициатор загрузил исправленный файл позиций',
				]),
				setVar('Сброс файла из задания', ['NewFile' => '']),
			]),
			branchElse('Нет — файл не менялся через задание', [
				setField('История: файл не менялся', [
					'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — файл не менялся',
				]),
			]),
		]),
	] : []),
	seq('Отменено инициатором', [
		setField('Статус «Завершена досрочно»', [
			'PROPERTY_STATUS' => 'Завершена досрочно',
			'PROPERTY_DATA_ZAVERSHENIYA' => $NOW,
			'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — инициатор отменил процесс при исправлении данных',
		]),
		setVar('Выход из цикла', ['Finish' => 'Y', 'CancelFlag' => 'Y']),
	]),
]);

	return $replaceReq($act, $act['Name']);
};

$positionsError = fn () => $fixRequest(
	'Исправить файл позиций',
	'Файл позиций не принят',
	"[B]{=Document:PROPERTY_NOMER}[/B] {=Document:NAME}\nПроблемы файла:\n{=" . $posName . ":ErrorText}\n\nЗагрузите исправленный файл в поле ниже (или замените его в записи) и нажмите «Отправить повторно». Пока в файле есть замечания или позиции без суммы, на согласование он не уйдёт.\n\n[url={=Constant:XlsxTemplateUrl}]Скачать шаблон файла позиций (xlsx)[/url]",
	'Исправление файла позиций',
	true
);

$fieldsError = fn () => $fixRequest(
	'Заполнить обязательные поля',
	'Не заполнены обязательные поля',
	"[B]{=Document:PROPERTY_NOMER}[/B] {=Document:NAME}\nДля отправки на согласование заполните в записи: {=Variable:Missing}\nЗатем нажмите «Отправить повторно».\n\n[url={=Constant:XlsxTemplateUrl}]Скачать шаблон файла позиций (xlsx)[/url]",
	'Заполнение обязательных полей'
);

$loopBody = [
	setVar('Счётчик итераций', ['Iter' => '{=Variable:Iter}1']),
	ifElse('Защита от зацикливания', [
		branchMixed('Слишком много итераций', 'Variable', 'Iter', 'contain', str_repeat('1', 30), [
			setField('Ошибка: зацикливание', [
				'PROPERTY_STATUS' => 'Ошибка: превышено число итераций процесса',
				'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — ОШИБКА: цикл согласования превысил 30 итераций, процесс остановлен',
			]),
			terminate('ОШИБКА: превышено число итераций цикла'),
		]),
		branchElse('Нормально'),
	]),
	...$fieldChecks,
	ifElse('Обязательные поля заполнены?', [
		branchMixed('Нет — есть незаполненные', 'Variable', 'Missing', '!empty', '', [
			setField('Статус «Черновик»', [
				'PROPERTY_STATUS' => 'Черновик: не заполнены обязательные поля',
				'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — не заполнены обязательные поля: {=Variable:Missing}возвращено инициатору',
			]),
			$fieldsError(),
		]),
		branchElse('Да', [
	$positions,
	ifElse('Файл позиций принят?', [
		branchMixed('Да', $posName, 'Count', '>', '0', [
			ifElse('Есть замечания к файлу?', [
				branchMixed('Нет замечаний', $posName, 'ErrorText', 'empty', '', [
					$savePositions,
					$setApprovers,
					setVar('Дата отправки на согласование', ['SubmitDate' => '{=System:NowLocal}']),
					$draftStep,
					$reviewStep,
					ifElse('Документ проверен инициатором?', [
						branchMixed('Да — согласование', 'Variable', 'ReviewOk', '=', 'Y', [$approvalStage]),
						branchElse('Нет — сформировать заново или отмена'),
					]),
				]),
				branchElse('Есть замечания (нет названия, количества или суммы)', [
					setField('Статус «Исправление файла»', [
						'PROPERTY_STATUS' => 'Исправление файла позиций',
						'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — файл позиций с ошибками или позициями без суммы, возвращён инициатору',
					]),
					$positionsError(),
				]),
			]),
		]),
		branchElse('Нет — позиций не найдено', [
			setField('Статус «Исправление файла»', [
				'PROPERTY_STATUS' => 'Исправление файла позиций',
				'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — позиции в файле не найдены',
			]),
			$positionsError(),
		]),
	]),
		]),
	]),
];

$loop = act('WhileActivity', 'Согласование (пока не завершено)', [
	'propertyvariablecondition' => [['Finish', '=', 'N', '0']],
	'_DesMinimized' => 'N',
], [seq('Последовательность действий', $loopBody)]);

// ---------------------------------------------------------------- итог: Word

$wordName = null;
$word = act('LuggarSzNword', 'Сформировать служебную записку (PDF)', [
	'TemplatePath' => $cfg['template'],
	'LabelsText' => $labels,
	'ItemsJson' => '{=Document:PROPERTY_POZICII_JSON}',
	'ApproversField' => 'PROPERTY_OSNOVNYE_SOGLASUYUSHCHIE',
	'LogField' => 'PROPERTY_ZHURNAL',
	'ExtraApproversField' => 'PROPERTY_SOGLASUYUSHCHIE',
	'ExtraLogField' => 'PROPERTY_DOP_ZHURNAL',
	'InitiatorField' => '',
	'RolesText' => '',
	'TailUsers' => '{=GlobalVar:' . $cfg['fd'] . '}',
	'DocDate' => '{=Variable:SubmitDate}',
	'DiskFolderId' => $cfg['folder'],
	'FileNameText' => 'Служебная записка {=Document:PROPERTY_NOMER}',
	'OutputFormat' => 'pdf',
], [], $wordName);

$detailName = null;
$detail = act('DiskDetailActivity', 'Файл Диска: информация', ['SourceId' => '{=' . $wordName . ':ObjectId}'], [], $detailName);

$closeTask = act('ReviewActivity', 'Закрытие этапа инициатором', [
	'ApproveType' => 'all',
	'OverdueDate' => '',
	'Name' => 'Служебная записка согласована',
	'Description' => "Служебная записка {=Document:PROPERTY_NOMER} согласована всеми.\n{=" . $wordName . ":ErrorText}\n\nИтоговый документ: {=" . $detailName . ":Name} [url={=" . $detailName . ":DownloadUrl}] Скачать [/url]\n\nДальше передача в логистику (следующий этап процесса).",
	'Parameters' => '',
	'StatusMessage' => 'Завершение этапа инициатором',
	'SetStatusMessage' => 'Y',
	'TaskButtonMessage' => 'Готово',
	'CommentLabelMessage' => 'Комментарий',
	'ShowComment' => 'N',
	'CommentRequired' => 'N',
	'TimeoutDuration' => '',
	'TimeoutDurationType' => 's',
	'AccessControl' => 'N',
	'DelegationType' => '2',
	'Users' => ['{=Document:CREATED_BY}'],
]);

$finish = ifElse('Итог', [
	branchMixed('Согласовано (не отмена)', 'Variable', 'CancelFlag', '=', 'N', [
		$word,
		ifElse('Итоговый документ создан?', [
			branchMixed('Да', $wordName, 'ObjectId', '>', '0', [
				setField('Итоговый документ: записать', [
					'PROPERTY_ITOGOVY_DOKUMENT' => ['{=' . $wordName . ':ObjectId}'],
					'PROPERTY_PROGRESS' => 'Согласовано, ожидает передачи логисту',
					'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — сформирован итоговый документ {=' . $wordName . ':Warning}',
				]),
				$detail,
				$closeTask,
			]),
			branchElse('Нет — причина в задании и журнале', [
				setField('Статус «Ошибка Word»', [
					'PROPERTY_STATUS' => 'Ошибка формирования документа',
					'PROPERTY_ISTORIYA' => $HIST . "\n" . $NOW . ' — итоговый документ не сформирован: {=' . $wordName . ':ErrorText}',
				]),
			]),
		]),
	]),
	branchMixed('Отменено', 'Variable', 'CancelFlag', '=', 'Y', []),
]);

// ---------------------------------------------------------------- шаблон

$root = [
	'Type' => 'SequentialWorkflowActivity', 'Name' => 'Template', 'Activated' => 'Y', 'Node' => null,
	'Properties' => [
		'Title' => 'Последовательный бизнес-процесс',
		'Permission' => ['D' => [], 'E' => [], 'R' => ['{{Кем создан}}'], 'S' => [], 'T' => [], 'U' => [], 'W' => [], 'X' => []],
	],
	'Children' => [$start, $loop, $finish],
];

$var = static fn (string $name, string $default = '') => [
	'Name' => $name, 'Description' => '', 'Type' => 'string', 'Required' => '0', 'Multiple' => '0', 'Options' => '', 'Default' => $default,
];
$variables = [
	'Finish' => $var('Завершено', 'N'),
	'CancelFlag' => $var('Отмена', 'N'),
	'Iter' => $var('Счётчик итераций', ''),
	'Missing' => $var('Незаполненные поля', ''),
	'DopOk' => $var('Доп. этап пройден', 'Y'),
	'SubmitDate' => $var('Дата отправки на согласование', ''),
	'ReviewOk' => $var('Документ проверен инициатором', 'N'),
	'InitDecision' => ['Name' => 'Решение инициатора по документу', 'Description' => '', 'Type' => 'select', 'Required' => '0', 'Multiple' => '0', 'Options' => ['send' => 'Отправить на согласование', 'regen' => 'Сформировать заново'], 'Default' => 'send'],
	'NewFile' => ['Name' => 'Исправленный файл позиций (xlsx)', 'Description' => '', 'Type' => 'file', 'Required' => '0', 'Multiple' => '0', 'Options' => '', 'Default' => ''],
	'InitComment' => $var('Комментарий инициатора'),
];

// поля списка (создаются при импорте, если их нет; проверить на портале)
$f = static fn (string $name, string $type, array $extra = []) => $extra + [
	'Name' => $name, 'Type' => $type, 'Filterable' => false, 'Editable' => true, 'Required' => false, 'Multiple' => false,
];
$fields = [
	'PROPERTY_NOMER' => $f('Номер', 'string'),
	'PROPERTY_TEKST' => $f('Текст СЗ', 'text'),
	'PROPERTY_POZICII_FAYL' => $f('Файл позиций (xlsx)', 'file'),
	// PROPERTY_MVZ_LIST, PROPERTY_NAPRAVLENIE_RASKHODOV_LIST — справочники (HL-блок), уже созданы в списке: в шаблон не выгружаем, чтобы импорт не трогал их тип
	'PROPERTY_PROEKT' => $f('Проект', 'string'),
	'PROPERTY_SROK_POSTAVKI' => $f('Срок поставки не позднее', 'date'),
	'PROPERTY_FAYLY' => $f('Вложения', 'file', ['Multiple' => true]),
	'PROPERTY_POZICII_JSON' => $f('Позиции (служебное, JSON)', 'text'),
	'PROPERTY_POZICII_KOL' => $f('Количество позиций', 'int'),
	'PROPERTY_POZICII_ITOGO' => $f('Итого сумма', 'double'),
	'PROPERTY_POZICII_BEZ_SUMMY' => $f('Позиций без суммы', 'int'),
	'PROPERTY_TABLICA_POZICIY' => $f('Таблица позиций', 'text'),
	'PROPERTY_PRICHINA_OTKAZA' => $f('Причина отказа (последняя)', 'string'),
	'PROPERTY_DOKUMENT_NA_SOGLASOVANIE' => $f('Документ на согласование', 'S:DiskFile', ['Multiple' => true]),
	'PROPERTY_ITOGOVY_DOKUMENT' => $f('Итоговый документ', 'S:DiskFile', ['Multiple' => true]),
	'PROPERTY_SOGLASUYUSHCHIE' => $f('Дополнительные согласующие (до руководителя)', 'user', ['Multiple' => true]),
	'PROPERTY_OSNOVNYE_SOGLASUYUSHCHIE' => $f('Основные согласующие (руководитель, ФД — автоматически)', 'user', ['Multiple' => true]),
	'PROPERTY_STATUS' => $f('Статус', 'string'),
	'PROPERTY_DOP_OZHIDAET' => $f('Доп. согласующие: ожидает', 'user', ['Multiple' => true]),
	'PROPERTY_DOP_SOGLASOVALI' => $f('Доп. согласующие: согласовали', 'user', ['Multiple' => true]),
	'PROPERTY_DOP_ZHURNAL' => $f('Доп. согласующие: журнал (служебное, JSON)', 'text'),
	'PROPERTY_SOGLASOVALI' => $f('Согласовали', 'user', ['Multiple' => true]),
	'PROPERTY_OZHIDAET' => $f('Ожидает согласования у', 'user', ['Multiple' => true]),
	'PROPERTY_PROGRESS' => $f('Прогресс', 'string'),
	'PROPERTY_ISTORIYA' => $f('История', 'text'),
	'PROPERTY_DATA_ZAVERSHENIYA' => $f('Дата завершения', 'datetime'),
	'PROPERTY_MARSHRUT_BP' => $f('Адрес активности (служебное)', 'string'),
	'PROPERTY_OTMENA' => $f('Завершить досрочно', 'select', ['Options' => ['Y' => 'Да']]),
	'PROPERTY_SBROS' => $f('Сбросить голоса при доработке', 'select', ['Options' => ['Y' => 'Да']]),
	'PROPERTY_ZHURNAL' => $f('Журнал решений (служебное, JSON)', 'text'),
];

$bpt = [
	'VERSION' => 2,
	'TEMPLATE' => [$root],
	'PARAMETERS' => [],
	'VARIABLES' => $variables,
	'CONSTANTS' => [
		'XlsxTemplateUrl' => [
			'Name' => 'Ссылка на шаблон Excel (позиции)',
			'Description' => 'Ссылка на файл-шаблон позиций; выводится в заданиях исправления',
			'Type' => 'string', 'Required' => '0', 'Multiple' => '0', 'Options' => null,
			'Default' => (getenv('XLSX_URL') ?: '/'),
		],
	],
	'DOCUMENT_FIELDS' => $fields,
];

// ---------------------------------------------------------------- диагностика импорта

// STRIP=positions,word,custom,userinfo,approve,reqinfo,review убирает активности из шаблона (для поиска той, на которой портал отказывает при импорте)
$stripTypes = [];
foreach (array_filter(explode(',', (string)getenv('STRIP'))) as $group)
{
	$stripTypes = array_merge($stripTypes, [
		'custom' => ['LuggarPositionsXlsx', 'LuggarSzNword'],
		'positions' => ['LuggarPositionsXlsx'],
		'word' => ['LuggarSzNword'],
		'userinfo' => ['GetUserInfoActivity'],
		'approve' => ['DynamicApproveActivity'],
		'reqinfo' => ['RequestInformationOptionalActivity'],
		'review' => ['ReviewActivity', 'DiskDetailActivity'],
	][trim($group)] ?? []);
}
if ($stripTypes)
{
	$strip = function (array $a) use (&$strip, $stripTypes): array
	{
		$kids = [];
		foreach ($a['Children'] as $c)
		{
			if (!in_array($c['Type'], $stripTypes, true))
			{
				$kids[] = $strip($c);
			}
		}
		$a['Children'] = $kids;

		return $a;
	};
	$bpt['TEMPLATE'] = [$strip($bpt['TEMPLATE'][0])];
}

// FIELDS=none: без блока DOCUMENT_FIELDS (поля списка должны быть созданы заранее); ONLY=min: один шаг старта
if ((string)getenv('FIELDS') === 'none')
{
	$bpt['DOCUMENT_FIELDS'] = [];
}
if ((string)getenv('ONLY') === 'min')
{
	$bpt['TEMPLATE'][0]['Children'] = [setField('Статус', ['PROPERTY_STATUS' => 'Тест'])];
}

// ---------------------------------------------------------------- самопроверка

// причина отказа берётся из комментария последнего согласующего: имя активности известно только после её создания
$replaceDeep = function ($v) use (&$replaceDeep, $apprName, $apprDopName)
{
	if (is_array($v))
	{
		return array_map($replaceDeep, $v);
	}

	return is_string($v) ? str_replace(['__APPR__', '__APPRDOP__'], [$apprName, $apprDopName], $v) : $v;
};
$bpt['TEMPLATE'] = $replaceDeep($bpt['TEMPLATE']);
$root = $bpt['TEMPLATE'][0];

$names = [];
$types = [];
$walk = function (array $a) use (&$walk, &$names, &$types): void
{
	$names[] = $a['Name'];
	$types[$a['Type']] = ($types[$a['Type']] ?? 0) + 1;
	foreach ($a['Children'] as $c)
	{
		$walk($c);
	}
};
$walk($root);
if (count($names) !== count(array_unique($names)))
{
	fwrite(STDERR, "Имена активностей не уникальны\n");
	exit(2);
}

$data = serialize($bpt);
if (unserialize($data) !== $bpt)
{
	fwrite(STDERR, "Сериализация не обратима\n");
	exit(3);
}
file_put_contents($out, $data);

ksort($types);
fwrite(STDOUT, 'Активностей: ' . count($names) . ', файл: ' . $out . ' (' . strlen($data) . " байт)\n");
foreach ($types as $t => $n)
{
	fwrite(STDOUT, sprintf("  %-36s %d\n", $t, $n));
}
