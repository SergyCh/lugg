<?php

$event = \Bitrix\Main\UpdateSystem\Migration::getInstance()->event();

$event
	->register('mobileapp', 'onJNComponentWorkspaceGet', \Bitrix\StaffTrackMobile\Workspace::class, 'getPath')
	->register('mobile', 'onBeforeTabsGet', \Bitrix\StaffTrackMobile\Internal\CheckInTab::class, 'onBeforeTabsGet')
	->register(
		'timeman',
		'OnFullReportSaved',
		\Bitrix\StaffTrackMobile\Internal\Integration\Timeman\EventHandler\FullReportSavedHandler::class,
		'onFullReportSaved',
	)
;
