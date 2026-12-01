<?php

return [
	'extensions' => [
		'debug/prism',
		'statemanager/redux/store',
		'statemanager/redux/batched-actions',
		'stafftrack:check-in-v3/deadline',
		'stafftrack:check-in-v3/outbox',
		'stafftrack:check-in-v3/auto-check-in/const',
		'stafftrack:check-in-v3/auto-check-in/geo-state-machine',
		'stafftrack:check-in-v3/auto-check-in/track-simplifier',
		'stafftrack:check-in-v3/auto-check-in/telemetry',
		'stafftrack:statemanager/redux/slices/check-in',
	],
];
