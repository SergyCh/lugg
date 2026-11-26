<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true) {
    die();
}

$arActivityDescription = [
    'NAME' => 'Луггар: Получить элементы списка по фильтру',
    'DESCRIPTION' => 'Выбирает элементы списка (инфоблока) по произвольному JSON-фильтру. Возвращает JSON-массив строк, ID и количество.',
    'TYPE' => 'activity',
    'CLASS' => 'LuggarGetElementsByDate',
    'JSCLASS' => 'BizProcActivity',
    'CATEGORY' => [
    			'ID' => 'other',
            	'OWN_ID' => 'luggar',
            	'OWN_NAME' => 'Луггар',
    	],
    'RETURN' => [
        'ElementsJson' => [
            'NAME' => 'Найденные элементы (JSON-массив)',
            'TYPE' => 'text',
        ],
        'ElementIds' => [
            'NAME' => 'ID найденных элементов',
            'TYPE' => 'int',
            'MULTIPLE' => 'Y',
        ],
        'ElementIdsString' => [
            'NAME' => 'ID найденных элементов (через запятую)',
            'TYPE' => 'string',
        ],
        'Count' => [
            'NAME' => 'Количество найденных',
            'TYPE' => 'int',
        ],
        'ErrorText' => [
            'NAME' => 'Текст ошибки/предупреждения',
            'TYPE' => 'string',
        ],
    ],
];
