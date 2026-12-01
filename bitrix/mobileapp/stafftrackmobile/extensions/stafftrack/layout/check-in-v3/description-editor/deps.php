<?php

return [
	'extensions' => [
		'assets/icons',
		'bottom-sheet',
		'layout/pure-component',
		'layout/ui/fields/file',
		'layout/ui/fields/file/theme/air-compact',
		'loc',
		'module',
		'native/filesystem',
		'require-lazy',
		'tokens',
		'type',
		'ui-system/blocks/chips/chip-button',
		'ui-system/form/buttons/button',
		'ui-system/form/inputs/textarea',
		'ui-system/layout/area',
		'ui-system/layout/box',
		'ui-system/typography/text',
		'utils/file',
		'utils/function',
		'utils/page-manager', // @keep
		'utils/test',
		'utils/validation',
		'stafftrack:layout/check-in-v3/description-limit',
	],
	'bundle' => [
		'./src/description-input',
		'./src/editor-view',
		'./src/file-field',
	],
];
