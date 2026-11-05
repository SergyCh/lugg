<?php
if (!check_bitrix_sessid()) {
    return;
}

global $APPLICATION;

if ($exception = $APPLICATION->GetException()) {
    CAdminMessage::ShowMessage([
        'TYPE' => 'ERROR',
        'MESSAGE' => 'Ошибка установки модуля',
        'DETAILS' => $exception->GetString(),
        'HTML' => true,
    ]);
} else {
    CAdminMessage::ShowNote('Модуль установлен. Заполните настройки модуля и проверьте активити «Сформировать реестр оплат» в конструкторе БП.');
}
?>
<form action="<?= $APPLICATION->GetCurPage() ?>">
    <input type="hidden" name="lang" value="<?= LANGUAGE_ID ?>">
    <input type="submit" value="Вернуться в список модулей">
</form>
