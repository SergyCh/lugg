<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}
/** @var array $arCurrentValues */
?>
<tr>
	<td align="right" width="40%"><span class="adm-required-field">Файл xlsx:</span></td>
	<td width="60%">
		<?= CBPDocument::ShowParameterField('string', 'file', $arCurrentValues['file'] ?? '', ['size' => 40]) ?>
		<small>Значение поля с файлом (например, {=Document:PROPERTY_POZICII}) или параметра процесса. Колонки находятся по заголовкам: «Позиция», «Количество», «Сумма с НДС».</small>
	</td>
</tr>
