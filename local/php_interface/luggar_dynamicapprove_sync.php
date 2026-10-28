<?php

/**
 * Обработчик: когда в карточке элемента списка меняют состав согласующих,
 * шлёт запущенной активности «Согласование (динамический состав)» сигнал SYNC.
 *
 * ЧЕРНОВИК, на портале не запускался.
 *
 * Подключение: в /local/php_interface/init.php
 *     require_once __DIR__ . '/luggar_dynamicapprove_sync.php';
 *     LuggarDynamicApproveSync::register();
 *
 * Перед подключением заполнить IBLOCK_IDS (ID вашего списка) и ROUTE_PROP
 * (код текстового свойства списка, которое выбрано в активности как «служебное поле адрес»,
 *  без префикса PROPERTY_).
 */
class LuggarDynamicApproveSync
{
	/** Ставится в true самой активностью, пока она сама обновляет поля — чтобы не зациклиться. */
	public static $silent = false;

	/** ID списков (инфоблоков), на которые распространяется обработчик. */
	const IBLOCK_IDS = [0]; // <-- заменить на ID нового списка

	/** Код свойства с адресом активности (без PROPERTY_). */
	const ROUTE_PROP = 'MARSHRUT_BP'; // <-- заменить на свой код

	public static function register(): void
	{
		AddEventHandler('iblock', 'OnAfterIBlockElementUpdate', [__CLASS__, 'onUpdate']);
		AddEventHandler('iblock', 'OnAfterIBlockElementSetPropertyValuesEx', [__CLASS__, 'onSetProperties']);
	}

	public static function onUpdate(&$fields): void
	{
		if (self::$silent || empty($fields['ID']))
		{
			return;
		}
		$iblockId = (int)($fields['IBLOCK_ID'] ?? 0);
		if ($iblockId <= 0)
		{
			$iblockId = (int)CIBlockElement::GetIBlockByID((int)$fields['ID']);
		}
		self::dispatch($iblockId, (int)$fields['ID']);
	}

	public static function onSetProperties($elementId, $iblockId, $propertyValues, $flags): void
	{
		if (self::$silent)
		{
			return;
		}
		self::dispatch((int)$iblockId, (int)$elementId);
	}

	private static function dispatch(int $iblockId, int $elementId): void
	{
		if ($elementId <= 0 || !in_array($iblockId, self::IBLOCK_IDS, true))
		{
			return;
		}

		$res = CIBlockElement::GetProperty($iblockId, $elementId, [], ['CODE' => self::ROUTE_PROP]);
		$route = '';
		if ($property = $res->Fetch())
		{
			$route = (string)$property['VALUE'];
		}
		if ($route === '' || strpos($route, '|') === false)
		{
			return; // активность сейчас не ждёт согласования
		}

		[$workflowId, $activityName] = explode('|', $route, 2);
		if ($workflowId === '' || $activityName === '' || !CModule::IncludeModule('bizproc'))
		{
			return;
		}

		CBPRuntime::SendExternalEvent($workflowId, $activityName, ['SYNC' => true]);
	}
}
