<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true) {
    die();
}

$arActivityDescription = [
    'NAME' => 'Сформировать реестр оплат',
    'DESCRIPTION' => 'Берёт JSON со списком процессов, формирует реестр (Excel и/или Word), сохраняет файл на Диск и при необходимости записывает привязку в процессы.',
    'TYPE' => 'activity',
    'CLASS' => 'LuggarRegistry',
    'JSCLASS' => 'BizProcActivity',
    'CATEGORY' => [
 			'ID' => 'other',
         	'OWN_ID' => 'luggar',
         	'OWN_NAME' => 'Луггар',
 	],
    'RETURN' => [
        'FileId' => [
            'NAME' => 'ID основного файла на Диске (Excel, если создан, иначе Word)',
            'TYPE' => 'int',
        ],
        'ExcelFileId' => [
            'NAME' => 'ID файла Excel на Диске',
            'TYPE' => 'int',
        ],
        'WordFileId' => [
            'NAME' => 'ID файла Word на Диске',
            'TYPE' => 'int',
        ],
        'RowsCount' => [
            'NAME' => 'Количество процессов в реестре',
            'TYPE' => 'int',
        ],
        'TotalAmount' => [
            'NAME' => 'Сумма итого',
            'TYPE' => 'double',
        ],
        'ErrorText' => [
            'NAME' => 'Текст ошибки (пусто при успехе)',
            'TYPE' => 'string',
        ],
    ],
];
