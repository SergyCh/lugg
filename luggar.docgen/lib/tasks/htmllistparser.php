<?php

namespace Luggar\Docgen\Tasks;

/**
 * Разбирает HTML из пользовательского поля задачи в дерево пунктов чек-листа.
 *
 * Результат: [['title' => 'Пункт', 'children' => [ ...такие же узлы... ]], ...]
 *
 * Правила:
 *  - если в HTML есть списки <ul>/<ol>, пунктами становятся <li>,
 *    вложенные списки становятся вложенными пунктами;
 *  - если списков нет, каждая непустая строка (абзац, <br>, перевод строки) становится пунктом,
 *    маркеры в начале строки ("-", "•", "*", "1.", "1)") отбрасываются.
 */
class HtmlListParser
{
    private const MAX_TITLE_LENGTH = 255;

    public static function parse(?string $html): array
    {
        $html = trim((string)$html);
        if ($html === '')
        {
            return [];
        }

        // Некоторые типы полей хранят HTML экранированным
        if (mb_strpos($html, '<') === false && mb_strpos($html, '&lt;') !== false)
        {
            $html = html_entity_decode($html, ENT_QUOTES | ENT_HTML5, 'UTF-8');
        }

        $items = self::parseLists($html);
        if (!empty($items))
        {
            return $items;
        }

        return self::parseLines($html);
    }

    private static function parseLists(string $html): array
    {
        if (!preg_match('~<(ul|ol)\b~i', $html))
        {
            return [];
        }

        $doc = new \DOMDocument();
        $prev = libxml_use_internal_errors(true);
        $doc->loadHTML(
            '<?xml encoding="UTF-8"><div>' . $html . '</div>',
            LIBXML_NOERROR | LIBXML_NOWARNING
        );
        libxml_clear_errors();
        libxml_use_internal_errors($prev);

        $xpath = new \DOMXPath($doc);
        $topLists = $xpath->query('//ul[not(ancestor::li)] | //ol[not(ancestor::li)]');

        $result = [];
        foreach ($topLists as $list)
        {
            $result = array_merge($result, self::parseList($list));
        }

        return $result;
    }

    private static function parseList(\DOMElement $list): array
    {
        $result = [];

        foreach ($list->childNodes as $li)
        {
            if (!($li instanceof \DOMElement) || mb_strtolower($li->tagName) !== 'li')
            {
                continue;
            }

            $title = '';
            $children = [];

            foreach ($li->childNodes as $child)
            {
                if ($child instanceof \DOMElement && in_array(mb_strtolower($child->tagName), ['ul', 'ol'], true))
                {
                    $children = array_merge($children, self::parseList($child));
                }
                else
                {
                    $title .= ' ' . $child->textContent;
                }
            }

            $title = self::cleanTitle($title);

            if ($title === '')
            {
                // Пустой <li> с вложенным списком: поднимаем детей на уровень выше
                $result = array_merge($result, $children);
                continue;
            }

            $result[] = ['title' => $title, 'children' => $children];
        }

        return $result;
    }

    private static function parseLines(string $html): array
    {
        $text = preg_replace('~<br\s*/?>|</p>|</div>|</h[1-6]>|</tr>~i', "\n", $html);
        $text = strip_tags($text);
        $text = html_entity_decode($text, ENT_QUOTES | ENT_HTML5, 'UTF-8');

        $result = [];
        foreach (preg_split('~\R~u', $text) as $line)
        {
            $line = preg_replace('~^\s*(?:[-–—•*·]|\d+[.)])\s+~u', '', $line);
            $title = self::cleanTitle($line);
            if ($title !== '')
            {
                $result[] = ['title' => $title, 'children' => []];
            }
        }

        return $result;
    }

    private static function cleanTitle(string $title): string
    {
        $title = html_entity_decode($title, ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $title = str_replace("\xC2\xA0", ' ', $title); // &nbsp;
        $title = trim(preg_replace('~\s+~u', ' ', $title));

        if (mb_strlen($title) > self::MAX_TITLE_LENGTH)
        {
            $title = mb_substr($title, 0, self::MAX_TITLE_LENGTH - 1) . '…';
        }

        return $title;
    }
}
