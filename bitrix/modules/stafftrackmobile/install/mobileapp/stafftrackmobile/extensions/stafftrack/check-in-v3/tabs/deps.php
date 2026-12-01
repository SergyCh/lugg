<?php

return [
	'extensions' => [
		'native/memorystore',
		'require-lazy',
		'type',
		'utils/type',
		'stafftrack:check-in-v3/analytics',
		'stafftrack:check-in-v3/intro-clip',
		'stafftrack:check-in-v3/work-report-counter',
		'stafftrack:layout/check-in-v3/tabs/shifts/stub', // @keep
		'stafftrack:layout/check-in-v3/tabs/offices/stub', // @keep
		'stafftrack:layout/check-in-v3/tabs/work-reports/stub', // @keep
		'stafftrack:layout/check-in-v3/tabs/work-days/stub', // @keep
	],
	'bundle' => [
		'./src/tab-id',
	],
];
