<?
require($_SERVER["DOCUMENT_ROOT"]."/bitrix/header.php");
$APPLICATION->SetTitle("");
IncludeModuleLangFile($_SERVER["DOCUMENT_ROOT"]."/bitrix/modules/intranet/public/company/vis_structure.php");
$APPLICATION->SetTitle(GetMessage("COMPANY_TITLE"));
$APPLICATION->AddChainItem(GetMessage("COMPANY_TITLE"), "vis_structure.php");
?><?$APPLICATION->IncludeComponent(
	"bitrix:intranet.structure.visual",
	"",
	Array(
		"CACHE_TIME" => "2592000",
		"CACHE_TYPE" => "A",
		"DETAIL_URL" => "/company/structure.php?set_filter_structure=Y&structure_UF_DEPARTMENT=#ID#",
		"NAME_TEMPLATE" => "",
		"PM_URL" => "/company/personal/messages/chat/#ID#/",
		"PROFILE_URL" => "/company/personal/user/#ID#/",
		"SHOW_LOGIN" => "Y",
		"USE_USER_LINK" => "Y"
	)
);?><?require($_SERVER["DOCUMENT_ROOT"]."/bitrix/footer.php");?>