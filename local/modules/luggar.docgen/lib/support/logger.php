<?php
namespace Luggar\DocGen\Support;

use Bitrix\Main\Diag\Debug;

/**
 * Простой журнал в /local/logs/luggar_docgen.log. Сбой записи не должен ломать работу.
 */
class Logger
{
    private const FILE = '/local/logs/luggar_docgen.log';

    public static function info($data, string $title = ''): void
    {
        self::write($data, $title);
    }

    public static function error($data, string $title = 'ERROR'): void
    {
        self::write($data, $title);
    }

    private static function write($data, string $title): void
    {
        try {
            $dir = $_SERVER['DOCUMENT_ROOT'] . '/local/logs';
            if (!is_dir($dir)) {
                @mkdir($dir, 0775, true);
            }
            Debug::writeToFile($data, $title, self::FILE);
        } catch (\Throwable $e) {
            // журнал вторичен
        }
    }
}
