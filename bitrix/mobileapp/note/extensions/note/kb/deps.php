<?php

return [
	'extensions' => [
		'apptheme',
		'in-app-url',
		'loc',
		'media-gallery',
		'toast',
		'tokens',
		'type',

		'assets/icons',

		'layout/pure-component',
		'layout/ui/loaders/spinner',

		'files/entry',

		'native/filesystem',

		'uploader/client',

		'utils/file',
		'utils/test',
		'utils/uri',
		'utils/url',
		'utils/uuid',

		'note:kb/url-guard',
	],
	'bundle' => [
		'./src/bridge',
		'./src/const',
		'./src/file-picker',
		'./src/file-viewer',
		'./src/nav-state',
		'./src/opener',
		'./src/picked-files',
		'./src/screen',
		'./src/text-file',
		'./src/uploads',
	],
];
