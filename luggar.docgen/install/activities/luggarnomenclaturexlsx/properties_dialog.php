<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}
/** @var array $arCurrentValues */
$fields = [
	'file' => ['Файл номенклатуры (xlsx)', 'Например {=Document:PROPERTY_NOMENKLATURA}'],
	'upd_rows' => ['Строки УПД (табличное поле)', 'Если заполнено — СЗ по УПД, файл не читается. Например {=Document:PROPERTY_UPD_ROWS}'],
	'upd_numbers' => ['Номера УПД (запасной вариант)', 'Используется, если табличное поле не задано'],
	'upd_qty' => ['Количество по УПД', 'Например {=Document:PROPERTY_UPD_KOLICHESTVO}'],
	'upd_directions' => ['Направление расхода', 'Например {=Document:PROPERTY_UPD_NAPRAVLENIE}'],
	'mode_field' => ['Поле «Вид таблицы позиций»', 'Код поля заявки: PROPERTY_VID_TABLICY_POZICIY. Вариант «Из файла…» читает все столбцы Excel'],
];
foreach ($fields as $key => [$title, $hint]):
?>
<tr>
	<td align="right" width="40%"><?= htmlspecialcharsbx($title) ?>:</td>
	<td width="60%">
		<input type="text" name="<?= $key ?>" id="id_<?= $key ?>" size="50" value="<?= htmlspecialcharsbx((string)($arCurrentValues[$key] ?? ($key === 'mode_field' ? 'PROPERTY_VID_TABLICY_POZICIY' : ''))) ?>">
		<input type="button" value="..." onclick="BPAShowSelector('id_<?= $key ?>', 'string');">
		<br><small><?= htmlspecialcharsbx($hint) ?></small>
	</td>
</tr>
<?php endforeach; ?>
