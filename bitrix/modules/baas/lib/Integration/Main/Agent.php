<?php

namespace Bitrix\Baas\Integration\Main;

class Agent
{
	public static function sendLogs(): void
	{
		if (
			\Bitrix\Main\Loader::includeModule('baas')
			&& (new \Bitrix\Baas\Baas())->isAvailable()
		)
		{
			(new \Bitrix\Baas\Service\DataManager())->sendLog();
		}
	}
}
