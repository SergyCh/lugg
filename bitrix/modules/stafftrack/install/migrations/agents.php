<?php

$agent = \Bitrix\Main\UpdateSystem\Migration::getInstance()->agent();

$agent->add('Bitrix\StaffTrack\Agent\ClearGeoAgent::run();', 86400, false);
$agent->add('Bitrix\StaffTrack\Infrastructure\Agent\CheckIn\BacklogAggregateAgent::run();', 86400, false);
$agent->add('Bitrix\StaffTrack\Infrastructure\Agent\CheckIn\AddressCleanupAgent::run();', 86400, false);
$agent->add('Bitrix\StaffTrack\Infrastructure\Agent\CheckIn\ClearCheckInGeoAgent::run();', 86400, false);
