<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true) {
    die();
}
/** @var array $arCurrentValues */
$format = (string)($arCurrentValues['format'] ?? 'excel');
?>
<tr>
    <td align="right" width="40%"><span class="adm-required-field">JSON со списком процессов:</span></td>
    <td width="60%">
        <?= CBPDocument::ShowParameterField('text', 'json_data', $arCurrentValues['json_data'] ?? '', ['rows' => 5, 'cols' => 40]) ?>
        <small>Обычно: значение текстового поля смарт-процесса с JSON-массивом процессов.</small>
    </td>
</tr>
<tr>
    <td align="right" width="40%"><span>Формат файла:</span></td>
    <td width="60%">
        <select name="format">
            <option value="excel"<?= $format === 'excel' ? ' selected' : '' ?>>Excel (.xlsx)</option>
            <option value="word"<?= $format === 'word' ? ' selected' : '' ?>>Word (.docx, через генератор документов)</option>
            <option value="both"<?= $format === 'both' ? ' selected' : '' ?>>Excel и Word</option>
        </select>
    </td>
</tr>
<tr>
    <td align="right" width="40%"><span>ID папки на Диске для файла:</span></td>
    <td width="60%">
        <?= CBPDocument::ShowParameterField('string', 'disk_folder_id', $arCurrentValues['disk_folder_id'] ?? '', ['size' => 15]) ?>
        <small>Число. Куда сохранить сгенерированный файл. Пусто: берётся папка из настроек модуля luggar.docgen.</small>
    </td>
</tr>
<tr>
    <td align="right" width="40%"><span>Текст утверждения документа:</span></td>
    <td width="60%">
        <?= CBPDocument::ShowParameterField('string', 'approval_text', $arCurrentValues['approval_text'] ?? '', ['size' => 15]) ?>
    </td>
</tr>
<tr>
    <td align="right" width="40%"><span>Номер документа:</span></td>
    <td width="60%">
        <?= CBPDocument::ShowParameterField('string', 'doc_number', $arCurrentValues['doc_number'] ?? '', ['size' => 15]) ?>
    </td>
</tr>
<tr>
    <td align="right" width="40%"><span>Дата документа:</span></td>
    <td width="60%">
        <?= CBPDocument::ShowParameterField('string', 'doc_date', $arCurrentValues['doc_date'] ?? '', ['size' => 15]) ?>
    </td>
</tr>
<tr>
    <td align="right" width="40%"><span>Подпись в заголовке (необязательно):</span></td>
    <td width="60%">
        <?= CBPDocument::ShowParameterField('string', 'period_text', $arCurrentValues['period_text'] ?? '', ['size' => 40]) ?>
        <small>Например, «на 20.10.2026». Пусто: «на» и сегодняшняя дата.</small>
    </td>
</tr>