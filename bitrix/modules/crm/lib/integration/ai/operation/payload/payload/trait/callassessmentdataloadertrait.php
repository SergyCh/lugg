<?php

namespace Bitrix\Crm\Integration\AI\Operation\Payload\Payload\Trait;

use Bitrix\Crm\Copilot\CallAssessment\Controller\CopilotCallAssessmentController;
use Bitrix\Crm\Copilot\CallAssessment\Controller\CopilotCallAssessmentCriteriaController;
use Bitrix\Crm\Copilot\CallAssessment\Enum\CallType;
use Bitrix\Crm\Copilot\CallAssessment\Enum\ClientType;

trait CallAssessmentDataLoaderTrait
{
	protected function loadScript(int $assessmentSettingsId, array $additionalFilter = []): array
	{
		if ($assessmentSettingsId <= 0)
		{
			return [];
		}

		$filter = array_merge(['ID' => $assessmentSettingsId], $additionalFilter);

		$items = CopilotCallAssessmentController::getInstance()->getList([
			'select' => ['ID', 'TITLE', 'DESCRIPTION'],
			'filter' => $filter,
			'limit' => 1,
		])->collectValues();

		$item = reset($items);
		if (!$item)
		{
			return [];
		}

		return [
			'name' => $item['TITLE'] ?? '',
			'description' => $item['DESCRIPTION'] ?? '',
		];
	}

	/**
	 * @return array{callType: string, clientTypes: string[]}
	 */
	protected function loadAssessmentTypeContext(int $assessmentSettingsId): array
	{
		if ($assessmentSettingsId <= 0)
		{
			return [
				'callType' => '',
				'clientTypes' => [],
			];
		}

		$collection = CopilotCallAssessmentController::getInstance()->getList([
			'select' => [
				'ID',
				'CALL_TYPE',
				'CLIENT_TYPES.CLIENT_TYPE_ID',
			],
			'filter' => [
				'=ID' => $assessmentSettingsId,
			],
			'limit' => 1,
		]);

		$entity = null;
		foreach ($collection as $row)
		{
			$entity = $row;

			break;
		}

		if ($entity === null)
		{
			return [
				'callType' => '',
				'clientTypes' => [],
			];
		}

		$callTypeTitle = CallType::getTitle($entity->getCallType()) ?? '';

		$clientTypeIds = [];
		foreach ($entity->getClientTypes() ?? [] as $clientType)
		{
			$clientTypeIds[] = $clientType->getClientTypeId();
		}

		return [
			'callType' => $callTypeTitle,
			'clientTypes' => ClientType::getTitleList($clientTypeIds),
		];
	}

	protected function loadCriteria(int $assessmentSettingsId): array
	{
		if ($assessmentSettingsId <= 0)
		{
			return [];
		}

		$rows = CopilotCallAssessmentCriteriaController::getInstance()->getList([
			'select' => ['TITLE', 'DESCRIPTION'],
			'filter' => ['=ASSESSMENT_ID' => $assessmentSettingsId],
		]);

		$result = [];
		foreach ($rows as $row)
		{
			$result[] = [
				'name' => $row['TITLE'] ?? '',
				'description' => $row['DESCRIPTION'] ?? '',
			];
		}

		return $result;
	}
}
