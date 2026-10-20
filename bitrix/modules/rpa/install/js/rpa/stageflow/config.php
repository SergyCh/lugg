<?
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

return [
	'css' => [
		'/bitrix/js/rpa/stageflow/src/stageflow.css'
	],
	'js' => '/bitrix/js/rpa/stageflow/dist/stageflow.bundle.js',
	'rel' => [
		'main.core',
		'rpa.manager',
	],
	'skip_core' => false,
];