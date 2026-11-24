<?php
namespace Luggar\DocGen\Settings;

use Bitrix\Main\Config\Option;

/**
 * Настройки модуля (хранятся в b_option, правятся на странице настроек модуля).
 * Значения, которые зависят от вашего портала, в коде не зашиты.
 */
class Settings
{
    public const MODULE_ID = 'luggar.docgen';

    /**
     * Описание настроек для страницы в админке: код => [название, подсказка, secret].
     */
    public static function definitions(): array
    {
        return [
            'DISK_FOLDER_ID' => ['ID папки на Диске для реестров', 'Сюда сохраняются файлы Excel и Word. Обязательна'],
            'SERVICE_USER_ID' => ['ID служебного пользователя', 'От его имени файл загружается на Диск. Обязательна'],
            'IBLOCK_ID' => ['ID инфоблока процессов (для привязки)', 'Необязательно. Инфоблок/список, где лежат процессы из JSON. Пусто: привязка в процессы не пишется. Для отдельных строк можно передать ключ "iblock" в JSON'],
            'PROP_REGISTRY_FILE' => ['Код свойства «Файл реестра»', 'Необязательно. Свойство «Привязка к файлу на Диске» в процессе. Пусто: привязка не пишется'],
            'PROP_REGISTRY_ITEM' => ['Код свойства «Реестр оплат»', 'Необязательно. Свойство для ID элемента реестра (число или строка)'],
            'TEMPLATE_ID' => ['ID шаблона генератора документов', 'Только для Word. Шаблон, созданный через documentgenerator.template.add'],
            'WEBHOOK_URL' => ['URL входящего вебхука', 'Только для Word. Вида https://портал/rest/1/токен/ с правом documentgenerator. Не хранится в коде', true],
            'DYNAMIC_APPROVE_IBLOCK_IDS' => ['Согласование (динамический состав): ID списков', 'Необязательно. ID списков (инфоблоков) через запятую, изменения в которых передаются активности «Согласование (динамический состав)». Пусто: обработчик отключён'],
            'DYNAMIC_APPROVE_ROUTE_PROP' => ['Согласование (динамический состав): код свойства «адрес»', 'Код текстового свойства списка (без PROPERTY_), выбранного в активности как служебное поле адреса'],
            'SOFFICE_PATH' => ['Путь к LibreOffice (soffice)', 'Необязательно. Для формирования PDF. Пусто: поиск в /usr/bin, /usr/lib*/libreoffice, /opt/libreoffice*'],
            'ZBARIMG_PATH' => ['Путь к zbarimg (чтение QR на сканах)', 'Необязательно. Пакет zbar-tools. Пусто: поиск в /usr/bin, /usr/local/bin'],
            'POPPLER_PATH' => ['Папка с pdftoppm, pdfseparate, pdfunite', 'Необязательно. Пакет poppler-utils. Пусто: поиск в /usr/bin, /usr/local/bin'],
            'APPROVER_NAME' => ['Подпись в реестре Word', 'Необязательно. Подставляется в плейсхолдер {Approver}'],
        ];
    }

    public static function get(string $code, string $default = ''): string
    {
        return trim((string)Option::get(self::MODULE_ID, $code, $default));
    }

    public static function getRequired(string $code): string
    {
        $value = self::get($code);
        if ($value === '') {
            $label = self::definitions()[$code][0] ?? $code;
            throw new \RuntimeException('Не заполнена настройка модуля luggar.docgen: «' . $label . '»');
        }
        return $value;
    }

    public static function getRequiredInt(string $code): int
    {
        $value = (int)self::getRequired($code);
        if ($value <= 0) {
            $label = self::definitions()[$code][0] ?? $code;
            throw new \RuntimeException('Настройка модуля luggar.docgen «' . $label . '» должна быть положительным числом');
        }
        return $value;
    }
}
