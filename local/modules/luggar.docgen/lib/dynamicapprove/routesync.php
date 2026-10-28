<?php
namespace Luggar\DocGen\DynamicApprove;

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
 *                               (без PROPERTY_).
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
        if ($elementId <= 0 || $iblockId <= 0 || !in_array($iblockId, self::iblockIds(), true)) {
            return;
        }

        $routeProp = Settings::get('DYNAMIC_APPROVE_ROUTE_PROP');
        if ($routeProp === '' || !Loader::includeModule('iblock') || !Loader::includeModule('bizproc')) {
            return;
        }

        $route = '';
        $res = \CIBlockElement::GetProperty($iblockId, $elementId, [], ['CODE' => $routeProp]);
        if ($property = $res->Fetch()) {
            $route = (string)$property['VALUE'];
        }
        if ($route === '' || strpos($route, '|') === false) {
            return; // активность сейчас не ждёт согласования
        }

        [$workflowId, $activityName] = explode('|', $route, 2);
        if ($workflowId === '' || $activityName === '') {
            return;
        }

        \CBPRuntime::SendExternalEvent($workflowId, $activityName, ['SYNC' => true]);
    }
}
