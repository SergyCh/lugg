<?php

return [
	'extensions' => [
		'asset-manager',
		'layout/pure-component',
		'loc',
		'rest',
		'rest/run-action-executor',
		'tokens',
		'ui-system/blocks/link',
		'ui-system/blocks/status-block',
		'ui-system/form/buttons/button',
		'ui-system/layout/box',
		'ui-system/layout/dialog-footer',
		'utils/test',
		'utils/validation',
		'statemanager/redux/store',
		'stafftrack:statemanager/redux/slices/settings',
	],
	'bundle' => [
		'./src/api',
	],
];
