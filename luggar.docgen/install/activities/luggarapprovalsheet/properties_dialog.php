<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}
/** @var array $arCurrentValues */
/** @var array $arDocumentFields */

$fieldSelect = function (string $name, array $fields, $current, string $mode = 'property')
{
	$html = '<select name="' . htmlspecialcharsbx($name) . '">';
	if ($mode === 'initiator')
	{
		$html .= '<option value="">Автор элемента [CREATED_BY]</option>';
	}
	foreach ($fields as $code => $field)
	{
		if ($mode === 'initiator')
		{
			if (($field['Type'] ?? '') !== 'user')
			{
				continue;
			}
		}
		elseif (strpos($code, 'PROPERTY_') !== 0)
		{
			continue;
		}
		if ($mode === 'users' && ($field['Type'] ?? '') !== 'user')
		{
			continue;
		}
		$html .= '<option value="' . htmlspecialcharsbx($code) . '"' . ($code === $current ? ' selected' : '') . '>'
			. htmlspecialcharsbx(($field['Name'] ?? $code) . ' [' . $code . ']') . '</option>';
	}

	return $html . '</select>';
};
?>
<tr>
	<td align="right" width="40%"><span class="adm-required-field">Поле с составом согласующих:</span></td>
	<td width="60%"><?= $fieldSelect('approvers_field', $arDocumentFields, $arCurrentValues['approvers_field'] ?? '', 'users') ?></td>
</tr>
<tr>
	<td align="right" width="40%"><span class="adm-required-field">Поле с журналом решений (JSON):</span></td>
	<td width="60%"><?= $fieldSelect('log_field', $arDocumentFields, $arCurrentValues['log_field'] ?? '') ?></td>
</tr>
<tr>
	<td align="right" width="40%">Поле с инициатором:</td>
	<td width="60%"><?= $fieldSelect('initiator_field', $arDocumentFields, $arCurrentValues['initiator_field'] ?? '', 'initiator') ?></td>
</tr>
<tr>
	<td align="right" width="40%" valign="top">Строки шапки:</td>
	<td width="60%">
		<?= CBPDocument::ShowParameterField('text', 'header_lines', $arCurrentValues['header_lines'] ?? '', ['rows' => 5, 'cols' => 40]) ?>
		<small>По одной строке «Название: значение», например «Контрагент: {=Document:PROPERTY_KONTRAGENT}». Название выделяется жирным.</small>
	</td>
</tr>
<tr>
	<td align="right" width="40%">Заголовок:</td>
	<td width="60%">
		<?= CBPDocument::ShowParameterField('string', 'sheet_title', $arCurrentValues['sheet_title'] ?? '', ['size' => 40]) ?>
		<small>Пусто: «Лист согласования № номер от дата».</small>
	</td>
</tr>
<tr>
	<td align="right" width="40%">Номер документа:</td>
	<td width="60%"><?= CBPDocument::ShowParameterField('string', 'doc_number', $arCurrentValues['doc_number'] ?? '', ['size' => 20]) ?></td>
</tr>
<tr>
	<td align="right" width="40%">Дата документа:</td>
	<td width="60%">
		<?= CBPDocument::ShowParameterField('string', 'doc_date', $arCurrentValues['doc_date'] ?? '', ['size' => 20]) ?>
		<small>Пусто: сегодня.</small>
	</td>
</tr>
<tr>
	<td align="right" width="40%"><span class="adm-required-field">ID папки на Диске:</span></td>
	<td width="60%"><?= CBPDocument::ShowParameterField('string', 'disk_folder_id', $arCurrentValues['disk_folder_id'] ?? '', ['size' => 15]) ?></td>
</tr>
<tr>
	<td align="right" width="40%">Имя файла (без расширения):</td>
	<td width="60%">
		<?= CBPDocument::ShowParameterField('string', 'file_name_text', $arCurrentValues['file_name_text'] ?? '', ['size' => 40]) ?>
		<small>Пусто: «Лист согласования номер».</small>
	</td>
</tr>
<tr>
	<td align="right" width="40%">Путь к шаблону .docx:</td>
	<td width="60%">
		<?= CBPDocument::ShowParameterField('string', 'template_path', $arCurrentValues['template_path'] ?? '', ['size' => 50]) ?>
		<small>Пусто: templates/approval_sheet.docx в каталоге модуля luggar.docgen.</small>
	</td>
</tr>
<tr>
	<td align="right" width="40%">Формат файла:</td>
	<td width="60%">
		<?php $format = $arCurrentValues['format'] ?? ''; ?>
		<select name="format">
			<option value="docx"<?= $format !== 'pdf' ? ' selected' : '' ?>>Word (.docx)</option>
			<option value="pdf"<?= $format === 'pdf' ? ' selected' : '' ?>>PDF</option>
		</select>
		<small>Для PDF на сервере нужен LibreOffice. Если PDF не получится, сохранится Word.</small>
	</td>
</tr>
