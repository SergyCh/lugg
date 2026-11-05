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
            ['key' => 'procnumber',          'label' => '№ процесса',    'type' => 'text',     'width' => 13],
            ['key' => 'kontragent',  'label' => 'Наименование контрагента',     'type' => 'text',   'width' => 32],
            ['key' => 'rashod',      'label' => 'Статья расхода', 'type' => 'text',   'width' => 20],
            ['key' => 'rest',      'label' => 'Остаток по счету на дату документа', 'type' => 'text',   'width' => 20],
            ['key' => 'title',      'label' => 'Наименование работ, услуг',        'type' => 'text',   'width' => 48],
            ['key' => 'mestovz',     'label' => 'МВЗ',            'type' => 'text',   'width' => 26],
             ['key' => 'payment',     'label' => 'Наименование расходов статьи затрат',            'type' => 'text',   'width' => 26],
            ['key' => 'paymentdate', 'label' => 'Дата оплаты',    'type' => 'date',   'width' => 14],
            ['key' => 'sum',         'label' => 'Сумма',          'type' => 'number', 'width' => 16, 'sum' => true],
        ];
    }
}
