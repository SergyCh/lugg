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

    public const FORMAT_EXCEL = 'excel';
    public const FORMAT_WORD = 'word';
    public const FORMAT_BOTH = 'both';

    /**
     * @param string $json       JSON с массивом процессов (поле смарт-процесса)
     * @param string $format     excel | word | both (пусто = excel)
     * @param string $periodText подпись для заголовка (необязательно), например «на 20.10.2026»
     * @return array{FileId:int, ExcelFileId:int, WordFileId:int, RowsCount:int, TotalAmount:float, ErrorText:string}
     */
    public static function build(string $json, string $format, string $periodText, int $registryElementId): array
    {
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

        try {
            $format = self::normalizeFormat($format);

            // ПРОВЕРИТЬ: Connection::lock() на вашей версии и СУБД
            $locked = (bool)$connection->lock(self::LOCK_NAME, 0);
            if (!$locked) {
                throw new \RuntimeException('Реестр уже формируется другим запуском. Повторите позже.');
            }

            $parsed = (new RowsParser())->parse($json);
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

            $periodText = trim($periodText) !== '' ? trim($periodText) : 'на ' . date('d.m.Y');
            $title = 'Реестр оплат ' . $periodText;
            $stamp = date('Y-m-d H-i');
            $saver = new DiskSaver();

            if ($format !== self::FORMAT_WORD) {
                $tmp = (new ExcelExporter())->build($title, RegistryColumns::definitions(), $rows);
                $tmpFiles[] = $tmp;
                $result['ExcelFileId'] = $saver->saveFile($tmp, 'Реестр оплат ' . $stamp . '.xlsx');
            }

            if ($format !== self::FORMAT_EXCEL) {
                $tmp = (new RegistryDocumentCreator())->create($rows, [
                    'registry_id' => $registryElementId,
                    'period_text' => $periodText,
                    'rows_count' => count($rows),
                    'total_amount' => $total,
                ]);
                $tmpFiles[] = $tmp;
                $result['WordFileId'] = $saver->saveFile($tmp, 'Реестр оплат ' . $stamp . '.docx');
            }

            $result['FileId'] = $result['ExcelFileId'] ?: $result['WordFileId'];

            // Привязки пишем только теперь, когда все файлы уже на Диске
            $failed = self::linkRows($rows, $result['FileId'], $registryElementId);
            if ($failed) {
                $result['ErrorText'] = 'Реестр сформирован (файл ' . $result['FileId'] . '), но привязка не записана в процессы: '
                    . implode(', ', $failed);
            }

            Logger::info($result, 'registry built');
        } catch (\Throwable $e) {
            $result['ErrorText'] = $e->getMessage();
            $result['FileId'] = $result['FileId'] ?: ($result['ExcelFileId'] ?: $result['WordFileId']);
            Logger::error($e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine(), 'registry failed');
        } finally {
            foreach ($tmpFiles as $tmp) {
                if (is_file($tmp)) {
                    @unlink($tmp);
                }
            }
            if ($locked) {
                $connection->unlock(self::LOCK_NAME);
            }
        }

        return $result;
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
