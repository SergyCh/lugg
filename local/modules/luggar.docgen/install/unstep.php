<?php
if (!check_bitrix_sessid()) {
    return;
}

global $APPLICATION;

CAdminMessage::ShowNote('Модуль удалён. Настройки модуля сохранены в базе.');
?>
<form action="<?= $APPLICATION->GetCurPage() ?>">
    <input type="hidden" name="lang" value="<?= LANGUAGE_ID ?>">
    <input type="submit" value="Вернуться в список модулей">
</form>
