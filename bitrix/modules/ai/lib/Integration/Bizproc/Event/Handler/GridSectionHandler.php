<?php

declare(strict_types=1);

namespace Bitrix\Ai\Integration\Bizproc\Event\Handler;

use Bitrix\Main\Localization\Loc;

final class GridSectionHandler implements \Bitrix\Bizproc\Public\Event\GridSectionHandler
{
	public static function onBizprocGetSections(): \Bitrix\Main\EventResult
	{
		return new \Bitrix\Main\EventResult(
			\Bitrix\Main\EventResult::SUCCESS,
			[
				'sections' => [
					[
						'id' => self::getSectionId(),
						'name' => Loc::getMessage('AI_INTEGRATION_BIZPROC_EVENT_HANDLER_AI_AGENT_SECTION') ?? 'AI Agents',
					],
				],
			]
		);
	}

	public static function getSectionId(): string
	{
		return 'AI_AGENT';
	}
}

