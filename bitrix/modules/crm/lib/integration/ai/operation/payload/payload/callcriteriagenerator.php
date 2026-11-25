<?php

namespace Bitrix\Crm\Integration\AI\Operation\Payload\Payload;

use Bitrix\AI\Tokenizer\GPT;
use Bitrix\Crm\Copilot\CallAssessment\Backfill\BackfillService;
use Bitrix\Crm\Copilot\CallScriptMaintenance\CandidatesRepository;
use Bitrix\Crm\Integration\AI\AIManager;
use Bitrix\Crm\Integration\AI\Operation\GenerateCallCriteria;
use Bitrix\Crm\Integration\AI\Operation\Payload\CalcMarkersInterface;
use Bitrix\Crm\Integration\AI\Operation\Payload\PayloadInterface;
use Bitrix\Main\Web\Json;

final class CallCriteriaGenerator extends AbstractPayload implements CalcMarkersInterface
{
	use Trait\CallAssessmentDataLoaderTrait;

	public function getPayloadCode(): string
	{
		return 'dialog_quality_criteria_generator';
	}

	public function setMarkers(array $markers): PayloadInterface
	{
		$this->markers = array_merge($markers, $this->calcMarkers());

		return $this;
	}

	public function calcMarkers(): array
	{
		$initiatedBy = $this->additionalData['initiated_by'] ?? '';

		if ($initiatedBy === GenerateCallCriteria::INITIATED_BY_SCRIPT_EDIT)
		{
			return $this->buildScriptEditMarkers();
		}

		$transcripts = array_values(array_map(
			static fn ($value) => (string)$value,
			(array)($this->additionalData['dialogues'] ?? []),
		));
		$isCreateMode = (bool)($this->additionalData['isCreateMode'] ?? false);

		$result = ['dialogues' => Json::encode($transcripts)];

		if ($isCreateMode)
		{
			$result['existing_criteria'] = Json::encode([]);

			return $result;
		}

		$assessmentSettingsId = $this->identifier->getEntityId();
		if ($assessmentSettingsId > 0)
		{
			$script = $this->loadScript($assessmentSettingsId);
			if (!empty($script['name']))
			{
				$result['script_name'] = $script['name'];
			}
			if (!empty($script['description']))
			{
				$result['script_description'] = $script['description'];
			}
			$result['existing_criteria'] = Json::encode($this->loadCriteria($assessmentSettingsId));
		}
		else
		{
			$result['existing_criteria'] = Json::encode([]);
		}

		return $result;
	}

	private function buildScriptEditMarkers(): array
	{
		$assessmentSettingsId = $this->identifier->getEntityId();

		$script = $this->loadScript($assessmentSettingsId);
		$criteria = $this->loadCriteria($assessmentSettingsId);

		$typeContext = $this->loadAssessmentTypeContext($assessmentSettingsId);

		return [
			'script_name' => $script['name'] ?? '',
			'script_description' => '',
			'existing_criteria' => Json::encode($criteria),
			'dialogues' => Json::encode($this->loadRecentTranscripts()),
			'call_type' => $typeContext['callType'],
			'client_types' => Json::encode($typeContext['clientTypes']),
		];
	}

	/**
	 * @return string[]
	 */
	private function loadRecentTranscripts(): array
	{
		$candidates = new CandidatesRepository();
		$activityIds = $candidates->findRecentTranscribedActivityIds(BackfillService::TRANSCRIPTS_LIMIT);
		if (empty($activityIds))
		{
			return [];
		}

		$transcriptsById = $candidates->loadTranscriptsForActivities($activityIds);

		$tokenizer = new GPT();
		$transcripts = [];
		$totalTokens = 0;

		foreach ($activityIds as $activityId)
		{
			if (!isset($transcriptsById[$activityId]))
			{
				continue;
			}

			$transcript = $transcriptsById[$activityId];
			$tokens = $tokenizer->count($transcript);

			if ($tokens > BackfillService::TRANSCRIPTS_TOKEN_LIMIT)
			{
				AIManager::logger()->warning(
					'{date}: {class}: transcript for activity {activity} exceeds token limit ({tokens} > {limit}) — skipping',
					[
						'class' => self::class,
						'activity' => $activityId,
						'tokens' => $tokens,
						'limit' => BackfillService::TRANSCRIPTS_TOKEN_LIMIT,
					],
				);

				continue;
			}

			if (!empty($transcripts) && $totalTokens + $tokens > BackfillService::TRANSCRIPTS_TOKEN_LIMIT)
			{
				break;
			}

			$transcripts[] = $transcript;
			$totalTokens += $tokens;
		}

		return $transcripts;
	}
}
