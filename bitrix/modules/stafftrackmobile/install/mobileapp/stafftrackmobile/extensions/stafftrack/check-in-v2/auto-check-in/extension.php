<?php

use Bitrix\StaffTrackMobile\Public\Features\AutoCheckInFeature;

return [
	'isAutoCheckInFeatureEnabled' => (new AutoCheckInFeature())->isEnabled(),
];
