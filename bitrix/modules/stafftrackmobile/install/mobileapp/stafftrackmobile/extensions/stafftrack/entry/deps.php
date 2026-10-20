<?php

return [
	'extensions' => [
		'loc',
		'native/memorystore',
		'rest', // @keep
		'notify',
		'require-lazy',
		'rest/run-action-executor',
		'stafftrack:data-managers/user-link-statistics-manager',
	],
	'components' => [
		'stafftrack:stafftrack.check-in', // @keep
		'stafftrack:stafftrack.check-in-v2', // @keep
		'stafftrack:stafftrack.check-in-v3', // @keep
		'stafftrack:stafftrack.user-statistics', // @keep
	],
];
