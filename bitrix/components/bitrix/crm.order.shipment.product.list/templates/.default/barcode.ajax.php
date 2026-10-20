<?
$siteID = isset($_REQUEST['site']) ? substr(preg_replace('/[^a-z0-9_]/i', '', $_REQUEST['site']), 0, 2) : '';
if($siteID !== '')
{
	define('SITE_ID', $siteID);
}

require($_SERVER['DOCUMENT_ROOT'].'/bitrix/modules/main/include/prolog_before.php');
\Bitrix\Main\Localization\Loc::loadMessages(__FILE__);

use \Bitrix\Main\Localization\Loc;

CUtil::JSPostUnescape();

/** @var array $arParams */
/** @var array $arResult */
/** @global CMain $APPLICATION */
/** @global CDatabase $DB */
/** @var CBitrixComponentTemplate $this */
/** @var CCrmEntityPopupComponent $component */

$APPLICATION->RestartBuffer();

global $APPLICATION;

CJSCore::Init(array('date', 'popup', 'ajax', 'tooltip'));

\Bitrix\Main\Page\Asset::getInstance()->addCss('/bitrix/js/crm/css/slider.css');
\Bitrix\Main\Page\Asset::getInstance()->addCss('/bitrix/js/crm/css/crm.css');
\Bitrix\Main\Page\Asset::getInstance()->addCss('/bitrix/themes/.default/crm-entity-show.css');

\Bitrix\Main\UI\Extension::load('ui.buttons');

if(SITE_TEMPLATE_ID === 'bitrix24')
{
	\Bitrix\Main\Page\Asset::getInstance()->addCss("/bitrix/themes/.default/bitrix24/crm-entity-show.css");
}

?><!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="<?=LANGUAGE_ID ?>" lang="<?=LANGUAGE_ID ?>">
<head>
	<script type="text/javascript">
		// Prevent loading page without header and footer
		if(window === window.top)
		{
			window.location = "<?=CUtil::JSEscape($APPLICATION->GetCurPageParam('', array('IFRAME'))); ?>";
		}
	</script>
	<?$APPLICATION->ShowHead();?>
	<style>.task-iframe-popup,
		.task-iframe-popup.task-form-page,
		.task-iframe-popup.task-detail-page{
			background: #eef2f4 !important;
			padding: 0 15px 21px 21px;
		}
		.crm-iframe-popup.crm-detail-page.template-bitrix24.crm-iframe-popup-no-scroll.crm-order-shipment-product-list-barcode-wrapper{
		padding: 0 15px;
		}
		.crm-order-shipment-product-list-barcode-wrapper .crm-entity-card-container{
			width:100%;
			max-width: 500px;
		}
		.fields.crm_status select,
		.field-item input,
		.field-item select,
		.field-item textarea,
		.field-item .main-ui-control.main-ui-select,
		.field-item .main-ui-control.main-ui-multi-select,
		.uf-address-search-input,
		.crm-entity-widget-content-input,
		.crm-entity-widget-content-select,
		.crm-entity-widget-content-textarea,
		.crm-entity-widget-content-date-input,
		.crm-entity-widget-content-block-clients,
		.crm-entity-widget-content-block-requisites,
		.crm-entity-widget-content-block-recurring,
		.crm-entity-widget-resourcebook-container,
		.crm-entity-widget-content-block-multiselect select,
		.crm-entity-widget-content-block-field-textarea textarea {
			display: block;
			box-sizing: border-box;
			padding: 10px 9px;
			min-height: 39px;
			max-width: 100%;
			width: 100%;
			outline: none;
			border: 1px solid #c4c7cc;
			border-radius: 1px;
			background-color: #fff;
			color: #424956;
			font: 15px/17px "Helvetica Neue", Helvetica, Arial, sans-serif;
			transition: 220ms all ease;
		}

		.crm-entity-widget-content { padding-bottom: 15px; }
		.crm-entity-card-widget-edit {
			background-color: #fff;
		}
		.crm-entity-card-widget-edit {
			position: relative;
			z-index: 140;
			box-sizing: border-box;
			margin-bottom: 15px;
			border-radius: 1px;
			background-color: #f9fafb;
			box-shadow: 0 1px 1px 0 rgba(0, 0, 0, .04);
			transition: background-color 250ms linear;
		}
		.crm-entity-card-container-content { }
		.crm-entity-widget-content-block-title {
			position: relative;
			margin-bottom: 5px;
			color: #a3a9b1;
			font: 12px/14px "Helvetica Neue", Helvetica, Arial, sans-serif;
		}
		.crm-entity-widget-content-block-title {
			position: relative;
			margin-bottom: 5px;
			color: #a3a9b1;
			font: 12px/14px "Helvetica Neue", Helvetica, Arial, sans-serif;
		}
		.crm-entity-widget-content-block-draggable-btn-container {
			position: absolute;
			top: -4px;
			left: -3px;
			width: 21px;
			height: 22px;
		}
		.crm-entity-card-widget-edit .crm-entity-widget-content-block { padding: 0 28px 0 15px; }

		</style>
</head>
<body class="crm-iframe-popup crm-detail-page template-<?=SITE_TEMPLATE_ID?> crm-iframe-popup-no-scroll crm-order-shipment-product-list-barcode-wrapper <? $APPLICATION->ShowProperty('BodyClass'); ?>" onload="window.top.BX.onCustomEvent(window.top, 'crmEntityIframeLoad');" onunload="window.top.BX.onCustomEvent(window.top, 'crmEntityIframeUnload');">

<div class="crm-iframe-header">
	<div class="pagetitle-wrap">
		<div class="pagetitle-inner-container">
			<div class="pagetitle-menu" id="pagetitle-menu"><?
					$APPLICATION->ShowViewContent("pagetitle");
					$APPLICATION->ShowViewContent("inside_pagetitle");
				?></div>
			<div class="pagetitle">
			<span id="pagetitle" class="pagetitle-item"><?=\Bitrix\Main\Localization\Loc::getMessage('CRM_ORDER_SPLB_ENTER_BARCODES')?></span>
		</div>
	</div>
</div>

<div class="crm-iframe-workarea" id="crm-content-outer">
	<div class="crm-iframe-sidebar"><?$APPLICATION->ShowViewContent("sidebar"); ?></div>
	<div class="crm-iframe-content"><?

if (!\Bitrix\Main\Loader::includeModule('crm'))
{
	ShowError(GetMessage('CRM_MODULE_NOT_INSTALLED'));
}
elseif (!\Bitrix\Main\Loader::includeModule('sale'))
{
	ShowError(GetMessage('SALE_MODULE_NOT_INSTALLED'));
}
else
{
	$barcodes = is_array($_REQUEST['barcodes']) ? $_REQUEST['barcodes'] : [];
	$barcodes[0] = '';
	$inputTemplate =
		'<div class="crm-entity-widget-content-block-title">
			<span class="crm-entity-widget-content-block-title-text">&nbsp;</span>
		</div>
		<div class="crm-entity-widget-content-block-inner">
			<input class="crm-entity-widget-content-input" name="#BARCODE_ID#" type="text" value="#BARCODE#" onchange="onBarcodeChange(this)">
		</div>';

?>
	<form>
	<div class="crm-entity-card-container">
		<div class="crm-entity-card-container-content" id="order_shipment_document_258_editor_container">
				<div class="crm-entity-card-widget-edit">
				<div class="crm-entity-widget-content">
					<div class="crm-entity-widget-content-block crm-entity-widget-content-block-field-text" data-cid="TRACKING_NUMBER">
						<div class="crm-entity-widget-content-block-draggable-btn-container">
							<div class="crm-entity-widget-content-block-draggable-btn"></div>
						</div>
						<?foreach($barcodes as $barcodeId => $barcode):?>
							<?=str_replace(
								['#BARCODE_ID#', '#BARCODE#'],
								[$barcodeId, $barcode],
								$inputTemplate
							)?>
						<?endforeach;?>
					</div>
					<div class="crm-entity-widget-content-block"></div>
				</div>
			</div>
		</div>

		<div class="crm-entity-wrap crm-section-control-active">
			<div class="crm-entity-section crm-entity-section-control">
				<button class="ui-btn ui-btn-success" title="[Ctrl+Enter]" onclick="onSave(this); return false;"><?=Loc::getMessage('CRM_ORDER_SPLB_SAVE')?></button>
				<a href="#" class="ui-btn ui-btn-link" title="[Esc]" onclick="onCancel(this); return false;"><?=Loc::getMessage('CRM_ORDER_SPLB_CANCEL')?></a>
			</div>
		</div>
	</form>
<?
}

?></div>
</div>

<script type="text/javascript">

	console.log(<?=CUtil::PhpToJSObject($_REQUEST)?>);

	function onBarcodeChange(inputNode)
	{
		if(inputNode.name !== '0')
		{
			return;
		}

		var inputTemplate = '<?=CUtil::JSEscape($inputTemplate)?>',
			input = inputTemplate.replace('#BARCODE#', '');

		input = input.replace('#BARCODE_ID#', '0');

		inputNode.parentNode.parentNode.appendChild(
			BX.create('div', {html:
				input
			})
		);
	}

	function onSave(button)
	{
		var form = button.form,
			barcodes = {};

		for(var i = 0, l = form.elements.length - 1; i <= l; i++)
		{
			if(form.elements[i].tagName === 'INPUT' && form.elements[i].value)
			{
				barcodes[form.elements[i].name] = form.elements[i].value;
			}
		}

		window.top.BX.SidePanel.Instance.postMessage(
			window,
			'CrmOrderShipmentProductListBarcodes::Save',
			{
				basketId: '<?=$_REQUEST['basketId']?>',
				barcodes: barcodes
			}
		);

		if(typeof(top.BX.SidePanel) !== "undefined")
		{
			window.setTimeout(
				function ()
				{
					var slider = top.BX.SidePanel.Instance.getSliderByWindow(window);

					if(slider && slider.isOpen())
					{
						slider.close(false);

						setTimeout(
							function(){ slider.destroy() },
							500
						);
					}
				},
				250
			);
		}
	}

	function onCancel(e)
	{
		return BX.eventReturnFalse(e);
	}

</script>

</body>
</html><?
require($_SERVER['DOCUMENT_ROOT'].'/bitrix/modules/main/include/epilog_after.php');
die();
?>