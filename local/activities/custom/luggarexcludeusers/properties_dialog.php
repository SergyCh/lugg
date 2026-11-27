<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}
/** @var array $arCurrentValues */
/** @var array $arDocumentFields */
$select = function (string $name, $current, callable $filter, bool $allowEmpty) use ($arDocumentFields)
{
	$html = '<select name="' . htmlspecialcharsbx($name) . '">' . ($allowEmpty ? '<option value="">(не писать)</option>' : '');
	foreach ($arDocumentFields as $code => $field)
	{
		if (!$filter($field))
		{
			continue;
		}
		$html .= '<option value="' . htmlspecialcharsbx($code) . '"' . ((string)$code === (string)$current ? ' selected' : '') . '>'
			. htmlspecialcharsbx(($field['Name'] ?? $code) . ' [' . $code . ']') . '</option>';
	}

	return $html . '</select>';
};
?>
<tr>
	<td align="right" width="40%"><span class="adm-required-field">Поле, из которого исключать:</span></td>
	<td width="60%"><?= $select('field', $arCurrentValues['field'] ?? '', static fn ($f) => ($f['Type'] ?? '') === 'user', false) ?></td>
</tr>
<tr>
	<td align="right" width="40%" valign="top"><span class="adm-required-field">Кого исключить:</span></td>
	<td width="60%">
		<?= CBPDocument::ShowParameterField('user', 'exclude_users', $arCurrentValues['exclude_users'] ?? '', ['rows' => 2, 'cols' => 40]) ?>
		<small>Пользователи, поля или выражения через «;». Например: поле «Основные согласующие» и «Автор».</small>
	</td>
</tr>
<tr>
	<td align="right" width="40%">Поле истории:</td>
	<td width="60%"><?= $select('history_field', $arCurrentValues['history_field'] ?? '', static fn ($f) => in_array($f['BaseType'] ?? $f['Type'] ?? '', ['string', 'text'], true), true) ?>
		<small>Сюда допишется строка: кого и почему исключили.</small></td>
</tr>
<tr>
	<td align="right" width="40%">Пояснение для истории:</td>
	<td width="60%"><?= CBPDocument::ShowParameterField('string', 'reason', $arCurrentValues['reason'] ?? '', ['size' => 50]) ?></td>
</tr>
