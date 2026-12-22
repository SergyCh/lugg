<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}
/** @var array $arCurrentValues */
/** @var array<string,string> $printers */
/** @var string $printersError */

$h = static fn ($s) => htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
$current = trim((string)($arCurrentValues['printer'] ?? ''));
$inList = $current !== '' && isset($printers[$current]);
$sides = \Luggar\DocGen\Printing\CupsPrinter::SIDES;
?>
<tr>
	<td align="right" width="40%"><span class="adm-required-field">Файл PDF:</span></td>
	<td width="60%">
		<?= CBPDocument::ShowParameterField('string', 'file', $arCurrentValues['file'] ?? '', ['size' => 40]) ?>
		<br><small>ID файла или объекта Диска: поле документа, переменная или ID из другого активити (например, ID PDF с Диска).</small>
	</td>
</tr>
<tr>
	<td align="right" width="40%"><span class="adm-required-field">Принтер:</span></td>
	<td width="60%">
		<select name="printer_select">
			<option value="">— выберите принтер —</option>
			<?php foreach ($printers as $name => $label): ?>
				<option value="<?= $h($name) ?>"<?= $inList && $current === $name ? ' selected' : '' ?>><?= $h($label) ?></option>
			<?php endforeach; ?>
		</select>
		<?php if ($printersError !== ''): ?>
			<br><small style="color:#c00">Список принтеров не получен: <?= $h($printersError) ?>. Введите имя очереди вручную.</small>
		<?php endif; ?>
		<br>Или имя очереди / переменная:
		<?= CBPDocument::ShowParameterField('string', 'printer', $inList ? '' : $current, ['size' => 30]) ?>
		<br><small>Если заполнено поле ниже, оно главнее списка.</small>
	</td>
</tr>
<tr>
	<td align="right" width="40%">Копий:</td>
	<td width="60%"><?= CBPDocument::ShowParameterField('string', 'copies', $arCurrentValues['copies'] ?? '1', ['size' => 5]) ?></td>
</tr>
<tr>
	<td align="right" width="40%">Сторонность:</td>
	<td width="60%">
		<select name="sides">
			<?php foreach ($sides as $value => $label): ?>
				<option value="<?= $h($value) ?>"<?= ($arCurrentValues['sides'] ?? '') === $value ? ' selected' : '' ?>><?= $h($label) ?></option>
			<?php endforeach; ?>
		</select>
	</td>
</tr>
<tr>
	<td align="right" width="40%">Название задания:</td>
	<td width="60%"><?= CBPDocument::ShowParameterField('string', 'job_title', $arCurrentValues['job_title'] ?? '', ['size' => 40]) ?></td>
</tr>
<tr>
	<td align="right" width="40%">Ждать завершения, секунд:</td>
	<td width="60%">
		<?= CBPDocument::ShowParameterField('string', 'wait_seconds', $arCurrentValues['wait_seconds'] ?? '0', ['size' => 5]) ?>
		<br><small>0 — не ждать: успех означает, что CUPS принял задание. Больше нуля: ждать, пока задание уйдёт из очереди (до 600 с).</small>
	</td>
</tr>
