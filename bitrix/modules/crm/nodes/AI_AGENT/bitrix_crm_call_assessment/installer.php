<?php

declare(strict_types=1);

use Bitrix\Bizproc\Public\Entity\Template\NodesInstaller;
use Bitrix\Crm\Integration\BizProc\AiAgentLauncher;
use Bitrix\Main\Loader;
use Bitrix\Ui\Public\Services\Copilot\CopilotNameService;

return new class extends NodesInstaller
{
	private ?string $copilotName = null;

	public function getModifiedTime(): int
	{
		return /*mtime*/1784281434/*mtime*/;
	}

	public function onInstall(int $templateId): void
	{
		(new AiAgentLauncher())->launch($templateId, userId: 1);
	}

	public function getMessageReplacements(): array
	{
		$copilotReplacement = ['#COPILOT_NAME#' => $this->getCopilotName()];

		return [
			'BIZPROC_NODES_BITRIX_CRM_CALL_ASSESSMENT_DESCRIPTION_2' => $copilotReplacement,
			'BIZPROC_NODES_BITRIX_CRM_CALL_ASSESSMENT_DESCRIPTION_3' => $copilotReplacement,
		];
	}

	private function getCopilotName(): string
	{
		if ($this->copilotName === null)
		{
			$this->copilotName = Loader::includeModule('ui') && class_exists(CopilotNameService::class)
				? (new CopilotNameService())->getCopilotName()
				: 'BitrixGPT'
			;
		}

		return $this->copilotName;
	}
};
