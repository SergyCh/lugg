<?php
namespace Luggar\DocGen\Registry;

/**
 * Разбор JSON с процессами для реестра.
 *
 * Ожидается массив объектов: [{"mestovz":"...","id":587996,"dognum":"...","paymentdate":"05.10.2026",
 * "kontragent":"...","sum":15000.5,"payment":"...","rashod":"..."}, ...]
 * Допустимы обёртки {"items":[...]}, {"rows":[...]}, {"data":[...]}.
 * Необязательный ключ "iblock" в строке задаёт инфоблок процесса для записи привязки.
 *
 * Данные не «чинятся»: некорректный JSON даёт понятную ошибку, чтобы исправить источник.
 */
class RowsParser
{
    /**
     * @return array{rows: array<int, array>, duplicates: int[]}
     */
    public function parse(string $json): array
    {
        $json = trim(preg_replace('/^\xEF\xBB\xBF/', '', $json));
        if ($json === '') {
            throw new \RuntimeException('Поле с JSON пустое: нет процессов для реестра.');
        }

        try {
            $data = json_decode($json, true, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException $e) {
            throw new \RuntimeException(
                'Некорректный JSON: ' . $e->getMessage()
                . '. Проверьте кавычки у ключей и строк, запятые между элементами, закрывающие скобки. Начало данных: '
                . mb_substr($json, 0, 80)
            );
        }

        if (is_array($data) && !self::isList($data)) {
            foreach (['items', 'rows', 'data'] as $wrapper) {
                if (isset($data[$wrapper]) && is_array($data[$wrapper])) {
                    $data = $data[$wrapper];
                    break;
                }
            }
        }

        if (!is_array($data) || !self::isList($data)) {
            throw new \RuntimeException('JSON должен быть массивом процессов: [ {...}, {...} ].');
        }
        if (!$data) {
            throw new \RuntimeException('Массив процессов пуст.');
        }

        $rows = [];
        $seen = [];
        $duplicates = [];

        foreach ($data as $index => $item) {
            $number = $index + 1;
            if (!is_array($item) || self::isList($item)) {
                throw new \RuntimeException('Элемент №' . $number . ' не является объектом {...}.');
            }

            $id = self::toId($item['id'] ?? null);
            if ($id === 0) {
                $id = $number;
               // throw new \RuntimeException('У элемента №' . $number . ' нет корректного id.');
            }
            if (isset($seen[$id])) {
                $duplicates[] = $id;
                continue;
            }
            $seen[$id] = true;

            [$dateText, $dateYmd] = self::parseDate(self::str($item['paymentdate'] ?? ''));

            $rows[] = [
                'id' => $id,
                'procnumber' => self::str($item['procnumber'] ?? ''),
                'iblock' => self::toId($item['iblock'] ?? null),
                'mestovz' => self::str($item['mestovz'] ?? ''),
                'title' => self::str($item['title'] ?? ''),
                'paymentdate' => $dateText,
                'rashod' => "Аренда помещений",
                'paymentdate_ymd' => $dateYmd,
                'kontragent' => self::str($item['kontragent'] ?? ''),
                'sum' => self::toFloat($item['sum'] ?? 0),
                //'payment' => self::str($item['payment'] ?? ''),
                'payment' => self::str($item['rashod'] ?? ''),
            ];
        }

        return ['rows' => $rows, 'duplicates' => $duplicates];
    }

    /** Приводит «1 500,50», «1500.50|RUB», числа и пустые значения к float. */
    public static function toFloat($value): float
    {
        if (is_int($value) || is_float($value)) {
            return (float)$value;
        }
        $value = (string)$value;
        if (str_contains($value, '|')) {
            $value = explode('|', $value)[0];
        }
        $value = str_replace(["\xC2\xA0", ' '], '', $value);
        $value = str_replace(',', '.', $value);
        return is_numeric($value) ? (float)$value : 0.0;
    }

    /** @return array{0:string, 1:string} [текст для отображения (d.m.Y или как есть), Y-m-d или пусто] */
    private static function parseDate(string $value): array
    {
        if ($value === '') {
            return ['', ''];
        }

        foreach (['d.m.Y', 'Y-m-d', 'd/m/Y', 'd.m.Y H:i:s', 'Y-m-d H:i:s', 'Y-m-d\TH:i:sP'] as $format) {
            $date = \DateTime::createFromFormat('!' . $format, $value);
            $errors = \DateTime::getLastErrors();
            if ($date && (!$errors || ($errors['warning_count'] === 0 && $errors['error_count'] === 0))) {
                return [$date->format('d.m.Y'), $date->format('Y-m-d')];
            }
        }

        // Формат не распознан: показываем как есть, дату не угадываем
        return [$value, ''];
    }

    private static function toId($value): int
    {
        if (is_int($value)) {
            return $value > 0 ? $value : 0;
        }
        if (is_string($value) && ctype_digit(trim($value))) {
            return (int)trim($value);
        }
        return 0;
    }

    private static function str($value): string
    {
        if ($value === null) {
            return '';
        }
        if (is_scalar($value)) {
            return trim((string)$value);
        }
        return trim((string)json_encode($value, JSON_UNESCAPED_UNICODE));
    }

    private static function isList(array $array): bool
    {
        return $array === [] || array_keys($array) === range(0, count($array) - 1);
    }
}
