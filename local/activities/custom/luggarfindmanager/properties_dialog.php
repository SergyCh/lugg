<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}
/** @var array $arCurrentValues */
?>
<tr>
	<td align="right" width="40%"><span class="adm-required-field">Сотрудник:</span></td>
	<td width="60%"><?= CBPDocument::ShowParameterField('user', 'user', $arCurrentValues['user'] ?? '', ['size' => 40]) ?></td>
</tr>
<tr>
	<td align="right"><span class="adm-required-field">ID группы пользователей:</span></td>
	<td><?= CBPDocument::ShowParameterField('string', 'group_id', $arCurrentValues['group_id'] ?? '', ['size' => 10]) ?>
		<small>Число (26) или «g26». Группа «БП:Руководители 1 уровня».</small></td>
</tr>
<tr>
	<td align="right">Максимум уровней вверх:</td>
	<td><?= CBPDocument::ShowParameterField('int', 'max_levels', $arCurrentValues['max_levels'] ?? 10, ['size' => 5]) ?></td>
</tr>
<tr>
	<td align="right">Учитывать заместителей:</td>
	<td>
		<select name="use_deputies">
			<option value="N"<?= ($arCurrentValues['use_deputies'] ?? 'N') !== 'Y' ? ' selected' : '' ?>>Нет</option>
			<option value="Y"<?= ($arCurrentValues['use_deputies'] ?? 'N') === 'Y' ? ' selected' : '' ?>>Да</option>
		</select>
		<br><small>Если руководитель неактивен, не в группе или отсутствует, берётся заместитель подразделения.</small>
	</td>
</tr>
