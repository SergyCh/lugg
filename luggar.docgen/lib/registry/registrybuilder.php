<?php
namespace Luggar\DocGen\Registry;

use Bitrix\Main\Application;
use Luggar\DocGen\Excel\ExcelExporter;
use Luggar\DocGen\Generator\RegistryDocumentCreator;
use Luggar\DocGen\Settings\Settings;
use Luggar\DocGen\Storage\DiskSaver;
use Luggar\DocGen\Support\Logger;

/**
 * Оркестратор формирования реестра оплат по JSON со списком процессов.
 *
 * Порядок: блокировка -> разбор JSON -> файлы (Excel и/или Word) на Диск -> привязки в процессы.
 * Привязки пишутся только когда ВСЕ запрошенные файлы созданы и лежат на Диске.
 * Исключения наружу не выбрасываются: возвращаются текстом в ErrorText.
 */
class RegistryBuilder
{
    private const LOCK_NAME = 'luggar_docgen_registry';
    /** Метка в журнале: по ней видно, что работает патченная версия. */
    public const BUILD_MARK = '0.2.1-log';

    public const FORMAT_EXCEL = 'excel';
    public const FORMAT_WORD = 'word';
    public const FORMAT_BOTH = 'both';

    /**
     * @param string $json       JSON с массивом процессов (поле смарт-процесса)
     * @param string $format     excel | word | both (пусто = excel)
     * @param string $periodText подпись для заголовка (необязательно), например «на 20.10.2026»
     * @param int    $diskFolderId ID папки Диска из активити; 0 = из настроек модуля
     * @param string $runId       ID запуска для журнала (если пусто, создаётся новый)
     * @return array{FileId:int, ExcelFileId:int, WordFileId:int, RowsCount:int, TotalAmount:float, ErrorText:string}
     */
    public static function build(
        string $json,
        string $format,
        string $periodText,
        string $docNumber = "0",
        string $docDate = "",
        string $approveText = "",
        int $registryElementId,
        int $diskFolderId = 0,
        string $runId = ''
    ): array {
        $runId = $runId !== '' ? $runId : Logger::newRunId();
        Logger::setRunId($runId);
        $startedAt = microtime(true);

        $result = [
            'FileId' => 0,
            'ExcelFileId' => 0,
            'WordFileId' => 0,
            'RowsCount' => 0,
            'TotalAmount' => 0.0,
            'ErrorText' => '',
        ];

        $connection = Application::getConnection();
        $locked = false;
        $tmpFiles = [];

        Logger::info([
            'version' => self::BUILD_MARK,
            'format' => $format,
            'period_text' => $periodText,
            'registry_element_id' => $registryElementId,
            'disk_folder_id_from_activity' => $diskFolderId,
            'json_length' => strlen($json),
            'log_file' => Logger::path(),
        ], 'build start');

        try {
            $format = self::normalizeFormat($format);
            self::logEnvironment($format, $diskFolderId);

            // ПРОВЕРИТЬ: Connection::lock() на вашей версии и СУБД
            $locked = (bool)$connection->lock(self::LOCK_NAME, 0);
            if (!$locked) {
                throw new \RuntimeException('Реестр уже формируется другим запуском. Повторите позже.');
            }
            Logger::info('блокировка получена', 'lock');

            $parsed = self::parseJson($json);
            $rows = $parsed['rows'];
            if ($parsed['duplicates']) {
                Logger::info($parsed['duplicates'], 'duplicate ids skipped');
            }

            $total = 0.0;
            foreach ($rows as $row) {
                $total += $row['sum'];
            }
            $result['RowsCount'] = count($rows);
            $result['TotalAmount'] = round($total, 2);
            Logger::info(['rows' => $result['RowsCount'], 'total' => $result['TotalAmount']], 'json parsed');

            $periodText = trim($periodText) !== '' ? trim($periodText) : 'на ' . date('d.m.Y');
            $title = 'Реестр платежей №'.$docNumber.' от ' . $docDate;
            $stamp = date('Y-m-d H-i');
            $saver = new DiskSaver();

            if ($format !== self::FORMAT_WORD) {
                $t = microtime(true);
                Logger::info('сборка Excel', 'excel: start');
                $tmp = (new ExcelExporter())->build($title,$docDate,$approveText,RegistryColumns::definitions(), $rows);
                $tmpFiles[] = $tmp;
                Logger::info(['tmp' => $tmp, 'size' => is_file($tmp) ? filesize($tmp) : null, 'ms' => self::ms($t)], 'excel: built');
                $result['ExcelFileId'] = $saver->saveFile($tmp, 'Реестр оплат ' . $stamp . '.xlsx', $diskFolderId);
            }

            if ($format !== self::FORMAT_EXCEL) {
                $t = microtime(true);
                Logger::info('создание документа Word в генераторе', 'word: start');
                $tmp = (new RegistryDocumentCreator())->create($rows, [
                    'registry_id' => $registryElementId,
                    'period_text' => $periodText,
                    'rows_count' => count($rows),
                    'total_amount' => $total,
                ]);
                $tmpFiles[] = $tmp;
                Logger::info(['tmp' => $tmp, 'size' => is_file($tmp) ? filesize($tmp) : null, 'ms' => self::ms($t)], 'word: built');
                $result['WordFileId'] = $saver->saveFile($tmp, 'Реестр оплат ' . $stamp . '.docx', $diskFolderId);
            }

            $result['FileId'] = $result['ExcelFileId'] ?: $result['WordFileId'];

            // Привязки пишем только теперь, когда все файлы уже на Диске
            $failed = self::linkRows($rows, $result['FileId'], $registryElementId);
            if ($failed) {
                $result['ErrorText'] = 'Реестр сформирован (файл ' . $result['FileId'] . '), но привязка не записана в процессы: '
                    . implode(', ', $failed);
            }

            Logger::info($result, 'build done');
        } catch (\Throwable $e) {
            Logger::exception($e, 'build failed');
            $result['ErrorText'] = $e->getMessage() . ' [ID запуска: ' . $runId . ']';
            $result['FileId'] = $result['FileId'] ?: ($result['ExcelFileId'] ?: $result['WordFileId']);
        } finally {
            foreach ($tmpFiles as $tmp) {
                if (is_file($tmp)) {
                    @unlink($tmp);
                }
            }
            if ($locked) {
                $connection->unlock(self::LOCK_NAME);
                Logger::info('блокировка снята', 'lock');
            }
            Logger::info([
                'elapsed_ms' => self::ms($startedAt),
                'peak_memory_mb' => round(memory_get_peak_usage(true) / 1048576, 1),
                'ok' => $result['ErrorText'] === '',
            ], 'build finish');
        }

        return $result;
    }

    /**
     * Разбор JSON. Если не получилось, а в тексте есть &quot;, пробуем один раз декодировать HTML-сущности
     * (поле могло прийти экранированным). Любой отказ пишется в журнал вместе с началом данных.
     *
     * @return array{rows: array<int, array>, duplicates: int[]}
     */
    private static function parseJson(string $json): array
    {
        $parser = new RowsParser();

        try {
            return $parser->parse($json);
        } catch (\Throwable $e) {
            Logger::error([
                'reason' => $e->getMessage(),
                'length' => strlen($json),
                'head' => mb_substr($json, 0, 200),
                'has_html_entities' => str_contains($json, '&quot;') || str_contains($json, '&amp;'),
            ], 'json: разбор не удался');

            if (!str_contains($json, '&quot;') && !str_contains($json, '&amp;')) {
                throw $e;
            }

            $decoded = html_entity_decode($json, ENT_QUOTES | ENT_HTML5, 'UTF-8');
            Logger::info('повторная попытка после html_entity_decode', 'json');
            return $parser->parse($decoded);
        }
    }

    /** Состояние окружения и настроек в журнал (значения настроек не пишутся, только «задано/пусто»). */
    private static function logEnvironment(string $format, int $diskFolderId): void
    {
        $settings = [];
        foreach (array_keys(Settings::definitions()) as $code) {
            $settings[$code] = Settings::get($code) !== '' ? 'задано' : 'пусто';
        }

        $excelLibrary = class_exists('\PhpOffice\PhpSpreadsheet\Spreadsheet')
            ? 'подключена'
            : (is_file(dirname(__DIR__, 2) . '/vendor/autoload.php') ? 'vendor модуля есть, но библиотека не загрузилась' : 'не найдена');

        Logger::info([
            'format' => $format,
            'php' => PHP_VERSION,
            'memory_limit' => ini_get('memory_limit'),
            'max_execution_time' => ini_get('max_execution_time'),
            'tmp_dir' => sys_get_temp_dir(),
            'tmp_writable' => is_writable(sys_get_temp_dir()),
            'excel_library' => $format === self::FORMAT_WORD ? 'не требуется' : $excelLibrary,
            'disk_module' => \Bitrix\Main\Loader::includeModule('disk'),
            'disk_folder' => $diskFolderId > 0 ? 'из активити: ' . $diskFolderId : 'из настроек модуля',
            'settings' => $settings,
        ], 'environment');
    }

    private static function ms(float $since): int
    {
        return (int)round((microtime(true) - $since) * 1000);
    }

    private static function normalizeFormat(string $format): string
    {
        $format = strtolower(trim($format));
        if ($format === '') {
            return self::FORMAT_EXCEL;
        }
        if (!in_array($format, [self::FORMAT_EXCEL, self::FORMAT_WORD, self::FORMAT_BOTH], true)) {
            throw new \RuntimeException('Неизвестный формат «' . $format . '». Допустимо: excel, word, both.');
        }
        return $format;
    }

    /**
     * Записывает в процессы привязку к файлу и ID реестра.
     * Если в настройках не задан код свойства «Файл реестра» или не определён инфоблок, привязка пропускается.
     *
     * @param array<int, array> $rows
     * @return int[] ID процессов, в которые записать привязку не удалось
     */
    private static function linkRows(array $rows, int $diskFileId, int $registryElementId): array
    {
        $propFile = Settings::get('PROP_REGISTRY_FILE');
        if ($propFile === '') {
            Logger::info('привязка пропущена: не задан код свойства «Файл реестра»', 'link rows');
            return [];
        }
        $propItem = Settings::get('PROP_REGISTRY_ITEM');
        $defaultIblock = (int)Settings::get('IBLOCK_ID');
        $fileValue = self::formatDiskValue($diskFileId);

        $done = [];
        $failed = [];
        $skipped = [];

        foreach ($rows as $row) {
            $iblockId = $row['iblock'] ?: $defaultIblock;
            if ($iblockId <= 0) {
                $skipped[] = $row['id'];
                continue;
            }

            $values = [$propFile => $fileValue];
            if ($propItem !== '' && $registryElementId > 0) {
                $values[$propItem] = $registryElementId;
            }

            try {
                \CIBlockElement::SetPropertyValuesEx((int)$row['id'], $iblockId, $values);
                $done[] = $row['id'];
            } catch (\Throwable $e) {
                $failed[] = $row['id'];
            }
        }

        // В журнале остаются списки обновлённых и пропущенных процессов для ручного разбора сбоя
        Logger::info(['updated' => $done, 'failed' => $failed, 'skipped_no_iblock' => $skipped], 'link rows');

        return array_merge($failed, $skipped);
    }

    /**
     * Значение свойства «Привязка к файлу на Диске».
     * ПРОВЕРИТЬ: загрузите файл в такое свойство через интерфейс и посмотрите, что хранится в значении.
     */
    private static function formatDiskValue(int $diskFileId): string
    {
        return 'n' . $diskFileId;
    }
}
