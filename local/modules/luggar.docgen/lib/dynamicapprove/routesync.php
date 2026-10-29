<?php
namespace Luggar\DocGen\DynamicApprove;

use Bitrix\Main\Config\Option;
use Bitrix\Main\Diag\Debug;
use Bitrix\Main\Loader;
use Luggar\DocGen\Settings\Settings;

/**
 * Обработчик событий элемента списка: когда меняется состав согласующих, шлёт запущенной активности
 * «Согласование (динамический состав)» (dynamicapproveactivity) внешнее событие SYNC.
 *
 * Регистрируется при установке модуля (EventManager, см. install/index.php), в init.php ничего подключать не нужно.
 * Настройки (страница настроек модуля):
 *   DYNAMIC_APPROVE_IBLOCK_IDS: ID списков через запятую, на которые распространяется обработчик;
 *   DYNAMIC_APPROVE_ROUTE_PROP: код текстового свойства списка, выбранного в активности как «служебное поле адрес»
 *                               (без PROPERTY_). ОБЯЗАТЕЛЬНО, без него обработчик молча выходит.
 * Журнал: опция модуля dynamicapprove_debug = Y, пишется в /upload/dynamicapprove.log.
 * Пока ID списков не заданы, обработчик ничего не делает.
 *
 * ЧЕРНОВИК, на портале не запускался.
 */
class RouteSync
{
    /** Ставится в true самой активностью, пока она сама обновляет поля, чтобы не зациклиться. */
    public static $silent = false;

    public static function onUpdate(&$fields): void
    {
        self::log('onUpdate: ID=' . (int)($fields['ID'] ?? 0) . ', IBLOCK_ID=' . (int)($fields['IBLOCK_ID'] ?? 0) . ', silent=' . (int)self::$silent);
        if (self::$silent || empty($fields['ID'])) {
            return;
        }
        $iblockId = (int)($fields['IBLOCK_ID'] ?? 0);
        if ($iblockId <= 0) {
            $iblockId = (int)\CIBlockElement::GetIBlockByID((int)$fields['ID']);
        }
        self::dispatch($iblockId, (int)$fields['ID']);
    }

    public static function onSetProperties($elementId, $iblockId, $propertyValues, $flags): void
    {
        self::log('onSetProperties: ID=' . (int)$elementId . ', IBLOCK_ID=' . (int)$iblockId . ', silent=' . (int)self::$silent);
        if (self::$silent) {
            return;
        }
        self::dispatch((int)$iblockId, (int)$elementId);
    }

    /** @return int[] */
    private static function iblockIds(): array
    {
        $ids = array_map('intval', preg_split('/[\s,;]+/', Settings::get('DYNAMIC_APPROVE_IBLOCK_IDS'), -1, PREG_SPLIT_NO_EMPTY));
        return array_values(array_filter($ids, static fn(int $id) => $id > 0));
    }

    private static function dispatch(int $iblockId, int $elementId): void
    {
        $allowed = self::iblockIds();
        if ($elementId <= 0 || $iblockId <= 0 || !in_array($iblockId, $allowed, true)) {
            self::log('dispatch: список ' . $iblockId . ' не в настройке DYNAMIC_APPROVE_IBLOCK_IDS (' . implode(',', $allowed) . '), выход');
            return;
        }

        $routeProp = Settings::get('DYNAMIC_APPROVE_ROUTE_PROP');
        if ($routeProp === '') {
            self::log('dispatch: настройка DYNAMIC_APPROVE_ROUTE_PROP пустая, выход');
            return;
        }
        if (!Loader::includeModule('iblock') || !Loader::includeModule('bizproc')) {
            self::log('dispatch: не подключились iblock/bizproc');
            return;
        }

        $route = '';
        $res = \CIBlockElement::GetProperty($iblockId, $elementId, [], ['CODE' => $routeProp]);
        $found = false;
        if ($property = $res->Fetch()) {
            $found = true;
            $route = (string)$property['VALUE'];
        }
        self::log('dispatch: свойство ' . $routeProp . ($found ? ' найдено' : ' НЕ НАЙДЕНО в списке') . ', значение "' . $route . '"');
        if ($route === '' || strpos($route, '|') === false) {
            return; // активность сейчас не ждёт согласования
        }

        [$workflowId, $activityName] = explode('|', $route, 2);
        if ($workflowId === '' || $activityName === '') {
            return;
        }

        try {
            \CBPRuntime::SendExternalEvent($workflowId, $activityName, ['SYNC' => true]);
            self::log('dispatch: SendExternalEvent отправлен, wf=' . $workflowId . ', activity=' . $activityName);
        } catch (\Throwable $e) {
            self::log('dispatch: ОШИБКА SendExternalEvent: ' . $e->getMessage());
        }
    }

    private static function log(string $message): void
    {
        if ((string)Option::get('luggar.docgen', 'dynamicapprove_debug', 'N') !== 'Y') {
            return;
        }
        Debug::writeToFile($message, date('d.m.Y H:i:s'), '/upload/dynamicapprove.log');
    }
}
