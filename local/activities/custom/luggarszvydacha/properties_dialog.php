<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}
/** @var array $arCurrentValues */
$field = static fn (string $key, string $title, string $hint = '', bool $required = false) => '<tr><td align="right" width="40%">'
	. ($required ? '<span class="adm-required-field">' . $title . ':</span>' : $title . ':')
	. '</td><td width="60%">'
	. CBPDocument::ShowParameterField('string', $key, $arCurrentValues[$key] ?? '', ['size' => 40])
	. ($hint !== '' ? '<br><small>' . $hint . '</small>' : '')
	. '</td></tr>';

echo $field('items_json', 'Позиции (JSON)', 'ItemsJson из активити «Номенклатура из xlsx (склад)».', true);
echo $field('number', 'Номер процесса', 'Например, {=Document:PROPERTY_NOMER_PROTSESSA} («ЗВ123»).');
echo $field('doc_date', 'Дата', 'Дата создания элемента: {=Document:DATE_CREATE}. Выводится как ДД.ММ.ГГГГ.');
echo $field('recipient', 'Кому (пользователь)', 'Согласующий руководитель процесса.', true);
echo $field('initiator', 'Инициатор', '{=Document:CREATED_BY} или переменная. Идёт последней строкой листа согласования.', true);
echo $field('approvers', 'Согласовавшие (по порядку)', 'Переменная с накопленным списком пользователей. Нужна только вместе с листом согласования.');
?>
<tr>
	<td align="right" width="40%">Лист согласования:</td>
	<td width="60%">
		<select name="with_sheet">
			<option value="N"<?= ($arCurrentValues['with_sheet'] ?? 'N') === 'Y' ? '' : ' selected' ?>>Нет (СЗ на согласование)</option>
			<option value="Y"<?= ($arCurrentValues['with_sheet'] ?? 'N') === 'Y' ? ' selected' : '' ?>>Да (итоговая СЗ)</option>
		</select>
	</td>
</tr>
<?php
echo $field('disk_folder_id', 'ID папки на Диске', 'Куда сохранить PDF.', true);
echo $field('file_name_text', 'Имя файла', 'Например, Служебная записка {=Document:PROPERTY_NOMER_PROTSESSA}.');
echo $field('template_path', 'Путь к шаблону', 'Необязательно. По умолчанию templates/sz_vydacha.docx модуля.');
