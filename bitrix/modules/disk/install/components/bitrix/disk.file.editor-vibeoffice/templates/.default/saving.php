<?php

/** @var $this CBitrixComponentTemplate */
/** @var array $arParams */
/** @var array $arResult */
/** @global CMain $APPLICATION */
/** @var CBitrixComponentTemplate $this */
/** @var BaseComponent $component */

use Bitrix\Disk\Internals\BaseComponent;
use Bitrix\Main\Loader;
use Bitrix\Main\Localization\Loc;
use Bitrix\Main\UI\Extension;
use Bitrix\UI\Buttons\Button;
use Bitrix\UI\Buttons\Color;
use Bitrix\UI\Buttons\Size;
use Bitrix\UI\Buttons\Tag;

if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}
Loc::loadLanguageFile(__DIR__ . '/template.php');

// Extension::load() only queues the assets: the namespace of the button classes is registered by the
// module itself, and this screen is drawn on the failure path, where a fatal costs the most.
Loader::includeModule('ui');

/** @var array $arResult */
Extension::load([
	'ui.design-tokens',
	'ui.fonts.opensans',
	'ui.buttons',
]);

$containerId = 'saving-' . $this->randString();
$headerText = Loc::getMessage('DISK_FILE_EDITOR_VIBEOFFICE_HEADER_MODE_VIEW');

$title = Loc::getMessage('DISK_FILE_EDITOR_VIBEOFFICE_SAVING_TITLE');
$description = Loc::getMessage('DISK_FILE_EDITOR_VIBEOFFICE_SAVING_DESCR');

// The platform needs time, not another action of the reader: the button asks the page for itself
// again, and the shell repeats the open with the whole retry budget of the controller.
$retryButton = new Button([
	'text' => Loc::getMessage('DISK_FILE_EDITOR_VIBEOFFICE_SAVING_RETRY'),
	'tag' => Tag::BUTTON,
	'color' => Color::PRIMARY,
	'size' => Size::LARGE,
]);
$retryButton
	->addClass('disk-fe-vo-saving-retry')
	->addAttribute('type', 'button')
	->addAttribute('onclick', 'location.reload()')
	->addAttribute('data-testid', 'disk-vibeoffice-saving-retry')
;
?>
<div data-id="<?= $containerId ?>-wrapper">
	<div class="disk-fe-office-header">
		<div class="disk-fe-office-header-left">
			<div class="disk-fe-office-header-mode">
				<span class="disk-fe-office-header-mode-text"><?= $headerText ?></span>
			</div>
		</div>
	</div>
	<div data-id="<?= $containerId ?>" style="height: calc(100vh - 70px)">
		<div
			class="disk-fe-vo-saving"
			data-id="<?= $containerId ?>-base"
			data-testid="disk-vibeoffice-saving"
		>
			<h1 class="disk-fe-vo-saving-title"><?= $title ?></h1>
			<div class="disk-fe-vo-saving-desc"><?= $description ?></div>
			<?= $retryButton->render(false) ?>
		</div>
	</div>
</div>
