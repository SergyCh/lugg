<?php
namespace Luggar\DocGen\Generator;

use Bitrix\Main\Web\HttpClient;
use Bitrix\Main\Web\Json;
use Luggar\DocGen\Settings\Settings;
use Luggar\DocGen\Support\Logger;

/**
 * Создаёт документ Word в генераторе документов Битрикс24 (documentgenerator.document.add)
 * и скачивает готовый DOCX во временный файл.
 *
 * Вариант А: строки таблицы передаются в параметрах вызова (values + fields), без HL-блока.
 * Вызов идёт через входящий вебхук, URL которого лежит в настройках модуля.
 */
class RegistryDocumentCreator
{
    /**
     * @param array $rows   строки из RowsParser (mestovz, id, dognum, paymentdate, kontragent, sum, payment, rashod)
     * @param array $header registry_id, period_text, rows_count, total_amount (float)
     * @return string путь к временному DOCX
     */
    public function create(array $rows, array $header): string
    {
        $payload = $this->buildPayload($rows, $header);
        $response = $this->callRest('documentgenerator.document.add', $payload);

        // ПРОВЕРИТЬ: структура ответа (result.document или result) на вашей версии
        $document = $response['result']['document'] ?? $response['result'] ?? [];
        if (!is_array($document) || !$document) {
            throw new \RuntimeException('Генератор документов вернул пустой ответ');
        }
        Logger::info(array_intersect_key($document, array_flip(['id', 'number'])), 'document created');

        return $this->download($document);
    }

    /**
     * Плейсхолдеры строки таблицы: ключ строки => имя в шаблоне.
     * В шаблоне: {TableItemMvz}, {TableItemId}, {TableItemDocNum}, {TableItemPayDate},
     * {TableItemCounterparty}, {TableItemAmount}, {TableItemPayment}, {TableItemRashod}; номер строки {TableIndex}.
     */
    private const TABLE_FIELDS = [
        'mestovz' => 'Mvz',
        'id' => 'Id',
        'dognum' => 'DocNum',
        'paymentdate' => 'PayDate',
        'kontragent' => 'Counterparty',
        'sum' => 'Amount',
        'payment' => 'Payment',
        'rashod' => 'Rashod',
    ];

    private function buildPayload(array $rows, array $header): array
    {
        $tableRows = [];
        foreach ($rows as $row) {
            $tableRow = [];
            foreach (self::TABLE_FIELDS as $key => $name) {
                $value = $row[$key] ?? '';
                $tableRow[$name] = $key === 'sum' ? self::money((float)$value) : (string)$value;
            }
            $tableRows[] = $tableRow;
        }

        $values = [
            'RegistryDate' => $header['period_text'],
            'RowsCount' => (int)$header['rows_count'],
            'TotalAmount' => self::money((float)$header['total_amount']),
            'Approver' => Settings::get('APPROVER_NAME'),
            'Table' => $tableRows,
            // синонимы плейсхолдеров по образцу из документации по табличным данным
            'TableIndex' => 'Table.INDEX',
        ];
        foreach (self::TABLE_FIELDS as $name) {
            $values['TableItem' . $name] = 'Table.Item.' . $name;
        }

        return [
            'templateId' => Settings::getRequiredInt('TEMPLATE_ID'),
            'providerClassName' => 'Bitrix\\DocumentGenerator\\DataProvider\\Rest',
            'value' => 'REGISTRY_' . (int)$header['registry_id'],
            'values' => $values,
            'fields' => [
                'Table' => [
                    'PROVIDER' => 'Bitrix\\DocumentGenerator\\DataProvider\\ArrayDataProvider',
                    'OPTIONS' => [
                        'ITEM_NAME' => 'Item',
                        'ITEM_PROVIDER' => 'Bitrix\\DocumentGenerator\\DataProvider\\HashDataProvider',
                    ],
                ],
            ],
        ];
    }

    private function callRest(string $method, array $payload): array
    {
        $url = rtrim(Settings::getRequired('WEBHOOK_URL'), '/') . '/' . $method . '.json';

        $client = new HttpClient(['socketTimeout' => 30, 'streamTimeout' => 60]);
        $client->setHeader('Content-Type', 'application/json; charset=UTF-8');
        $body = $client->post($url, Json::encode($payload));

        if ($body === false || $body === '') {
            throw new \RuntimeException('Нет ответа от генератора документов (' . $method . ')');
        }

        try {
            $data = Json::decode($body);
        } catch (\Throwable $e) {
            throw new \RuntimeException('Не удалось разобрать ответ генератора документов');
        }

        if (!is_array($data)) {
            throw new \RuntimeException('Неожиданный ответ генератора документов');
        }
        if (!empty($data['error'])) {
            throw new \RuntimeException('Генератор документов: ' . ($data['error_description'] ?? $data['error']));
        }

        return $data;
    }

    private function download(array $document): string
    {
        // ПРОВЕРИТЬ: какое поле со ссылкой на DOCX открывается без пользовательской сессии
        // (downloadUrlMachine или downloadUrl) и нужна ли авторизация в параметрах ссылки.
        $candidates = array_filter([
            (string)($document['downloadUrlMachine'] ?? ''),
            (string)($document['downloadUrl'] ?? ''),
        ]);
        if (!$candidates) {
            throw new \RuntimeException('В ответе генератора нет ссылки на DOCX');
        }

        $tmp = sys_get_temp_dir() . '/' . uniqid('registry_', true) . '.docx';
        $lastError = '';

        foreach ($candidates as $url) {
            $url = $this->absoluteUrl($url);

            // Документ создаётся синхронно, но даём ещё две попытки на случай задержки
            for ($attempt = 1; $attempt <= 3; $attempt++) {
                $client = new HttpClient(['socketTimeout' => 30, 'streamTimeout' => 120]);
                $ok = $client->download($url, $tmp);

                if ($ok && is_file($tmp) && filesize($tmp) > 100 && $this->isZip($tmp)) {
                    return $tmp;
                }

                $lastError = 'HTTP ' . $client->getStatus();
                if ($attempt < 3) {
                    sleep(2);
                }
            }
        }

        @unlink($tmp);
        throw new \RuntimeException('Не удалось скачать DOCX из генератора документов (' . $lastError . ')');
    }

    private function absoluteUrl(string $url): string
    {
        if (str_starts_with($url, 'http://') || str_starts_with($url, 'https://')) {
            return $url;
        }
        $parts = parse_url(Settings::getRequired('WEBHOOK_URL'));
        $origin = ($parts['scheme'] ?? 'https') . '://' . ($parts['host'] ?? '');
        if (!empty($parts['port'])) {
            $origin .= ':' . $parts['port'];
        }
        return $origin . '/' . ltrim($url, '/');
    }

    private function isZip(string $path): bool
    {
        $handle = fopen($path, 'rb');
        if (!$handle) {
            return false;
        }
        $signature = fread($handle, 2);
        fclose($handle);
        return $signature === 'PK';
    }

    private static function money(float $value): string
    {
        return number_format($value, 2, ',', ' ');
    }
}
