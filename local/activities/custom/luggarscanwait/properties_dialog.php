<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}
/** @var array $arCurrentValues */
/** @var array $arDocumentFields */
$current = (string)($arCurrentValues['scan_field'] ?? '');
?>
<tr>
	<td align="right" width="40%">Метка документа:</td>
	<td width="60%">
		<?= CBPDocument::ShowParameterField('string', 'tag', $arCurrentValues['tag'] ?? '', ['size' => 10]) ?>
		<small>Как в «Служебной записке Word» (например, SZ). Пусто: подойдёт любой скан этого процесса.</small>
	</td>
</tr>
<tr>
	<td align="right" width="40%">Поле со сканом:</td>
	<td width="60%">
		<select name="scan_field">
			<option value="">(не проверять)</option>
			<?php foreach ($arDocumentFields as $code => $field): ?>
				<?php if (!in_array($field['Type'] ?? '', ['file', 'S:DiskFile'], true)) { continue; } ?>
				<option value="<?= htmlspecialcharsbx($code) ?>"<?= (string)$code === $current ? ' selected' : '' ?>><?= htmlspecialcharsbx(($field['Name'] ?? $code) . ' [' . $code . ']') ?></option>
			<?php endforeach; ?>
		</select>
		<small>Если скан пришёл раньше, чем процесс дошёл до этого шага, и поле уже заполнено, ожидание пропускается.</small>
	</td>
</tr>
