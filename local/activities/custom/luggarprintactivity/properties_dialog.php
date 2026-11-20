<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

/** @var \Bitrix\Bizproc\Activity\PropertiesDialog $dialog */

foreach ($dialog->getMap() as $fieldId => $field):
?>
<tr>
	<td align="right" width="40%">
		<?php if (!empty($field['Required'])): ?><span class="adm-required-field"><?php endif; ?>
		<?= htmlspecialcharsbx($field['Name']) ?>:
		<?php if (!empty($field['Required'])): ?></span><?php endif; ?>
	</td>
	<td width="60%">
		<?= $dialog->renderFieldControl($field) ?>
		<?php if (!empty($field['Description'])): ?>
			<br><small style="color:#888"><?= htmlspecialcharsbx($field['Description']) ?></small>
		<?php endif; ?>
	</td>
</tr>
<?php endforeach; ?>
