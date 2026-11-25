<?php

declare(strict_types=1);

namespace Bitrix\Crm\Integration\BizProc;

use Bitrix\Bizproc\Workflow\Template\WorkflowTemplateSettingsTable;
use Bitrix\Main\Loader;

final class CallAssessmentAiAgent
{
	public const SYSTEM_CODE = 'bitrix_crm_call_assessment';

	public function findLaunchedTemplateId(): ?int
	{
		if (!Loader::includeModule('bizproc'))
		{
			return null;
		}

		$row = WorkflowTemplateSettingsTable::query()
			->setSelect(['TEMPLATE_ID'])
			->where('NAME', WorkflowTemplateSettingsTable::ORIGIN_SYSTEM_CODE)
			->where('VALUE', self::SYSTEM_CODE)
			->setCacheTtl(86400)
			->setLimit(1)
			->fetch()
		;

		$templateId = (int)($row['TEMPLATE_ID'] ?? 0);

		return $templateId > 0 ? $templateId : null;
	}
}
