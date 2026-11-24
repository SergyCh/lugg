<?php

if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

/** @var array $arCurrentValues */
/** @var array $arDocumentFields */

$fieldSelect = function (string $name, array $fields, $current, bool $onlyUsers = false, bool $emptyAllowed = false)
{
	$html = '<select name="' . htmlspecialcharsbx($name) . '">';
	if ($emptyAllowed)
	{
		$html .= '<option value="">(не заполнять)</option>';
	}
	foreach ($fields as $code => $field)
	{
		if (strpos($code, 'PROPERTY_') !== 0)
		{
			continue;
		}
		if ($onlyUsers && ($field['Type'] ?? '') !== 'user')
		{
			continue;
		}
		$html .= '<option value="' . htmlspecialcharsbx($code) . '"'
			. ($code === $current ? ' selected' : '') . '>'
			. htmlspecialcharsbx(($field['Name'] ?? $code) . ' [' . $code . ']') . '</option>';
	}

	return $html . '</select>';
};
?>
<tr>
	<td align="right" width="40%"><span class="adm-required-field">Поле с составом согласующих:</span></td>
	<td width="60%"><?= $fieldSelect('approvers_field', $arDocumentFields, $arCurrentValues['approvers_field'] ?? '', true) ?></td>
</tr>
<tr>
	<td align="right" width="40%"><span class="adm-required-field">Название задания:</span></td>
	<td width="60%"><?= CBPDocument::ShowParameterField('string', 'approve_name', $arCurrentValues['approve_name'] ?? '', ['size' => 50]) ?></td>
</tr>
<tr>
	<td align="right" width="40%" valign="top">Описание задания:</td>
	<td width="60%"><?= CBPDocument::ShowParameterField('text', 'approve_description', $arCurrentValues['approve_description'] ?? '', ['rows' => 7, 'cols' => 40]) ?></td>
</tr>
<tr>
	<td align="right" width="40%">Кнопка «согласовано»:</td>
	<td width="60%"><?= CBPDocument::ShowParameterField('string', 'task_button1_message', $arCurrentValues['task_button1_message'] ?? '', ['size' => 30]) ?></td>
</tr>
<tr>
	<td align="right" width="40%">Режим «только подписать»:</td>
	<td width="60%">
		<select name="sign_only">
			<option value="N"<?= ($arCurrentValues['sign_only'] ?? 'N') !== 'Y' ? ' selected' : '' ?>>Нет — есть кнопка доработки</option>
			<option value="Y"<?= ($arCurrentValues['sign_only'] ?? '') === 'Y' ? ' selected' : '' ?>>Да — одна кнопка, без доработки</option>
		</select>
	</td>
</tr>
<tr>
	<td align="right" width="40%">Кнопка «на доработку»:</td>
	<td width="60%"><?= CBPDocument::ShowParameterField('string', 'task_button2_message', $arCurrentValues['task_button2_message'] ?? '', ['size' => 30]) ?></td>
</tr>
<tr>
	<td align="right" width="40%">Порядок согласования:</td>
	<td width="60%">
		<?php $seq = $arCurrentValues['sequential'] ?? 'N'; ?>
		<select name="sequential">
			<option value="N"<?= $seq !== 'Y' ? ' selected' : '' ?>>Параллельно (задания всем сразу)</option>
			<option value="Y"<?= $seq === 'Y' ? ' selected' : '' ?>>Последовательно (по очереди, в порядке поля состава)</option>
		</select>
	</td>
</tr>
<tr>
	<td align="right" width="40%">Всегда в конце очереди:</td>
	<td width="60%">
		<?= CBPDocument::ShowParameterField('text', 'tail_users', $arCurrentValues['tail_users'] ?? '', ['rows' => 2, 'cols' => 40]) ?>
		<small>Пользователи (по одному в строке, например {=GlobalVar:...}), которые идут последними в заданном порядке, если они есть в составе.</small>
	</td>
</tr>
<tr>
	<td align="right" width="40%">Не выдавать задание:</td>
	<td width="60%">
		<?= CBPDocument::ShowParameterField('text', 'exclude_users', $arCurrentValues['exclude_users'] ?? '', ['rows' => 2, 'cols' => 40]) ?>
		<small>Пользователи (по одному в строке, например {=GlobalVar:...}), которые не получают задание, даже если есть в поле состава.</small>
	</td>
</tr>
<tr>
	<td align="right" width="40%">Напоминание через N рабочих дней:</td>
	<td width="60%">
		<?= CBPDocument::ShowParameterField('string', 'reminder_days', $arCurrentValues['reminder_days'] ?? '', ['size' => 5]) ?>
		<small>0 или пусто: без напоминаний. Отправляется одно напоминание, если задание не выполнено.</small>
	</td>
</tr>
<tr>
	<td align="right" width="40%">Делегирование задания:</td>
	<td width="60%">
		<?php $deleg = (string)($arCurrentValues['delegation_type'] ?? '0'); ?>
		<select name="delegation_type">
			<option value="0"<?= ($deleg === '0' || $deleg === '') ? ' selected' : '' ?>>Нельзя (кнопки «Делегировать» нет)</option>
			<option value="1"<?= $deleg === '1' ? ' selected' : '' ?>>Только подчинённым</option>
			<option value="2"<?= $deleg === '2' ? ' selected' : '' ?>>Любому сотруднику</option>
		</select>
	</td>
</tr>
<tr>
	<td align="right" width="40%">Подпись поля комментария:</td>
	<td width="60%"><?= CBPDocument::ShowParameterField('string', 'comment_label_message', $arCurrentValues['comment_label_message'] ?? '', ['size' => 30]) ?></td>
</tr>
<tr>
	<td align="right" width="40%">Показывать комментарий:</td>
	<td width="60%">
		<select name="show_comment">
			<option value="Y"<?= ($arCurrentValues['show_comment'] ?? 'Y') !== 'N' ? ' selected' : '' ?>>Да</option>
			<option value="N"<?= ($arCurrentValues['show_comment'] ?? '') === 'N' ? ' selected' : '' ?>>Нет</option>
		</select>
	</td>
</tr>
<tr>
	<td align="right" width="40%">Комментарий обязателен:</td>
	<td width="60%">
		<?php $req = $arCurrentValues['comment_required'] ?? 'N'; ?>
		<select name="comment_required">
			<option value="N"<?= $req === 'N' ? ' selected' : '' ?>>Нет</option>
			<option value="Y"<?= $req === 'Y' ? ' selected' : '' ?>>Всегда</option>
			<option value="YA"<?= $req === 'YA' ? ' selected' : '' ?>>При согласовании</option>
			<option value="YR"<?= $req === 'YR' ? ' selected' : '' ?>>При отправке на доработку</option>
		</select>
	</td>
</tr>
<tr>
	<td align="right" width="40%">Поле «Ожидает у»:</td>
	<td width="60%"><?= $fieldSelect('pending_field', $arDocumentFields, $arCurrentValues['pending_field'] ?? '', true, true) ?></td>
</tr>
<tr>
	<td align="right" width="40%">Поле «Согласовали»:</td>
	<td width="60%"><?= $fieldSelect('done_field', $arDocumentFields, $arCurrentValues['done_field'] ?? '', true, true) ?></td>
</tr>
<tr>
	<td align="right" width="40%">Поле «История» (текст):</td>
	<td width="60%"><?= $fieldSelect('history_field', $arDocumentFields, $arCurrentValues['history_field'] ?? '', false, true) ?></td>
</tr>
<tr>
	<td align="right" width="40%">Служебное поле «адрес» (текст):</td>
	<td width="60%"><?= $fieldSelect('route_field', $arDocumentFields, $arCurrentValues['route_field'] ?? '', false, true) ?></td>
</tr>
<tr>
	<td align="right" width="40%">Поле «Журнал решений» (текст, JSON):</td>
	<td width="60%"><?= $fieldSelect('log_field', $arDocumentFields, $arCurrentValues['log_field'] ?? '', false, true) ?></td>
</tr>
<tr>
	<td align="right" width="40%">Поле «Завершить досрочно» (Y):</td>
	<td width="60%"><?= $fieldSelect('cancel_field', $arDocumentFields, $arCurrentValues['cancel_field'] ?? '', false, true) ?></td>
</tr>
<tr>
	<td align="right" width="40%">Поле «Сбросить голоса при доработке» (Y):</td>
	<td width="60%"><?= $fieldSelect('reset_field', $arDocumentFields, $arCurrentValues['reset_field'] ?? '', false, true) ?></td>
</tr>
