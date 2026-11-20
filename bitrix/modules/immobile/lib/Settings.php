<?php

namespace Bitrix\ImMobile;

use Bitrix\Im\V2\Application\Features;
use Bitrix\Main\Engine\CurrentUser;
use Bitrix\Main\Loader;
use Bitrix\Vibecodeconnector\Public\Service\AvailabilityService;

class Settings
{
	public static function isBetaAvailable(): bool
	{
		return \Bitrix\Main\Config\Option::get('immobile', 'beta_available', 'N') === 'Y';
	}

	public static function isChatLocalStorageAvailable(): bool
	{
		$isChatLocalStorageAvailable = \Bitrix\Main\Config\Option::get('immobile', 'chat_local_storage_available', 'Y') === 'Y';
		if (!$isChatLocalStorageAvailable)
		{
			return false;
		}

		if (!self::isSyncServiceEnabled())
		{
			return false;
		}

		return true;
	}

	public static function isSyncServiceEnabled(): bool
	{
		if (!\Bitrix\Main\Loader::includeModule('im'))
		{
			return false;
		}

		return \Bitrix\Im\V2\Sync\SyncService::isEnable();
	}

	public static function planLimits(): ?array
	{
		if (!\Bitrix\Main\Loader::includeModule('im'))
		{
			return null;
		}

		return \Bitrix\Im\V2\TariffLimit\Limit::getInstance()->getRestrictions();
	}

	public static function getImFeatures(): ?Features
	{
		if (!\Bitrix\Main\Loader::includeModule('im'))
		{
			return null;
		}

		return Features::get();
	}

	public static function getMultipleActionMessageLimit(): ?int
	{
		if (!\Bitrix\Main\Loader::includeModule('im'))
		{
			return null;
		}

		return \Bitrix\Im\V2\Message\MessageService::getMultipleActionMessageLimit();
	}

	public static function isTasksRecentListAvailable(): bool
	{
		return Loader::includeModule('tasks');
	}


	public static function isMarketAvailable(): bool
	{
		return \Bitrix\Main\Config\Option::get('immobile', 'is_market_available', 'N') === 'Y';
	}

	public static function isVibecodeButtonAvailable(): bool
	{
		if (!Loader::includeModule('vibecodeconnector'))
		{
			return false;
		}

		if (!class_exists(AvailabilityService::class))
		{
			// TODO: remove this legacy fallback once vibecodeconnector ships the availability predicate everywhere.
			return \Bitrix\Main\Config\Option::get('immobile', 'is_vibecode_button_available', 'N') === 'Y';
		}

		$currentUserId = (int)CurrentUser::get()->getId();

		return (new AvailabilityService())->isAvailableForUser($currentUserId);
	}

	public static function isCopilotSelectModelEnabled(): bool
	{
		return true;
	}

	public static function isMarkdownParserEnabled(): bool
	{
		// Unified flag with the web messenger: im.markdown_available (see Im\V2\Application\Features)
		if (!\Bitrix\Main\Loader::includeModule('im'))
		{
			return false;
		}

		return Features::isMarkdownAvailable();
	}

	public static function isOpenlinesInMessengerV2Available(): bool
	{
		return \Bitrix\Main\Config\Option::get('immobile', 'openlines_in_messenger_v2_available', 'Y') === 'Y';
	}

	public static function isAutoTaskEnabled(): bool
	{
		if (!Loader::includeModule('im'))
		{
			return false;
		}

		return (new \Bitrix\Im\V2\Integration\AI\Restriction())->isAutoTaskActive();
	}

	public static function isAutoTaskUIAvailable(): bool
	{
		return true;
	}
}
