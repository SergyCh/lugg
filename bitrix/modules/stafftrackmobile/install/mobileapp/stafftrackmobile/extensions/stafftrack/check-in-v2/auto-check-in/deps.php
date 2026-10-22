<?php

return [
	'extensions' => [
		'stafftrack:check-in-v2/enums',
		'stafftrack:check-in-v2/auto-check-in/const',
		'stafftrack:check-in-v2/auto-check-in/check-in-sender',
		'stafftrack:check-in-v2/auto-check-in/geo-state-machine',
		'utils/geo',
		'statemanager/redux/store',
		'timeman:statemanager/redux/slices/worktime',
		'timeman:statemanager/redux/slices/worktime/utils',
	],
];
