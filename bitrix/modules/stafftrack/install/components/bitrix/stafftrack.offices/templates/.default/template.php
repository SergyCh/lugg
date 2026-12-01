<?php

if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

use Bitrix\Main\Localization\Loc;
use Bitrix\Main\Web\Json;

/** @var array $arResult */
/** @var CMain $APPLICATION */

$APPLICATION->SetTitle($arResult['PAGE_TITLE']);

if (!$arResult['IS_MAP_AVAILABLE'])
{
	\Bitrix\Main\UI\Extension::load([
		'ui.sidepanel-content',
	]);

	$stubOptions = Json::encode([
		'title' => Loc::getMessage('STAFFTRACK_OFFICES_STUB_TITLE'),
		'desc' => Loc::getMessage('STAFFTRACK_OFFICES_STUB_DESC'),
		'type' => 'notAvailable',
	]);
	?>
	<div id="stafftrack-offices-stub" data-testid="stafftrack-offices"></div>
	<script>
		BX.ready(() => {
			const stub = new BX.UI.Sidepanel.Content.StubNotAvailable(<?= $stubOptions ?>);
			stub.renderTo(document.getElementById('stafftrack-offices-stub'));
		});
	</script>
	<?php

	return;
}

\Bitrix\Main\UI\Extension::load([
	'stafftrack.offices',
]);

$searchContainerId = htmlspecialcharsbx($arResult['MAP_PARAMS']['searchContainerId']);
\Bitrix\UI\Toolbar\Facade\Toolbar::addAfterTitleHtml(
	'<div id="' . $searchContainerId . '" class="stafftrack-offices-search" data-testid="stafftrack-offices-search"></div>',
);
?>
<div class="stafftrack-offices" data-testid="stafftrack-offices">
	<div id="stafftrack-offices-map" data-testid="stafftrack-offices-map"></div>
</div>
<script>
	BX.ready(() => {
		new BX.Stafftrack.Offices(
			document.getElementById('stafftrack-offices-map'),
			<?= Json::encode($arResult['MAP_PARAMS']) ?>,
		);
	});
</script>
