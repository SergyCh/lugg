<?php

declare(strict_types=1);

namespace Bitrix\Crm\Agent\Copilot;

use Bitrix\Bizproc\Public\Service\Template\NodesInstallerService;
use Bitrix\Crm\Agent\AgentBase;
use Bitrix\Crm\Integration\AI\AIManager;
use Bitrix\Main\Loader;
use Bitrix\Main\Type\DateTime;
use CTimeZone;

final class CallScoringV2BootstrapAgent extends AgentBase
{
	public const AGENT_NAME = 'Bitrix\\Crm\\Agent\\Copilot\\CallScoringV2BootstrapAgent::run();';
	public const MODULE_ID = 'crm';

	private const AGENT_CONTINUE = true;
	private const AGENT_STOP = false;
	private const FALLBACK_PERIOD_SECONDS = 86400;
	private const AI_AGENT_SECTION_ID = 'AI_AGENT';

	public static function doRun(): bool
	{
		if (!AIManager::isCallScoringV2Enabled())
		{
			(new self())->setExecutionPeriod(self::FALLBACK_PERIOD_SECONDS);

			return self::AGENT_CONTINUE;
		}

		CallScoringV2SummaryAgent::register();

		if (Loader::includeModule('bizproc'))
		{
			(new NodesInstallerService())->syncSection(self::AI_AGENT_SECTION_ID);
		}

		return self::AGENT_STOP;
	}

	public static function register(): void
	{
		if (self::findAgentId() > 0)
		{
			return;
		}

		\CAgent::AddAgent(
			self::AGENT_NAME,
			self::MODULE_ID,
			'N',
			self::FALLBACK_PERIOD_SECONDS,
			'',
			'Y',
			\ConvertTimeStamp(time() + CTimeZone::GetOffset() + 60, 'FULL'),
		);
	}

	public static function runNow(): void
	{
		$now = (new DateTime())->toString();

		$agentId = self::findAgentId();
		if ($agentId > 0)
		{
			\CAgent::Update($agentId, ['NEXT_EXEC' => $now]);

			return;
		}

		\CAgent::AddAgent(
			self::AGENT_NAME,
			self::MODULE_ID,
			'N',
			self::FALLBACK_PERIOD_SECONDS,
			'',
			'Y',
			$now,
		);
	}

	private static function findAgentId(): int
	{
		$row = \CAgent::GetList(
			[],
			[
				'NAME' => self::AGENT_NAME,
				'MODULE_ID' => self::MODULE_ID,
			],
		)->Fetch();

		return (int)($row['ID'] ?? 0);
	}
}
