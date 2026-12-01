<?php

return [
	'extensions' => [
		'layout/ui/story-slider',
		'widget-layer',
		'tokens',
		'asset-manager',
		'tourist',
		'ui-system/typography/text',
		'ui-system/typography/heading',
		'ui-system/form/buttons/button',
		'ui-system/blocks/icon',
		'loc',
		'stafftrack:check-in-v3/onboarding/const',
		'stafftrack:check-in-v3/onboarding/api',
	],
	'bundle' => [
		'./src/slides/base',
		'./src/slides-config-employee',
		'./src/slides-config',
		'./src/success-screen',
	],
];
