<?if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true) die();

if(!\Bitrix\Main\Loader::includeModule('sale'))
{
	return;
}

$res = \Bitrix\Sale\Delivery\Services\Table::getList([
	'filter' => ['!=CLASS_NAME' => '\Bitrix\Sale\Delivery\Services\EmptyDeliveryService']
]);

if($res->fetch())
{
	return;
}

$newStoreId = 0;

if(\Bitrix\Main\Loader::includeModule('catalog'))
{
	$res = \Bitrix\Catalog\StoreTable::getList(['filter' => ["ACTIVE" => 'Y']]);

	if(!$res->fetch())
	{
		$storeImageId = 0;
		$storeImage = CFile::MakeFileArray($_SERVER["DOCUMENT_ROOT"].'/bitrix/modules/crm/install/sale/images/store.png');

		if (!empty($storeImage) && is_array($storeImage))
		{
			$storeImage['MODULE_ID'] = 'catalog';
			$storeImageId =  CFile::SaveFile($storeImage, 'catalog');
		}

		$storeFields = array(
			"TITLE" => GetMessage("CRM_CATALOG_STORE_NAME"),
			"ADDRESS" => GetMessage("CRM_CATALOG_STORE_ADR"),
			"DESCRIPTION" => GetMessage("CRM_CATALOG_STORE_DESCR"),
			"GPS_N" => GetMessage("CRM_CATALOG_STORE_GPS_N"),
			"GPS_S" => GetMessage("CRM_CATALOG_STORE_GPS_S"),
			"PHONE" => GetMessage("CRM_CATALOG_STORE_PHONE"),
			"SCHEDULE" => GetMessage("CRM_CATALOG_STORE_SCHEDULE")
		);

		if($storeImageId > 0)
		{
			$storeFields['IMAGE_ID'] = $storeImageId;
		}

		$res = \Bitrix\Catalog\StoreTable::add($storeFields);

		if($res->isSuccess())
		{
			$newStoreId = $res->getId();
		}
	}
}

$languageId = '';

if (IsModuleInstalled('bitrix24')
	&& CModule::IncludeModule('bitrix24')
	&& method_exists('CBitrix24', 'getLicensePrefix'))
{
	$languageId = CBitrix24::getLicensePrefix();
}

if ($languageId == '')
{
	$siteIterator = \Bitrix\Main\SiteTable::getList(array(
		'select' => array('LID', 'LANGUAGE_ID'),
		'filter' => array('=DEF' => 'Y', '=ACTIVE' => 'Y')
	));

	if ($site = $siteIterator->fetch())
	{
		$languageId = (string)$site['LANGUAGE_ID'];
	}
}

if ($languageId == '')
{
	$languageId = 'en';
}

if(in_array($languageId,['ru', 'by', 'kz']))
{
	$courierPrice = 500;
}
else
{
	$courierPrice = 30;
}

$defCurrency = (string)\Bitrix\Main\Config\Option::get('sale', 'default_currency', '');

$deliveryItems = [
	[
		'NAME' => GetMessage('CRM_DELIVERY_COURIER'),
		'DESCRIPTION' => GetMessage('CRM_DELIVERY_COURIER_DESCR'),
		'CLASS_NAME' => '\Bitrix\Sale\Delivery\Services\Configurable',
		'CURRENCY' => $defCurrency,
		'SORT' => 100,
		'ACTIVE' => 'Y',
		'LOGOTIP' => $_SERVER["DOCUMENT_ROOT"].'/bitrix/modules/crm/install/sale/images/courier_logo.png',
		'CONFIG' => [
			'MAIN' => [
				'PRICE' => $courierPrice,
				'CURRENCY' => $defCurrency,
				'PERIOD' => [
					'FROM' => 1,
					'TO' => 3,
					'TYPE' => 'D'
				]
			]
		]
	],
	[
		'NAME' => GetMessage('CRM_DELIVERY_PICKUP'),
		'DESCRIPTION' => GetMessage('CRM_DELIVERY_PICKUP_DESCR'),
		'CLASS_NAME' => '\Bitrix\Sale\Delivery\Services\Configurable',
		'CURRENCY' => $defCurrency,
		'SORT' => 200,
		'ACTIVE' => 'Y',
		'LOGOTIP' => $_SERVER["DOCUMENT_ROOT"].'/bitrix/modules/crm/install/sale/images/self_logo.png',
		'CONFIG' => [
			'MAIN' => [
				'PRICE' => 0,
				'CURRENCY' => $defCurrency,
				'PERIOD' => [
					'FROM' => 0,
					'TO' => 0,
					'TYPE' => 'D'
				]
			]
		]
	]
];

foreach($deliveryItems as $fields)
{
	if (file_exists($fields["LOGOTIP"]))
	{
		$fields["LOGOTIP"] = CFile::MakeFileArray($fields["LOGOTIP"]);
		$fields["LOGOTIP"]["MODULE_ID"] = "sale";
		CFile::SaveForDB($fields, "LOGOTIP", "sale/delivery/logotip");
	}

	try
	{
		if($service = \Bitrix\Sale\Delivery\Services\Manager::createObject($fields))
		{
			$fields = $service->prepareFieldsForSaving($fields);
		}
	}
	catch(\Bitrix\Main\SystemException $e)
	{
		continue;
	}

	$res = \Bitrix\Sale\Delivery\Services\Manager::add($fields);

	if($res->isSuccess())
	{
		if($fields["NAME"] == GetMessage("CRM_DELIVERY_PICKUP") && $newStoreId > 0)
		{
			\Bitrix\Sale\Delivery\ExtraServices\Manager::saveStores(
				$res->getId(),
				[$newStoreId]
			);
		}
	}
}