<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true) {
    die();
}

/** @var array $arCurrentValues */
$v = function ($key) use ($arCurrentValues) {
    return htmlspecialcharsbx((string)($arCurrentValues[$key] ?? ''));
};
$sel = function ($key, $value) use ($arCurrentValues) {
    return ((string)($arCurrentValues[$key] ?? '') === $value) ? ' selected' : '';
};
?>
<tr>
    <td align="right" width="40%"><span class="adm-required-field">ID списка (инфоблока):</span></td>
    <td width="60%"><input type="text" name="IblockId" size="10" value="<?= $v('IblockId') ?>"></td>
</tr>
<tr>
    <td align="right" width="40%" valign="top">Фильтр (JSON для CIBlockElement::GetList):</td>
    <td width="60%">
        <textarea name="Filter" rows="4" cols="50"><?= $v('Filter') ?></textarea><br>
        <small>Например: {"=PROPERTY_STATUS_REESTRA":"Ожидает"}. Для свойства-списка — ID варианта
            или ключ PROPERTY_КОД_VALUE. Даты: "@ymd:{=Document:...}"</small>
    </td>
</tr>
<tr>
    <td align="right" width="40%">Только эти ID (необязательно):</td>
    <td width="60%">
        <input type="text" name="Ids" size="40" value="<?= $v('Ids') ?>"><br>
        <small>Например {=Variable:SelectedPayments}. Если задано, но ID не пришли — результат пустой</small>
    </td>
</tr>
<tr>
    <td colspan="2" align="center"><b>Отбор по статусу бизнес-процесса</b></td>
</tr>
<tr>
    <td align="right" width="40%">ID шаблона БП:</td>
    <td width="60%">
        <input type="text" name="WorkflowTemplateId" size="10" value="<?= $v('WorkflowTemplateId') ?>"><br>
        <small>Шаблон, запущенный на элементах. Пусто — любой шаблон</small>
    </td>
</tr>
<tr>
    <td align="right" width="40%" valign="top">Статусы (каждый с новой строки):</td>
    <td width="60%">
        <textarea name="WorkflowStates" rows="3" cols="50"><?= $v('WorkflowStates') ?></textarea><br>
        <small>* — любые символы: «Формирование*», «*реестр*». Без * — точное совпадение.<br>Пусто — отбор по статусу не выполняется</small>
    </td>
</tr>
<tr>
    <td align="right" width="40%">Сравнивать по:</td>
    <td width="60%">
        <select name="WorkflowStateField">
            <option value="STATE_TITLE"<?= $sel('WorkflowStateField', 'STATE_TITLE') ?>>Текст статуса (последовательный БП)</option>
            <option value="STATE"<?= $sel('WorkflowStateField', 'STATE') ?>>Системное имя статуса (БП со статусами)</option>
        </select>
    </td>
</tr>
<tr>
    <td align="right" width="40%">Только незавершённые процессы:</td>
    <td width="60%">
        <select name="OnlyRunning">
            <option value="Y"<?= $sel('OnlyRunning', 'Y') ?>>Да</option>
            <option value="N"<?= $sel('OnlyRunning', 'N') ?>>Нет</option>
        </select>
    </td>
</tr>
<tr>
    <td colspan="2" align="center"><b>Результат</b></td>
</tr>
<tr>
    <td align="right" width="40%" valign="top">Поля (ключ=ИСТОЧНИК, построчно):</td>
    <td width="60%"><textarea name="Fields" rows="6" cols="50"><?= $v('Fields') ?></textarea></td>
</tr>
<tr>
    <td align="right" width="40%">Сортировка:</td>
    <td width="60%">
        <input type="text" name="SortBy" size="15" value="<?= $v('SortBy') ?>">
        <select name="SortOrder">
            <option value="ASC"<?= $sel('SortOrder', 'ASC') ?>>по возрастанию</option>
            <option value="DESC"<?= $sel('SortOrder', 'DESC') ?>>по убыванию</option>
        </select>
    </td>
</tr>
<tr>
    <td align="right" width="40%">Лимит:</td>
    <td width="60%"><input type="text" name="Limit" size="10" value="<?= $v('Limit') ?>"></td>
</tr>
<tr>
    <td align="right" width="40%">Отладка (лог в /upload/luggar_getelements.log):</td>
    <td width="60%">
        <select name="Debug">
            <option value="N"<?= $sel('Debug', 'N') ?>>Нет</option>
            <option value="Y"<?= $sel('Debug', 'Y') ?>>Да</option>
        </select>
    </td>
</tr>
