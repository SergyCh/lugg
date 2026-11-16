<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

/** @var \Bitrix\Bizproc\Activity\PropertiesDialog $dialog */
foreach ($dialog->getMap() as $fieldId => $field):
?>
<tr>
	<td align="right" width="40%" valign="top">
		<span class="<?= !empty($field['Required']) ? 'adm-detail-required-field' : '' ?>"><?= htmlspecialcharsbx($field['Name']) ?>:</span>
	</td>
	<td width="60%">
		<?= $dialog->renderFieldControl($field, $dialog->getCurrentValue($field)) ?>
	</td>
</tr>
<?php
endforeach;
