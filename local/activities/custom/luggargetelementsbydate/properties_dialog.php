<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true) {
    die();
}
/** @var array $arCurrentValues */

$row = function ($label, $html, $hint = '') {
    echo '<tr><td align="right" width="30%" valign="top"><span>' . $label . ':</span></td><td width="70%">' . $html;
    if ($hint !== '') {
        echo '<div style="color:#777;font-size:11px;margin-top:3px;line-height:1.4">' . $hint . '</div>';
    }
    echo '</td></tr>';
};
$field = function ($type, $name, $params = []) use ($arCurrentValues) {
    return CBPDocument::ShowParameterField($type, $name, $arCurrentValues[$name] ?? '', $params);
};
$select = function ($name, $options) use ($arCurrentValues) {
    $h = '<select name="' . $name . '">';
    foreach ($options as $v => $t) {
        $sel = ((string)($arCurrentValues[$name] ?? '') === (string)$v) ? ' selected' : '';
        $h .= '<option value="' . htmlspecialcharsbx($v) . '"' . $sel . '>' . htmlspecialcharsbx($t) . '</option>';
    }
    return $h . '</select>';
};

$filterHint = 'JSON в формате фильтра CIBlockElement::GetList. Выражения {=Template:..} пишите внутри кавычек.<br>'
    . 'Примеры: <code>{"=PROPERTY_STATUS":"Оплачен"}</code>; <code>{"&gt;=PROPERTY_PAYDATE":"@ymd:{=Template:Date}","&lt;=PROPERTY_PAYDATE":"@ymd_end:{=Template:Date}"}</code>; '
    . '<code>{"=PROPERTY_REESTR":false}</code> (поле пусто).<br>'
    . 'Макросы дат: <b>@ymd:</b> → 2026-11-03 (свойства), <b>@ymd_end:</b> → 2026-11-03 23:59:59, '
    . '<b>@site:</b>/<b>@site_end:</b> → начало/конец дня в формате сайта (для DATE_CREATE и других полей).';
?>
<table class="adm-detail-content-table edit-table">
<?php
$row('ID списка (инфоблока)', $field('string', 'IblockId', ['size' => 10]));
$row('Фильтр (JSON)', $field('text', 'Filter', ['rows' => 7, 'cols' => 60]), $filterHint);
$row('Поля результата', $field('text', 'Fields', ['rows' => 8, 'cols' => 60]),
    'По строке «ключ=источник»: <code>id=ID</code>, <code>dognum=PROPERTY_DOGNUM</code>, <code>sum=PROPERTY_SUM</code>. '
    . 'Для свойств-списков: <code>PROPERTY_КОД:ENUM_ID</code> или <code>:XML_ID</code>. Строки с # игнорируются.');
$row('Сортировка', $field('string', 'SortBy', ['size' => 20]) . ' ' . $select('SortOrder', ['ASC' => 'по возрастанию', 'DESC' => 'по убыванию']));
$row('Максимум элементов', $field('string', 'Limit', ['size' => 8]));
$row('Журнал в /upload/luggar_getelements.log', $select('Debug', ['N' => 'Нет', 'Y' => 'Да']));
?>
</table>
