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
	<td align="right" width="40%">Поле с дополнительными согласующими:</td>
	<td width="60%"><?= $fieldSelect('extra_approvers_field', $arDocumentFields, $arCurrentValues['extra_approvers_field'] ?? '', 'users') ?>
		<small>Необязательно. Выводятся в листе после инициатора, до основных согласующих.</small></td>
</tr>
<tr>
	<td align="right" width="40%">Журнал решений дополнительных согласующих:</td>
	<td width="60%"><?= $fieldSelect('extra_log_field', $arDocumentFields, $arCurrentValues['extra_log_field'] ?? '') ?></td>
</tr>
<tr>
	<td align="right" width="40%">Поле с инициатором:</td>
	<td width="60%"><?= $fieldSelect('initiator_field', $arDocumentFields, $arCurrentValues['initiator_field'] ?? '', 'initiator') ?></td>
</tr>
<tr>
	<td align="right" width="40%" valign="top">Роли согласующих:</td>
	<td width="60%">
		<?= CBPDocument::ShowParameterField('text', 'roles_text', $arCurrentValues['roles_text'] ?? '', ['rows' => 4, 'cols' => 40]) ?>
		<small>По одной роли на строку, в порядке согласующих (например, «Руководитель инициатора»). В листе выводится «Роль: должность»; если роль уже есть в должности, повтора нет.</small>
	</td>
</tr>
<tr>
	<td align="right" width="40%" valign="top">Всегда в конце листа:</td>
	<td width="60%">
		<?= CBPDocument::ShowParameterField('text', 'tail_users', $arCurrentValues['tail_users'] ?? '', ['rows' => 2, 'cols' => 40]) ?>
		<small>Пользователи (по одному в строке, например {=GlobalVar:...}), которые стоят в конце листа согласования в заданном порядке, независимо от порядка в поле.</small>
	</td>
</tr>
<tr>
	<td align="right" width="40%" valign="top">Значения меток:</td>
	<td width="60%">
		<?= CBPDocument::ShowParameterField('text', 'labels_text', $arCurrentValues['labels_text'] ?? '', ['rows' => 10, 'cols' => 50]) ?>
		<small>Строки «Метка=значение»: ГД_ФИО, Тема, Текст, МВЗ, Проект, Направление_расходов, Срок_поставки. Значение может быть в несколько строк. «Итого» считается само.</small>
	</td>
</tr>
<tr>
	<td align="right" width="40%" valign="top">Позиции (JSON):</td>
	<td width="60%">
		<?= CBPDocument::ShowParameterField('text', 'items_json', $arCurrentValues['items_json'] ?? '', ['rows' => 2, 'cols' => 50]) ?>
		<small>Результат «Позиции (JSON)» активити «Позиции из xlsx (СЗ)».</small>
	</td>
</tr>
<tr>
	<td align="right" width="40%">Дата для строки инициатора:</td>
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
	<td align="right" width="40%">Имя файла (без .docx):</td>
	<td width="60%">
		<?= CBPDocument::ShowParameterField('string', 'file_name_text', $arCurrentValues['file_name_text'] ?? '', ['size' => 40]) ?>
		<small>Пусто: «Служебная записка».</small>
	</td>
</tr>
<tr>
	<td align="right" width="40%">Путь к шаблону .docx:</td>
	<td width="60%">
		<?= CBPDocument::ShowParameterField('string', 'template_path', $arCurrentValues['template_path'] ?? '', ['size' => 50]) ?>
		<small>Пусто: templates/sz_niokr.docx в каталоге модуля luggar.docgen.</small>
	</td>
</tr>
<tr>
	<td align="right" width="40%">Формат файла:</td>
	<td width="60%">
		<?php $fmt = (string)($arCurrentValues['output_format'] ?? 'docx'); ?>
		<select name="output_format">
			<option value="docx"<?= ($fmt !== 'pdf' && $fmt !== 'both') ? ' selected' : '' ?>>Word (docx)</option>
			<option value="pdf"<?= $fmt === 'pdf' ? ' selected' : '' ?>>PDF</option>
			<option value="both"<?= $fmt === 'both' ? ' selected' : '' ?>>PDF и Word (в результат — PDF)</option>
		</select>
		<small>PDF формируется через LibreOffice на сервере. Если его нет или конвертация не удалась, сохраняется Word и заполняется «Предупреждение».</small>
	</td>
</tr>
<tr>
	<td align="right" width="40%">Без листа согласования:</td>
	<td width="60%">
		<?php $noSheet = ($arCurrentValues['no_sheet'] ?? 'N') === 'Y'; ?>
		<select name="no_sheet">
			<option value="N"<?= !$noSheet ? ' selected' : '' ?>>Нет, с листом согласования (итоговый документ)</option>
			<option value="Y"<?= $noSheet ? ' selected' : '' ?>>Да (документ на согласование)</option>
		</select>
	</td>
</tr>
<tr>
	<td align="right" width="40%">QR-код для разбора сканов:</td>
	<td width="60%">
		<?php $qrOn = ($arCurrentValues['qr_enabled'] ?? 'N') === 'Y'; ?>
		<select name="qr_enabled">
			<option value="N"<?= !$qrOn ? ' selected' : '' ?>>Нет</option>
			<option value="Y"<?= $qrOn ? ' selected' : '' ?>>Да, на каждой странице</option>
		</select>
		<small>В колонтитул ставится QR с ID процесса. По нему активность «Разбор сканов» найдёт процесс и положит скан в нужное поле.</small>
	</td>
</tr>
<tr>
	<td align="right" width="40%">Метка документа в QR:</td>
	<td width="60%">
		<?= CBPDocument::ShowParameterField('string', 'qr_tag', ($arCurrentValues['qr_tag'] ?? '') !== '' ? $arCurrentValues['qr_tag'] : 'SZ', ['size' => 10]) ?>
		<small>Латиница и цифры. По метке «Разбор сканов» выбирает поле для файла (СЗ, приказ и т.д.).</small>
	</td>
</tr>
<tr>
	<td align="right" width="40%">Угол для QR:</td>
	<td width="60%">
		<?php $qrCorner = (string)($arCurrentValues['qr_corner'] ?? 'tr'); ?>
		<select name="qr_corner">
			<?php foreach (\Luggar\DocGen\Document\DocxQrStamp::CORNERS as $code => $title): ?>
				<option value="<?= $code ?>"<?= $qrCorner === $code ? ' selected' : '' ?>><?= htmlspecialcharsbx($title) ?></option>
			<?php endforeach; ?>
		</select>
		<small>Угол, где нет подписей и печатей. QR около 16 мм, 8 мм от края листа.</small>
	</td>
</tr>
