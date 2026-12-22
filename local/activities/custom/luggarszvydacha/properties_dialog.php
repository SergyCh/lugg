<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}
/** @var array $arCurrentValues */
$fields = [
	'template_path' => ['Шаблон DOCX (путь)', 'Пусто — шаблон модуля (sz_vydacha.docx / sz_vydacha_upd.docx)', false],
	'items_json' => ['Позиции (JSON)', 'Например {=A…:ItemsJson} или {=Variable:ItemsJsonCur}', true],
	'number' => ['Номер', '{=Document:PROPERTY_NOMER_PROTSESSA}', false],
	'doc_date' => ['Дата', '{=Document:DATE_CREATE}', false],
	'project' => ['Проект', 'Метка {{Проект}}. Например {=Document:PROPERTY_PROEKT} — ID справочника заменится названием', false],
	'project_field' => ['Поле справочника проекта', 'Код поля заявки для названия проекта, по умолчанию PROPERTY_PROEKT', false],
	'recipient' => ['Кому', 'Пользователь или переменная', true],
	'initiator' => ['Инициатор', '{=Document:PROPERTY_INITSIATOR}', true],
	'approvers' => ['Согласовавшие (лист согласования)', '{=Variable:ApprovedList}', false],
	'disk_folder_id' => ['ID папки на Диске', 'Число', true],
	'file_name_text' => ['Имя файла', 'Служебная записка {=Document:PROPERTY_NOMER_PROTSESSA}', false],
];
foreach ($fields as $key => [$title, $hint, $required]):
	$value = (string)($arCurrentValues[$key] ?? '');
	if ($key === 'project_field' && $value === '')
	{
		$value = 'PROPERTY_PROEKT';
	}
?>
<tr>
	<td align="right" width="40%"><?= $required ? '<span class="adm-required-field">' . htmlspecialcharsbx($title) . ':</span>' : htmlspecialcharsbx($title) . ':' ?></td>
	<td width="60%">
		<input type="text" name="<?= $key ?>" id="id_<?= $key ?>" size="50" value="<?= htmlspecialcharsbx($value) ?>">
		<input type="button" value="..." onclick="BPAShowSelector('id_<?= $key ?>', 'string');">
		<br><small><?= htmlspecialcharsbx($hint) ?></small>
	</td>
</tr>
<?php endforeach; ?>
<tr>
	<td align="right">С листом согласования:</td>
	<td>
		<select name="with_sheet">
			<option value="N"<?= ($arCurrentValues['with_sheet'] ?? 'N') !== 'Y' ? ' selected' : '' ?>>Нет</option>
			<option value="Y"<?= ($arCurrentValues['with_sheet'] ?? 'N') === 'Y' ? ' selected' : '' ?>>Да</option>
		</select>
	</td>
</tr>
