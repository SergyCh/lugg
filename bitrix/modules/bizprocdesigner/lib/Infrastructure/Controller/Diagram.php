<?php

namespace Bitrix\BizprocDesigner\Infrastructure\Controller;

use Bitrix\Bizproc\Api;
use Bitrix\Bizproc\Api\Enum\ErrorMessage;
use Bitrix\Bizproc\Public\Command\WorkflowTemplate\UpdateWorkflowTemplate\UpdateWorkflowTemplateCommand;
use Bitrix\Bizproc\Workflow\Template\Entity\WorkflowTemplateTable;
use Bitrix\Bizproc\Workflow\Template\Converter\NodesToTemplate;
use Bitrix\Bizproc\Workflow\Template\Converter\TemplateToNodes;
use Bitrix\Bizproc\Workflow\Template\Converter\SequentialToNodeWorkflow;
use Bitrix\BizprocDesigner\Infrastructure\Enum\StartTrigger;
use Bitrix\BizprocDesigner\Internal\Config\Feature;
use Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Service\AgentWebhookService;
use Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Service\DocumentAccessService;
use Bitrix\BizprocDesigner\Internal\Service\Container;
use Bitrix\Main\Application;
use Bitrix\Main\ArgumentException;
use Bitrix\Main\DI\Exception\CircularDependencyException;
use Bitrix\Main\Engine\CurrentUser;
use Bitrix\Main\Engine\JsonController;
use Bitrix\Main\Error;
use Bitrix\Main\Loader;
use Bitrix\Main\LoaderException;
use Bitrix\Main\Localization\Loc;
use Bitrix\Main\ObjectNotFoundException;
use Bitrix\Main\ObjectPropertyException;
use Bitrix\Main\SystemException;

class Diagram extends JsonController
{
	/**
	 * @throws LoaderException
	 */
	protected function init(): void
	{
		parent::init();

		Loader::requireModule('bizproc');
	}

	public function getAction(
		int $templateId = 0,
		?array $documentType = null,
		?string $startTrigger = null,
	): ?array
	{
		$validatedStartTrigger = $this->validateStartTrigger($startTrigger);

		$data = $this->getTemplateData($templateId, $documentType, $validatedStartTrigger);

		if ($data)
		{
			$companyName = \Bitrix\Main\Config\Option::get('bitrix24', 'site_title');
			$data['companyName'] = $companyName;
		}

		return $data;
	}

	public function publicateAction(): ?array
	{
		$diagramData = $this->prepareDiagramData();

		if ($diagramData === null)
		{
			return null;
		}

		$templateId = (int)$diagramData['templateId'];
		$tpl = $templateId > 0 ? $this->getTpl($templateId) : null;

		if ($templateId > 0 && $tpl === null)
		{
			// Same anti-oracle guard as getTemplateData: a missing record must not reveal its
			// (non-)existence to a non-admin CreateWorkflow author, who otherwise passes the
			// document-type check in prepareDiagramData.
			if (!$diagramData['user']->isAdmin())
			{
				$this->addError(ErrorMessage::ACCESS_DENIED->getCodedError());

				return null;
			}

			$this->addError(ErrorMessage::TEMPLATE_NOT_FOUND->getCodedError(['#ID#' => $templateId]));

			return null;
		}

		if ($tpl !== null && !$this->canWriteTemplate($tpl, $diagramData['user']))
		{
			// Authorize against the target template's own document type, not the request one, so a
			// foreign template returns a uniform ACCESS_DENIED (no existence/type oracle, no cross-type
			// overwrite). Mirrors getTemplateData.
			$this->addError(ErrorMessage::ACCESS_DENIED->getCodedError());

			return null;
		}

		if ($tpl !== null && $tpl->getType() !== Api\Enum\Template\WorkflowTemplateType::Nodes->value)
		{
			$this->addError(
				new Error(Loc::getMessage('BIZPROCDESIGNER_CONTROLLER_DIAGRAM_ERROR_TEMPLATE_TYPE')),
			);

			return null;
		}

		return $this->saveTemplate(
			$diagramData['templateId'],
			$diagramData['fields'],
			$diagramData['user'],
		);
	}

	public function publicateDraftAction(): ?array
	{
		$diagramData = $this->prepareDiagramData();

		if ($diagramData === null)
		{
			return null;
		}

		$templateId = (int)$diagramData['templateId'];
		$tpl = $templateId > 0 ? $this->getTpl($templateId) : null;

		if ($templateId > 0 && $tpl === null)
		{
			// Same anti-oracle guard as getTemplateData: a missing record must not reveal its
			// (non-)existence to a non-admin CreateWorkflow author, who otherwise passes the
			// document-type check in prepareDiagramData.
			if (!$diagramData['user']->isAdmin())
			{
				$this->addError(ErrorMessage::ACCESS_DENIED->getCodedError());

				return null;
			}

			$this->addError(ErrorMessage::TEMPLATE_NOT_FOUND->getCodedError(['#ID#' => $templateId]));

			return null;
		}

		if ($tpl !== null && !$this->canWriteTemplate($tpl, $diagramData['user']))
		{
			// Authorize against the target template's own document type, not the request one, so a
			// foreign template returns a uniform ACCESS_DENIED (no existence/type oracle, no cross-type
			// overwrite). Mirrors getTemplateData.
			$this->addError(ErrorMessage::ACCESS_DENIED->getCodedError());

			return null;
		}

		if ($tpl !== null && $tpl->getType() !== Api\Enum\Template\WorkflowTemplateType::Nodes->value)
		{
			return ['templateDraftId' => 0];
		}

		return $this->saveTemplateDraft(
			$diagramData['templateId'],
			$diagramData['fields'],
			$diagramData['user'],
			$diagramData['draftId'],
		);
	}

	public function updateTemplateAction(int $templateId, array $data): ?array
	{
		$user = new \CBPWorkflowTemplateUser(\CBPWorkflowTemplateUser::CurrentUser);
		if (!$user->isAdmin())
		{
			$this->addError(ErrorMessage::ACCESS_DENIED->getCodedError());

			return null;
		}

		$result = (new UpdateWorkflowTemplateCommand($templateId, $data))->run();
		if (!$result->isSuccess())
		{
			$this->addErrors($result->getErrors());

			return null;
		}

		return $result->getData();
	}

	/**
	 * @throws LoaderException
	 * @throws ArgumentException
	 * @throws CircularDependencyException
	 * @throws ObjectNotFoundException
	 * @throws ObjectPropertyException
	 * @throws SystemException
	 */
	public function connectAgentAction(int $templateId): ?array
	{
		$userId = $this->authorizeAgentTemplate($templateId);
		if ($userId === null)
		{
			return null;
		}

		$webhookResult = (new AgentWebhookService())->ensureWebhookUrl($userId, $templateId);

		if (!$webhookResult->isSuccess())
		{
			$this->addErrors($webhookResult->getErrors());

			return null;
		}

		$data = $webhookResult->getData();

		return $this->buildConnectResponse(
			$templateId,
			$data['url'],
			['connected' => $data['connected'], 'expiresAt' => $data['expiresAt']],
		);
	}

	/**
	 * @throws LoaderException
	 * @throws ArgumentException
	 * @throws CircularDependencyException
	 * @throws ObjectNotFoundException
	 * @throws ObjectPropertyException
	 * @throws SystemException
	 */
	public function revokeAgentAction(int $templateId): ?array
	{
		$userId = $this->authorizeAgentTemplate($templateId);
		if ($userId === null)
		{
			return null;
		}

		$revokeResult = (new AgentWebhookService())->revoke($userId, $templateId);

		if (!$revokeResult->isSuccess())
		{
			$this->addErrors($revokeResult->getErrors());

			return null;
		}

		return [
			'connected' => false,
			'expiresAt' => null,
		];
	}

	/**
	 * @throws LoaderException
	 * @throws ArgumentException
	 * @throws CircularDependencyException
	 * @throws ObjectNotFoundException
	 * @throws ObjectPropertyException
	 * @throws SystemException
	 */
	public function regenerateAgentAction(int $templateId): ?array
	{
		$userId = $this->authorizeAgentTemplate($templateId);
		if ($userId === null)
		{
			return null;
		}

		$regenerateResult = (new AgentWebhookService())->regenerate($userId, $templateId);

		if (!$regenerateResult->isSuccess())
		{
			$this->addErrors($regenerateResult->getErrors());

			return null;
		}

		$data = $regenerateResult->getData();

		return $this->buildConnectResponse(
			$templateId,
			$data['url'],
			['connected' => $data['connected'], 'expiresAt' => $data['expiresAt']],
		);
	}

	/**
	 * @throws LoaderException
	 * @throws ArgumentException
	 * @throws CircularDependencyException
	 * @throws ObjectNotFoundException
	 * @throws ObjectPropertyException
	 * @throws SystemException
	 */
	public function agentStatusAction(int $templateId): ?array
	{
		$userId = $this->authorizeAgentTemplate($templateId);
		if ($userId === null)
		{
			return null;
		}

		return (new AgentWebhookService())->getStatus($userId, $templateId);
	}

	/**
	 * Shared access boundary for every agent-token action: refuses when the external AI agent feature
	 * is not accessible (rollout flag off, or AI tariff / region unavailable), then resolves the
	 * template for the current user and checks CreateWorkflow at the document-type level. Returns the
	 * userId on success, or null after registering the matching error.
	 *
	 * @throws ArgumentException
	 * @throws CircularDependencyException
	 * @throws ObjectNotFoundException
	 * @throws ObjectPropertyException
	 * @throws SystemException
	 */
	private function authorizeAgentTemplate(int $templateId): ?int
	{
		if (!Feature::instance()->isExternalAiAgentAccessible())
		{
			$this->addError(ErrorMessage::ACCESS_DENIED->getError());

			return null;
		}

		$userId = (int)CurrentUser::get()->getId();
		$identifier = Container::getAgentWorkflowResolverService()->resolveByTemplateId($templateId, $userId);

		if ($identifier === null)
		{
			$this->addError(ErrorMessage::TEMPLATE_NOT_FOUND->getError(['#ID#' => $templateId]));

			return null;
		}

		if (!(new DocumentAccessService())->canCreate($userId, $identifier->documentDescription))
		{
			$this->addError(ErrorMessage::ACCESS_DENIED->getError());

			return null;
		}

		return $userId;
	}

	/**
	 * Builds the connect/regenerate response payload from the base webhook URL and the token status.
	 * The /rest/api/ prefix is added here: the controller is the single owner of it; the
	 * webhook URL from the service has /rest/<userId>/<token>.
	 *
	 * @param array{connected: bool, expiresAt: int|null} $status
	 *
	 * @return array{connectUrl: string, commands: array{claude: string, codex: string, universal: string}, expiresAt: int|null, connected: bool}
	 */
	private function buildConnectResponse(int $templateId, string $baseUrl, array $status): array
	{
		$base = rtrim($baseUrl, '/');
		$v3Base = preg_replace('#/rest/#', '/rest/api/', $base, 1);
		$connectUrl = $v3Base . '/bizprocdesigner.agent.connect?templateId=' . $templateId;

		return [
			'connectUrl' => $connectUrl,
			'commands' => [
				'claude' => Loc::getMessage('BIZPROCDESIGNER_CONTROLLER_DIAGRAM_CONNECT_AGENT_CLAUDE', ['#URL#' => $connectUrl]),
				'codex' => Loc::getMessage('BIZPROCDESIGNER_CONTROLLER_DIAGRAM_CONNECT_AGENT_CODEX', ['#URL#' => $connectUrl]),
				'universal' => Loc::getMessage('BIZPROCDESIGNER_CONTROLLER_DIAGRAM_CONNECT_AGENT_UNIVERSAL', ['#URL#' => $connectUrl]),
			],
			'expiresAt' => $status['expiresAt'],
			'connected' => $status['connected'],
		];
	}

	private function getTemplateData(int $id, ?array $newDocumentType, ?string $startTrigger = null): ?array
	{
		$tpl = $id > 0 ? $this->getTpl($id) : null;
		$user = new \CBPWorkflowTemplateUser(\CBPWorkflowTemplateUser::CurrentUser);

		if ($id > 0 && $tpl === null)
		{
			// A missing record has no valid document type to authorize against, so it is gated by the
			// document-type-independent admin check. Existence must not leak to non-admins: they get a
			// uniform ACCESS_DENIED just like for a foreign template.
			if (!$user->isAdmin())
			{
				$this->addError(ErrorMessage::ACCESS_DENIED->getCodedError());

				return null;
			}

			$this->addError(ErrorMessage::TEMPLATE_NOT_FOUND->getCodedError(['#ID#' => $id]));

			return null;
		}

		$documentType = $tpl ? $tpl->getDocumentComplexType() : $newDocumentType;
		$canWrite = $documentType && \CBPDocument::CanUserOperateDocumentType(
			\CBPCanUserOperateOperation::CreateWorkflow,
			$user->getId(),
			$documentType,
		);

		if (!$canWrite)
		{
			$this->addError(ErrorMessage::ACCESS_DENIED->getCodedError());

			return null;
		}

		if ($id === 0 && $documentType)
		{
			$tpl = $this->createEmptyTemplate($documentType, $startTrigger);
		}

		if (!$tpl)
		{
			$this->addError(ErrorMessage::TEMPLATE_NOT_FOUND->getCodedError(['#ID#' => $id]));

			return null;
		}

		$draftId = 0;

		if (
			$tpl->getType() !== Api\Enum\Template\WorkflowTemplateType::Nodes->value
			&& !defined('\Bitrix\Bizproc\Dev\ENV')
		)
		{
			$this->addError(
				new Error(Loc::getMessage('BIZPROCDESIGNER_CONTROLLER_DIAGRAM_ERROR_TEMPLATE_TYPE')),
			);

			return null;
		}

		$draftTplData = $tpl->getTemplateDraft()->getAll()[0] ?? null;
		if ($draftTplData)
		{
			$draftId = $draftTplData->getId();
			$draftTemplateData = $draftTplData->getTemplateData();
			$tplData = $draftTemplateData['TEMPLATE'];
		}
		else
		{
			$tplData = $tpl->getTemplate();
		}
		$trackOn = (int)\Bitrix\Main\Config\Option::get('bizproc', 'tpl_track_on_' . $id, 0);

		$relationsRuntimeAvailable = Feature::instance()->areComplexNodeConnectionsAvailable();
		[$blocks, $connections] = (new TemplateToNodes($tplData, $relationsRuntimeAvailable))->convert();
		[$publishedBlocks, $publishedConnection] = (new TemplateToNodes($tpl->getTemplate(), $relationsRuntimeAvailable))->convert();

		$templateMeta = array_merge($tpl->collectValues(), ['TRACK_ON' => $trackOn]);
		if ($draftTplData)
		{
			$draftMetaFields = ['CONSTANTS', 'VARIABLES', 'PARAMETERS'];
			foreach ($draftMetaFields as $field)
			{
				if (isset($draftTemplateData[$field]))
				{
					$templateMeta[$field] = $draftTemplateData[$field];
				}
			}
		}

		return [
			'template' => $templateMeta,
			'templateId' => $tpl->getId(),
			'draftId' => $draftId,
			'documentType' => $documentType,
			'documentTypeSigned' => \CBPDocument::signDocumentType($documentType),
			'blocks' => $blocks,
			'connections' => $connections,
			'publishedBlocks' => $publishedBlocks,
			'publishedConnection' => $publishedConnection,
		];
	}

	/**
	 * @param array $documentType
	 * @param string|null $startTrigger
	 * @return \Bitrix\Bizproc\Workflow\Template\Tpl|null
	 */
	private function createEmptyTemplate(array $documentType, ?string $startTrigger = null): ?\Bitrix\Bizproc\Workflow\Template\Tpl
	{
		$tpl = $this->getDefaultTemplateFields($startTrigger);
		$user = new \CBPWorkflowTemplateUser(\CBPWorkflowTemplateUser::CurrentUser);
		$fields = $this->prepareFields($tpl, $documentType);
		$request = new Api\Request\WorkflowTemplateService\SaveTemplateRequest(
			templateId: 0,
			parameters: [],
			fields: $fields,
			user: $user,
			checkAccess: false,
		);
		$templateService = new Api\Service\WorkflowTemplateService();
		$result = $templateService->saveTemplate($request);

		if (!$result->isSuccess())
		{
			$this->addErrors($result->getErrors());

			return null;
		}

		return $this->getTpl($result->getTemplateId());
	}

	private function getDefaultTemplateFields(?string $startTrigger = null): array
	{
		$template = [];

		$converter = new SequentialToNodeWorkflow([]);
		if ($startTrigger)
		{
			$converter->setStartTrigger($startTrigger);
		}
		$template['TEMPLATE'] = $converter->convert();

		$template['NAME'] = Loc::getMessage('BIZPROCDESIGNER_CONTROLLER_DIAGRAM_TEMPLATE_DEFAULT_TITLE');
		$template['AUTO_EXECUTE'] = \CBPDocumentEventType::None;
		$template['DESCRIPTION'] = '';
		$template['PARAMETERS'] = [];
		$template['VARIABLES'] = [];
		$template['CONSTANTS'] = [];
		$template['TEMPLATE_SETTINGS'] = [];

		return $template;
	}

	private function prepareFields(array $template, array $documentType): array
	{
		return [
			'TEMPLATE' => $template['TEMPLATE'],
			'DOCUMENT_TYPE' => $documentType,
			'NAME' => $template['NAME'],
			'DESCRIPTION' => $template['DESCRIPTION'],
			'PARAMETERS' => $template['PARAMETERS'],
			'VARIABLES' => $template['VARIABLES'],
			'CONSTANTS' => $template['CONSTANTS'],
			'TEMPLATE_SETTINGS' => $template['TEMPLATE_SETTINGS'],
			'AUTO_EXECUTE' => $template['AUTO_EXECUTE'],
		];
	}

	/**
	 * @return array{templateId: int, fields: array, user: \CBPWorkflowTemplateUser, draftId: int}|null
	 */
	private function prepareDiagramData(): ?array
	{
		$user = new \CBPWorkflowTemplateUser(\CBPWorkflowTemplateUser::CurrentUser);

		$json = Application::getInstance()->getContext()->getRequest()->getJsonList();
		$templateId = (int)$json->get('templateId');
		$documentType = \CBPDocument::unSignDocumentType($json->get('documentTypeSigned'));

		$canWrite = $documentType && \CBPDocument::CanUserOperateDocumentType(
			\CBPCanUserOperateOperation::CreateWorkflow,
			$user->getId(),
			$documentType,
		);

		if (!$canWrite)
		{
			$this->addError(ErrorMessage::ACCESS_DENIED->getCodedError());

			return null;
		}

		$blocks = (array)$json->get('blocks');
		$connections = (array)$json->get('connections');
		$converter = new NodesToTemplate($blocks, $connections);

		$template = $json->get('template');
		$template['TEMPLATE'] = $converter->convert();
		$fields = $this->prepareFields($template, $documentType);

		$draftId = (int)$json->get('draftId');

		return [
			'templateId' => $templateId,
			'fields' => $fields,
			'user' => $user,
			'draftId' => $draftId,
		];
	}

	private function canWriteTemplate(
		\Bitrix\Bizproc\Workflow\Template\Tpl $tpl,
		\CBPWorkflowTemplateUser $user,
	): bool
	{
		$documentType = $tpl->getDocumentComplexType();

		return (bool)$documentType && \CBPDocument::CanUserOperateDocumentType(
			\CBPCanUserOperateOperation::CreateWorkflow,
			$user->getId(),
			$documentType,
		);
	}

	private function saveTemplate(
		int $templateId,
		array $fields,
		\CBPWorkflowTemplateUser $user,
	): ?array
	{
		$templateService = new Api\Service\WorkflowTemplateService();
		$request = new Api\Request\WorkflowTemplateService\SaveTemplateRequest(
			$templateId,
			[],
			$fields,
			$user,
			false,
		);
		$result = $templateService->saveTemplate($request);

		if (!$result->isSuccess())
		{
			$this->addErrors($result->getErrors());
		}

		return $result->getData();
	}

	private function saveTemplateDraft(
		int $templateId,
		array $fields,
		\CBPWorkflowTemplateUser $user,
		int $draftId,
	): array
	{
		$request = new Api\Request\WorkflowTemplateService\SaveTemplateDraftRequest(
			$templateId,
			[],
			$fields,
			$user,
			false,
			$draftId,
		);

		$templateService = new Api\Service\WorkflowTemplateService();
		$result = $templateService->saveTemplateDraft($request);

		if (!$result->isSuccess())
		{
			$this->addErrors($result->getErrors());
		}

		return $result->getData();
	}

	/**
	 * @param int $id
	 * @return \Bitrix\Bizproc\Workflow\Template\Tpl
	 * @throws \Bitrix\Main\ArgumentException
	 * @throws \Bitrix\Main\ObjectPropertyException
	 * @throws \Bitrix\Main\SystemException
	 */
	private function getTpl(int $id): ?\Bitrix\Bizproc\Workflow\Template\Tpl
	{
		$tpl = WorkflowTemplateTable::query()
			->where('ID', $id)
			->whereNull('SYSTEM_CODE')
			->setSelect([
				'*',
				'TEMPLATE_SETTINGS',
				'TEMPLATE_DRAFT.TEMPLATE_DATA',
			])
			->setLimit(1)
			->setOrder(['TEMPLATE_DRAFT.CREATED' => 'DESC'])
			->exec()
			->fetchObject()
		;

		return $tpl;
	}

	private function validateStartTrigger(?string $startTrigger): ?string
	{
		if (is_null($startTrigger))
		{
			return null;
		}

		return StartTrigger::tryFrom($startTrigger)?->value;
	}
}
