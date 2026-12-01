<?php

return [
	'extensions' => [
		'loc',
		'rest', // @keep
		'rest/run-action-executor',
		'tokens',
		'tourist',
		'ui-system/blocks/setting-selector',
		'ui-system/layout/card',
		'ui-system/popups/aha-moment',
		'utils/geo',
		'utils/test',
		'stafftrack:check-in-v3/analytics',
		'stafftrack:check-in-v3/launch-popups',
		'stafftrack:geo-access/hint-marks',
	],
	'bundle' => [
		'./src/access-state',
		'./src/grant',
		'./src/access-row',
		'./src/hint',
	],
];
