<?php

require($_SERVER['DOCUMENT_ROOT'] . '/bitrix/header.php');
global $APPLICATION;

if (\Bitrix\Main\Loader::includeModule('biconnector'))
{
	$APPLICATION->IncludeComponent(
		'bitrix:biconnector.apachesuperset.dashboard.demo',
		'',
		[
			'REPORT_CODE' => $_REQUEST['code'] ?? '',
		]
	);
}

require($_SERVER['DOCUMENT_ROOT'] . '/bitrix/footer.php');
