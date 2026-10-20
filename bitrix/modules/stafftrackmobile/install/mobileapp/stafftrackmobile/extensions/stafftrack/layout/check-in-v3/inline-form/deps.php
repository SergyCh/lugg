<?php

return [
	'extensions' => [
		'asset-manager',
		'debug/prism',
		'layout/polyfill',
		'loc',
		'require-lazy',
		'rest', // @keep
		'rest/run-action-executor',
		'statemanager/redux/slices/users',
		'statemanager/redux/store',
		'tokens',
		'type',
		'ui-system/blocks/avatar',
		'ui-system/blocks/chips/chip-status',
		'ui-system/layout/card',
		'ui-system/typography/text',
		'utils/enums/style',
		'utils/geo',
		'utils/test',
		'utils/url',
		'utils/validation',
		'stafftrack:check-in-v3/cache',
		'stafftrack:check-in-v3/current-location',
		'stafftrack:check-in-v3/enums',
		'stafftrack:feature',
		'stafftrack:layout/check-in-v3/compact-disabled-geo-view',
		'stafftrack:statemanager/redux/slices/check-in',
	],
	'bundle' => [
		'./src/api',
		'./src/draft',
		'./src/geo-controller',
		'./src/inline-view',
		'./src/payload',
	],
];
