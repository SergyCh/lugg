<?php
namespace Luggar\DocGen\Registry;

/**
 * Описание колонок реестра: ключ в JSON, заголовок, тип, ширина, суммировать ли в итоге.
 * Заголовки можно менять здесь без правок остального кода.
 *
 * Типы: text, id, date, number.
 * Заголовки «МВЗ», «Оплата» и «Статья расхода» выбраны по именам ключей (mestovz, payment, rashod): ПРОВЕРИТЬ смысл.
 */
class RegistryColumns
{
    public static function definitions(): array
    {
        return [
            ['key' => 'mestovz',     'label' => 'МВЗ',            'type' => 'text',   'width' => 26],
            ['key' => 'id',          'label' => 'ID процесса',    'type' => 'id',     'width' => 13],
            ['key' => 'dognum',      'label' => 'Договор',        'type' => 'text',   'width' => 48],
            ['key' => 'paymentdate', 'label' => 'Дата оплаты',    'type' => 'date',   'width' => 14],
            ['key' => 'kontragent',  'label' => 'Контрагент',     'type' => 'text',   'width' => 32],
            ['key' => 'sum',         'label' => 'Сумма',          'type' => 'number', 'width' => 16, 'sum' => true],
            ['key' => 'payment',     'label' => 'Оплата',         'type' => 'text',   'width' => 18],
            ['key' => 'rashod',      'label' => 'Статья расхода', 'type' => 'text',   'width' => 20],
        ];
    }
}
