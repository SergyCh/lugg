<?php
namespace Luggar\DocGen\Support;

/**
 * Журнал модуля. Каждая строка: время, ID запуска, уровень, сообщение.
 *
 * Файл по умолчанию: <корень сайта>/local/logs/luggar_docgen.log.
 * Если каталог недоступен для записи, используется временный каталог системы,
 * а если не получилось и там, строка уходит в error_log PHP. Путь, куда реально пишется журнал,
 * возвращает Logger::path().
 *
 * ID запуска (runId) связывает все строки одного формирования реестра и попадает в текст ошибки активити.
 */
class Logger
{
    private const RELATIVE_FILE = '/local/logs/luggar_docgen.log';
    private const MAX_SIZE = 5242880;      // 5 МБ, затем файл переименовывается в .1
    private const MAX_DATA_LENGTH = 4000;  // длина одной записи

    private static string $runId = '';
    private static ?string $path = null;

    public static function newRunId(): string
    {
        try {
            return bin2hex(random_bytes(4));
        } catch (\Throwable $e) {
            return substr(md5(uniqid('', true)), 0, 8);
        }
    }

    public static function setRunId(string $runId): void
    {
        self::$runId = $runId;
    }

    public static function runId(): string
    {
        return self::$runId;
    }

    /** Файл, в который пишется журнал (или пояснение, если писать некуда). */
    public static function path(): string
    {
        return self::resolvePath() ?: '(журнал недоступен, смотрите error_log PHP)';
    }

    public static function info($data, string $title = ''): void
    {
        self::write('INFO', $title, $data);
    }

    public static function warning($data, string $title = ''): void
    {
        self::write('WARN', $title, $data);
    }

    public static function error($data, string $title = 'ERROR'): void
    {
        self::write('ERROR', $title, $data);
    }

    public static function exception(\Throwable $e, string $title = 'EXCEPTION'): void
    {
        self::write('ERROR', $title, [
            'message' => $e->getMessage(),
            'class' => get_class($e),
            'at' => $e->getFile() . ':' . $e->getLine(),
            'trace' => mb_substr($e->getTraceAsString(), 0, 2500),
        ]);
    }

    private static function write(string $level, string $title, $data): void
    {
        try {
            $text = is_string($data)
                ? $data
                : (string)json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PARTIAL_OUTPUT_ON_ERROR);
            $text = str_replace(["\r\n", "\n", "\r"], ' | ', $text);
            if (mb_strlen($text) > self::MAX_DATA_LENGTH) {
                $text = mb_substr($text, 0, self::MAX_DATA_LENGTH) . '…[обрезано]';
            }

            $line = date('Y-m-d H:i:s')
                . ' [' . (self::$runId !== '' ? self::$runId : '--------') . ']'
                . ' [' . $level . '] '
                . ($title !== '' ? $title . ': ' : '')
                . $text . PHP_EOL;

            $path = self::resolvePath();
            if ($path !== '') {
                if (is_file($path) && @filesize($path) > self::MAX_SIZE) {
                    @rename($path, $path . '.1');
                }
                if (@file_put_contents($path, $line, FILE_APPEND | LOCK_EX) !== false) {
                    return;
                }
            }

            @error_log('luggar.docgen: ' . $line);
        } catch (\Throwable $e) {
            // журнал не должен ломать основную работу
        }
    }

    private static function resolvePath(): string
    {
        if (self::$path !== null) {
            return self::$path;
        }

        $candidates = [];
        $root = self::documentRoot();
        if ($root !== '') {
            $candidates[] = $root . self::RELATIVE_FILE;
        }
        $candidates[] = rtrim(sys_get_temp_dir(), '/\\') . '/luggar_docgen.log';

        foreach ($candidates as $file) {
            $dir = dirname($file);
            if (!is_dir($dir)) {
                if (!@mkdir($dir, 0775, true) && !is_dir($dir)) {
                    continue;
                }
                self::protectDirectory($dir);
            }
            if (is_writable($dir) && (!is_file($file) || is_writable($file))) {
                return self::$path = $file;
            }
        }

        return self::$path = '';
    }

    private static function documentRoot(): string
    {
        if (class_exists('\Bitrix\Main\Application') && method_exists('\Bitrix\Main\Application', 'getDocumentRoot')) {
            $root = \Bitrix\Main\Application::getDocumentRoot();
            if ($root) {
                return rtrim((string)$root, '/\\');
            }
        }
        return rtrim((string)($_SERVER['DOCUMENT_ROOT'] ?? ''), '/\\');
    }

    /** В журнале есть данные по договорам, закрываем каталог от веб-доступа (для Apache; в nginx закройте location сами). */
    private static function protectDirectory(string $dir): void
    {
        @file_put_contents(
            $dir . '/.htaccess',
            "<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n"
        );
    }
}
