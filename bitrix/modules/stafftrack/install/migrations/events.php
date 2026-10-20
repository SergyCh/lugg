<?php

$event = \Bitrix\Main\UpdateSystem\Migration::getInstance()->event();

$event
	->register('timeman', 'OnAfterTMDayStart', '\Bitrix\StaffTrack\Integration\Timeman\WorkDayService', 'onAfterTmDayStart')
;
