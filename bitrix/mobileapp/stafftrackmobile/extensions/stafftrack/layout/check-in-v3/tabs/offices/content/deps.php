<?php

return [
	'extensions' => [
		'assets/icons',
		'debug/prism',
		'layout/ui/map',
		'layout/ui/search-bar',
		'loc',
		'native/memorystore',
		'require-lazy',
		'toast',
		'type',
		'ui-system/form/buttons/floating-action-button',
		'stafftrack:layout/check-in-v3/map',
		'stafftrack:layout/check-in-v3/marker-type',
		'stafftrack:layout/check-in-v3/office-detail',
		'stafftrack:layout/check-in-v3/search-empty-state',
		'stafftrack:layout/check-in-v3/tabs/offices/stub',
	],
	'bundle' => [
		'./src/marker-ids',
		'./src/office-push',
		'./src/search',
		'./src/search-resolver',
	],
];
