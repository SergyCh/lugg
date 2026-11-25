<?php

namespace Bitrix\Crm\Feature;

use Bitrix\Crm\Agent\Copilot\CallScoringV2BackfillAgent;
use Bitrix\Crm\Copilot\CallAssessment\Backfill\BackfillService;
use Bitrix\Crm\Copilot\CallScriptMaintenance\CandidatesRepository;
use Bitrix\Crm\Feature\Category\BaseCategory;
use Bitrix\Crm\Feature\Category\Experimental;
use Bitrix\Crm\Integration\AI\AIManager;
use Bitrix\Main\Config\Option;
use Bitrix\Main\Localization\Loc;

final class CallScoringV2 extends BaseFeature
{
	public function getName(): string
	{
		return Loc::getMessage('CRM_FEATURE_CALL_SCORING_V2_NAME');
	}

	public function getCategory(): BaseCategory
	{
		return Experimental::getInstance();
	}

	public function enable(): void
	{
		parent::enable();

		if (self::isBackfillNeeded())
		{
			Option::set('crm', AIManager::CALL_SCORING_V2_PENDING_BACKFILL_OPTION_NAME, 'Y');
			CallScoringV2BackfillAgent::register();
		}
		else
		{
			Option::delete('crm', ['name' => AIManager::CALL_SCORING_V2_PENDING_BACKFILL_OPTION_NAME]);
		}
	}

	public function disable(): void
	{
		parent::disable();

		Option::delete('crm', ['name' => AIManager::CALL_SCORING_V2_PENDING_BACKFILL_OPTION_NAME]);
		BackfillService::resetInflight();
	}

	protected function getOptionName(): string
	{
		return 'call_scoring_v2';
	}

	private static function isBackfillNeeded(): bool
	{
		return !empty((new CandidatesRepository())->findCallAssessmentsWithoutCriteria());
	}
}
