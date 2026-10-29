<?php

namespace Luggar\Docgen\Bizproc;

use Bitrix\Main\Config\Option;
use Bitrix\Main\Diag\Debug;
use Bitrix\Main\EventManager;
use Bitrix\Main\Loader;

/**
 * Слушатель события: когда в элементе списка меняют состав согласующих,
 * шлёт запущенной активности «Согласование (динамический состав)» сигнал SYNC.
 *
 * Настройки (b_option модуля luggar.docgen):
 *   dynamicapprove_iblock_ids  — ID списков через запятую, например "57,58"
 *   dynamicapprove_route_prop  — код свойства с адресом активности, без PROPERTY_ (по умолчанию MARSHRUT_BP)
 *   dynamicapprove_debug       — "Y": писать журнал в /upload/dynamicapprove.log
 */
final class DynamicApproveSync
{
	public const MODULE_ID = 'luggar.docgen';

	/** true, пока сама активность обновляет поля: чтобы обработчик не зацикливался. */
	public static bool $silent = false;

	public static function registerEvents(): void
	{
		$manager = EventManager::getInstance();
		$manager->registerEventHandler('iblock', 'OnAfterIBlockElementUpdate', self::MODULE_ID, self::class, 'onUpdate');
		$manager->registerEventHandler('iblock', 'OnAfterIBlockElementSetPropertyValuesEx', self::MODULE_ID, self::class, 'onSetProperties');
	}

	public static function unRegisterEvents(): void
	{
		$manager = EventManager::getInstance();
		$manager->unRegisterEventHandler('iblock', 'OnAfterIBlockElementUpdate', self::MODULE_ID, self::class, 'onUpdate');
		$manager->unRegisterEventHandler('iblock', 'OnAfterIBlockElementSetPropertyValuesEx', self::MODULE_ID, self::class, 'onSetProperties');
	}

	public static function onUpdate(&$fields): void
	{
		$id = (int)($fields['ID'] ?? 0);
		self::log('onUpdate: событие пришло, ID=' . $id . ', IBLOCK_ID=' . (int)($fields['IBLOCK_ID'] ?? 0) . ', silent=' . (int)self::$silent);

		if (self::$silent || $id <= 0)
		{
			return;
		}

		$iblockId = (int)($fields['IBLOCK_ID'] ?? 0);
		if ($iblockId <= 0 && Loader::includeModule('iblock'))
		{
			$iblockId = (int)\CIBlockElement::GetIBlockByID($id);
		}

		self::dispatch($iblockId, $id);
	}

	public static function onSetProperties($elementId, $iblockId, $propertyValues, $flags): void
	{
		self::log('onSetProperties: событие пришло, ID=' . (int)$elementId . ', IBLOCK_ID=' . (int)$iblockId . ', silent=' . (int)self::$silent);

		if (self::$silent)
		{
			return;
		}

		self::dispatch((int)$iblockId, (int)$elementId);
	}

	private static function dispatch(int $iblockId, int $elementId): void
	{
		if ($elementId <= 0 || $iblockId <= 0)
		{
			self::log('dispatch: пустые ID, выход');

			return;
		}

		$allowed = array_filter(array_map('intval', explode(',', (string)Option::get(self::MODULE_ID, 'dynamicapprove_iblock_ids', ''))));
		if (!in_array($iblockId, $allowed, true))
		{
			self::log('dispatch: список ' . $iblockId . ' не в опции dynamicapprove_iblock_ids (' . implode(',', $allowed) . '), выход');

			return;
		}

		if (!Loader::includeModule('iblock') || !Loader::includeModule('bizproc'))
		{
			self::log('dispatch: не подключились iblock/bizproc');

			return;
		}

		$code = (string)Option::get(self::MODULE_ID, 'dynamicapprove_route_prop', 'MARSHRUT_BP');
		$res = \CIBlockElement::GetProperty($iblockId, $elementId, [], ['CODE' => $code]);
		$route = '';
		$found = false;
		if ($property = $res->Fetch())
		{
			$found = true;
			$route = (string)$property['VALUE'];
		}
		self::log('dispatch: свойство ' . $code . ($found ? ' найдено' : ' НЕ НАЙДЕНО в списке') . ', значение "' . $route . '"');

		if ($route === '' || strpos($route, '|') === false)
		{
			return; // активность сейчас не ждёт согласования либо адрес не записан
		}

		[$workflowId, $activityName] = explode('|', $route, 2);
		if ($workflowId === '' || $activityName === '')
		{
			return;
		}

		try
		{
			\CBPRuntime::SendExternalEvent($workflowId, $activityName, ['SYNC' => true]);
			self::log('dispatch: SendExternalEvent отправлен, wf=' . $workflowId . ', activity=' . $activityName);
		}
		catch (\Throwable $e)
		{
			self::log('dispatch: ОШИБКА SendExternalEvent: ' . $e->getMessage());
		}
	}

	private static function log(string $message): void
	{
		if ((string)Option::get(self::MODULE_ID, 'dynamicapprove_debug', 'N') !== 'Y')
		{
			return;
		}

		Debug::writeToFile($message, date('d.m.Y H:i:s'), '/upload/dynamicapprove.log');
	}
}
