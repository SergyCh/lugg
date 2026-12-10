<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true) die();

/** @var array $arResult */
/** @var CBitrixComponentTemplate $this */
/** @global CMain $APPLICATION */

\Bitrix\Main\UI\Extension::load(['ui.alerts', 'ui.buttons', 'ui.buttons.icons', 'sidepanel']);

$exportUrl = $APPLICATION->GetCurPageParam('export=xlsx', ['export']);
$exportButton = '<a class="ui-btn ui-btn-light-border ui-btn-icon-download" href="' . htmlspecialcharsbx($exportUrl) . '"'
	. ' title="Выгрузить все отобранные задания с текущими колонками">Выгрузить в Excel</a>';

// Фильтр выводим прямо над списком: не во всех шаблонах коробки есть область 'inside_pagetitle'.
// Если захотите фильтр в шапке страницы - передайте в компонент 'FILTER_IN_TITLE' => 'Y'.
$isB24Template = (($arParams['FILTER_IN_TITLE'] ?? 'N') === 'Y');

if ($isB24Template)
{
	$this->SetViewTarget('inside_pagetitle', 100);
	echo '<div class="pagetitle-container pagetitle-flexible-space">';
}
else
{
	echo '<div style="display:flex;gap:12px;align-items:flex-start;margin-bottom:16px">';
	echo '<div style="flex:1;min-width:0">';
}

$APPLICATION->IncludeComponent('bitrix:main.ui.filter', '', [
	'FILTER_ID' => $arResult['FILTER_ID'],
	'GRID_ID' => $arResult['GRID_ID'],
	'FILTER' => $arResult['FILTER_FIELDS'],
	'ENABLE_LIVE_SEARCH' => true,
	'ENABLE_LABEL' => true,
	'DISABLE_SEARCH' => false,
]);

if ($isB24Template)
{
	echo '</div>';
	$this->EndViewTarget();
}
else
{
	echo '</div>';
	echo '<div style="flex:none">' . $exportButton . '</div>';
	echo '</div>';
}

if ($isB24Template)
{
	echo '<div style="text-align:right;margin-bottom:12px">' . $exportButton . '</div>';
}

if (!$arResult['TEMPLATE_ID']): ?>
	<div class="ui-alert ui-alert-primary" style="margin-bottom:12px">
		<span class="ui-alert-message">
			Чтобы фильтровать по полям документа (приоритет, сумма, контрагент и т.д.),
			выберите в фильтре конкретный бизнес-процесс.
		</span>
	</div>
<?php elseif (!$arResult['TEMPLATE_HAS_PROPS']): ?>
	<div class="ui-alert ui-alert-warning" style="margin-bottom:12px">
		<span class="ui-alert-message">
			У этого процесса документ не из универсального списка — доступен только базовый фильтр.
		</span>
	</div>
<?php endif;

$APPLICATION->IncludeComponent('bitrix:main.ui.grid', '', [
	'GRID_ID' => $arResult['GRID_ID'],
	'COLUMNS' => $arResult['COLUMNS'],
	'ROWS' => $arResult['GRID_ROWS'],
	'NAV_OBJECT' => $arResult['NAV'],
	'TOTAL_ROWS_COUNT' => $arResult['TOTAL'],
	'PAGE_SIZES' => [
		['NAME' => '20', 'VALUE' => '20'],
		['NAME' => '50', 'VALUE' => '50'],
		['NAME' => '100', 'VALUE' => '100'],
		['NAME' => '200', 'VALUE' => '200'],
	],
	'AJAX_MODE' => 'Y',
	'AJAX_ID' => \CAjax::getComponentID('bitrix:main.ui.grid', '.default', ''),
	'AJAX_OPTION_JUMP' => 'N',
	'AJAX_OPTION_HISTORY' => 'N',
	'SHOW_ROW_CHECKBOXES' => false,
	'SHOW_CHECK_ALL_CHECKBOXES' => false,
	'SHOW_ROW_ACTIONS_MENU' => true,
	'SHOW_GRID_SETTINGS_MENU' => true,
	'SHOW_NAVIGATION_PANEL' => true,
	'SHOW_PAGINATION' => true,
	'SHOW_SELECTED_COUNTER' => false,
	'SHOW_TOTAL_COUNTER' => true,
	'SHOW_PAGESIZE' => true,
	'SHOW_ACTION_PANEL' => false,
	'ALLOW_COLUMNS_SORT' => true,
	'ALLOW_COLUMNS_RESIZE' => true,
	'ALLOW_HORIZONTAL_SCROLL' => true,
	'ALLOW_SORT' => true,
	'ALLOW_PIN_HEADER' => true,
]);
?>
<script>
BX.ready(function () {
	var filterId = <?= CUtil::PhpToJSObject($arResult['FILTER_ID']) ?>;
	var gridId = <?= CUtil::PhpToJSObject($arResult['GRID_ID']) ?>;
	var currentTemplate = <?= CUtil::PhpToJSObject((string)$arResult['TEMPLATE_ID']) ?>;
	var currentUsers = <?= CUtil::PhpToJSObject((string)$arResult['USER_SCOPE']) ?>;

	function usersKey(value) {
		if (!value) {
			return '';
		}
		var list = (typeof value === 'object') ? Object.keys(value).map(function (k) { return value[k]; }) : [value];
		return list
			.map(function (v) { return String(v); })
			.filter(function (v) { return v !== ''; })
			.sort()
			.join(',');
	}

	// Сменили процесс или ответственного в фильтре -> набор полей фильтра другой, перезагружаем страницу целиком
	BX.addCustomEvent('Grid::updated', function (grid) {
		if (!grid || typeof grid.getId !== 'function' || grid.getId() !== gridId) {
			return;
		}
		var filter = BX.Main.filterManager ? BX.Main.filterManager.getById(filterId) : null;
		if (!filter) {
			return;
		}
		var values = filter.getFilterFieldsValues() || {};
		var selected = values.TEMPLATE_ID ? String(values.TEMPLATE_ID) : '0';
		// Сменили процесс -> другие поля документа; сменили ответственного -> другой список процессов
		var usersChanged = <?= $arResult['IS_ADMIN'] ? 'true' : 'false' ?> && usersKey(values.USER_ID) !== currentUsers;
		if (selected !== currentTemplate || usersChanged) {
			window.location.reload();
		}
	});

	// Закрыли задание в слайдере (согласовали/отклонили) -> обновляем список
	BX.addCustomEvent('SidePanel.Slider:onCloseComplete', function () {
		var grid = BX.Main.gridManager ? BX.Main.gridManager.getInstanceById(gridId) : null;
		if (grid) {
			grid.reload();
		}
	});
});
</script>
