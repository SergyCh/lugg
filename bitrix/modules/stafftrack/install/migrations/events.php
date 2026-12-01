<?php

use Bitrix\StaffTrack\Internal\Integration\Iblock\EventHandler\DepartmentSectionHandler;

$event = \Bitrix\Main\UpdateSystem\Migration::getInstance()->event();

$event
	->register('timeman', 'OnAfterTMDayStart', '\Bitrix\StaffTrack\Integration\Timeman\WorkDayService', 'onAfterTmDayStart')
	->register('mobile', 'onDeeplinkPayloadIssued', '\Bitrix\StaffTrack\Internal\Service\CheckIn\HandoffIntentService', 'onDeeplinkPayloadIssued')
	->register('mobile', 'onOneTimeHashRemoved', '\Bitrix\StaffTrack\Internal\Service\CheckIn\HandoffIntentService', 'onOneTimeHashRemoved')
	->register('intranet', 'onInitSummaryProviders', '\Bitrix\StaffTrack\Internal\Integration\Intranet\EventHandler\InitSummaryProviders', 'onInitSummaryProviders')
	// after humanresources, which follows the section into its department with the default sort
	->register(
		'iblock',
		'OnAfterIBlockSectionAdd',
		DepartmentSectionHandler::class,
		'onAfterIBlockSectionAdd',
		200,
	)
	->register(
		'iblock',
		'OnAfterIBlockSectionUpdate',
		DepartmentSectionHandler::class,
		'onAfterIBlockSectionUpdate',
		200,
	)
	->register(
		'iblock',
		'OnAfterIBlockSectionDelete',
		DepartmentSectionHandler::class,
		'onAfterIBlockSectionDelete',
		200,
	)
	->registerCompatible(
		'im',
		'OnBeforeConfirmNotify',
		'\Bitrix\StaffTrack\Internal\Integration\Im\EventHandler\OfficeAccessConfirmHandler',
		'onBeforeConfirmNotify',
	)
	->registerCompatible(
		'im',
		'OnGetNotifySchema',
		'\Bitrix\StaffTrack\Internal\Integration\Im\EventHandler\NotifySchemaHandler',
		'onGetNotifySchema',
	)
	->registerCompatible(
		'main',
		'OnAfterUserUpdate',
		'\Bitrix\StaffTrack\Internal\Integration\Main\EventHandler\UserEventHandler',
		'onAfterUserUpdate',
	)
;
