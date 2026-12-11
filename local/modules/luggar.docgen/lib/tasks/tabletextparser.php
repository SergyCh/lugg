<?php

namespace Luggar\Docgen\Tasks;

/**
 * Разбирает таблицу «Наименование / Кол-во», вставленную в строковое поле задачи одной строкой.
 *
 * Ожидаемый формат (вспомогательный столбец в Excel с формулой =A2&"|"&B2&";"):
 *     Кабель ВВГ 3х2,5|50;Болт М8|10;Труба 20 мм|3;
 *
 * Также понимает:
 *  - строки, разделённые переводами строк вместо ";";
 *  - наименование и количество через табуляцию вместо "|";
 *  - строку без "|": количеством считается последнее число ("Кабель ВВГ 50;").
 * Строка заголовка («Наименование|Кол-во») пропускается.
 *
 * Результат в формате HtmlListParser:
 *     [['title' => 'Кабель ВВГ 3х2,5 — 50', 'key' => 'кабель ввг 3х2,5', 'children' => []], ...]
 * key используется для сопоставления с существующими пунктами: при изменении количества
 * у пункта меняется текст, а отметка «выполнено» сохраняется.
 */
class TableTextParser
{
    public const ROW_SEPARATOR = ';';
    public const CELL_SEPARATOR = '|';
    public const TITLE_SEPARATOR = ' — ';

    private const MAX_TITLE_LENGTH = 255;

    /**
     * @return array|null null — текст не похож на таблицу (пусть разбирает HtmlListParser)
     */
    public static function parse(?string $value): ?array
    {
        $text = self::toPlainText((string)$value);
        if ($text === '')
        {
            return [];
        }

        $hasMarkers = mb_strpos($text, self::ROW_SEPARATOR) !== false
            || mb_strpos($text, self::CELL_SEPARATOR) !== false
            || mb_strpos($text, "\t") !== false;
        if (!$hasMarkers)
        {
            return null;
        }

        $rows = preg_split('~' . preg_quote(self::ROW_SEPARATOR, '~') . '|\R~u', $text);
        $result = [];

        foreach ($rows as $row)
        {
            $parsed = self::parseRow($row);
            if ($parsed === null)
            {
                continue;
            }

            [$name, $qty] = $parsed;
            $result[] = [
                'title' => self::buildTitle($name, $qty),
                'key' => self::key($name),
                'children' => [],
            ];
        }

        return $result ?: null;
    }

    /**
     * Ключ существующего пункта чек-листа: наименование без « — количество».
     */
    public static function keyFromTitle(string $title): string
    {
        $parts = explode(self::TITLE_SEPARATOR, $title);
        if (count($parts) > 1)
        {
            array_pop($parts);
        }
        return self::key(implode(self::TITLE_SEPARATOR, $parts));
    }

    public static function key(string $name): string
    {
        return mb_strtolower(trim(preg_replace('~\s+~u', ' ', $name)));
    }

    private static function parseRow(string $row): ?array
    {
        $row = trim($row);
        if ($row === '')
        {
            return null;
        }

        if (mb_strpos($row, self::CELL_SEPARATOR) !== false)
        {
            $cells = explode(self::CELL_SEPARATOR, $row);
            $qty = array_pop($cells);
            $name = implode(self::CELL_SEPARATOR, $cells);
        }
        elseif (mb_strpos($row, "\t") !== false)
        {
            $cells = explode("\t", $row);
            $qty = array_pop($cells);
            $name = implode(' ', $cells);
        }
        elseif (preg_match('~^(.*\S)\s+(\d+(?:[.,]\d+)?)$~u', $row, $m))
        {
            [, $name, $qty] = $m;
        }
        else
        {
            $name = $row;
            $qty = '';
        }

        $name = trim(preg_replace('~\s+~u', ' ', $name));
        $qty = trim(preg_replace('~\s+~u', ' ', $qty));

        if ($name === '' || self::isHeader($name, $qty))
        {
            return null;
        }

        return [$name, $qty];
    }

    private static function isHeader(string $name, string $qty): bool
    {
        return mb_stripos($name, 'наименование') === 0
            && ($qty === '' || mb_stripos($qty, 'кол') === 0);
    }

    private static function buildTitle(string $name, string $qty): string
    {
        $title = $qty !== '' ? $name . self::TITLE_SEPARATOR . $qty : $name;

        if (mb_strlen($title) > self::MAX_TITLE_LENGTH)
        {
            $suffix = $qty !== '' ? self::TITLE_SEPARATOR . $qty : '';
            $title = mb_substr($name, 0, self::MAX_TITLE_LENGTH - mb_strlen($suffix) - 1) . '…' . $suffix;
        }

        return $title;
    }

    private static function toPlainText(string $value): string
    {
        $value = html_entity_decode($value, ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $value = preg_replace('~<br\s*/?>|</p>|</div>|</tr>~i', "\n", $value);
        $value = strip_tags($value);
        $value = str_replace("\xC2\xA0", ' ', $value);

        return trim($value);
    }
}
