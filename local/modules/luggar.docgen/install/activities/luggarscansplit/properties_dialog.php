<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}
/** @var array $arCurrentValues */
/** @var array $arDocumentFields */

$fileSelect = function (string $name, array $fields, $current, bool $allowEmpty)
{
	$html = '<select name="' . htmlspecialcharsbx($name) . '">';
	if ($allowEmpty)
	{
		$html .= '<option value="">(не сохранять)</option>';
	}
	foreach ($fields as $code => $field)
	{
		if (!in_array($field['Type'] ?? '', ['file', 'S:DiskFile'], true))
		{
			continue;
		}
		$html .= '<option value="' . htmlspecialcharsbx($code) . '"' . ((string)$code === (string)$current ? ' selected' : '') . '>'
			. htmlspecialcharsbx(($field['Name'] ?? $code) . ' [' . $code . ']') . '</option>';
	}

	return $html . '</select>';
};
$unreadable = (string)($arCurrentValues['unreadable'] ?? 'manual');
$append = ($arCurrentValues['append'] ?? 'Y') !== 'N';
?>
<tr>
	<td align="right" width="40%"><span class="adm-required-field">Поле с файлами сканов:</span></td>
	<td width="60%"><?= $fileSelect('files_field', $arDocumentFields, $arCurrentValues['files_field'] ?? '', false) ?>
		<small>Поле типа «Файл» этого документа, куда секретарь загружает сканы. Можно несколько файлов, в каждом несколько документов.</small></td>
</tr>
<tr>
	<td align="right" width="40%" valign="top"><span class="adm-required-field">Куда класть сканы:</span></td>
	<td width="60%">
		<?= CBPDocument::ShowParameterField('text', 'fields_map', $arCurrentValues['fields_map'] ?? '', ['rows' => 4, 'cols' => 40]) ?>
		<small>Строки «МЕТКА=КОД_ПОЛЯ» в документе процесса, например «SZ=PROPERTY_SCAN_SZ». Метка та же, что в «Служебной записке Word». «*=PROPERTY_SCAN» — для остальных меток. Поле типа «Файл» или «Файл (Диск)».</small>
	</td>
</tr>
<tr>
	<td align="right" width="40%">Поле процесса с ID папки на Диске:</td>
	<td width="60%">
		<?= CBPDocument::ShowParameterField('string', 'folder_field', $arCurrentValues['folder_field'] ?? '', ['size' => 30]) ?>
		<small>Код поля в документе процесса (например, PROPERTY_DISK_FOLDER), где лежит ID папки. Нужно для полей «Файл (Диск)»: скан загружается в эту папку, а в поле пишется ссылка на него.</small>
	</td>
</tr>
<tr>
	<td align="right" width="40%">Запасная папка на Диске (ID):</td>
	<td width="60%">
		<?= CBPDocument::ShowParameterField('string', 'fallback_folder_id', $arCurrentValues['fallback_folder_id'] ?? '', ['size' => 15]) ?>
		<small>Используется, если у процесса поле папки пустое, и для нераспознанных страниц, если их поле типа «Файл (Диск)».</small>
	</td>
</tr>
<tr>
	<td align="right" width="40%">Страницы без QR:</td>
	<td width="60%">
		<select name="unreadable">
			<option value="manual"<?= $unreadable !== 'previous' ? ' selected' : '' ?>>В нераспознанные (надёжнее)</option>
			<option value="previous"<?= $unreadable === 'previous' ? ' selected' : '' ?>>Присоединять к предыдущему документу</option>
		</select>
		<small>Второй вариант подходит, если в пачке бывают приложения без QR, которые идут сразу за документом.</small>
	</td>
</tr>
<tr>
	<td align="right" width="40%">Поле для нераспознанных страниц:</td>
	<td width="60%"><?= $fileSelect('manual_field', $arDocumentFields, $arCurrentValues['manual_field'] ?? '', true) ?>
		<small>Поле типа «Файл» или «Файл (Диск)» (лучше множественное) этого документа. Сюда попадут страницы без QR и документы, которые не удалось разложить.</small></td>
</tr>
<tr>
	<td align="right" width="40%">Если в поле процесса уже есть файлы:</td>
	<td width="60%">
		<select name="append">
			<option value="Y"<?= $append ? ' selected' : '' ?>>Добавить к ним (для множественного поля)</option>
			<option value="N"<?= !$append ? ' selected' : '' ?>>Заменить</option>
		</select>
	</td>
</tr>
