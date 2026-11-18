<?php

declare(strict_types=1);

namespace Bitrix\BizprocDesigner\Internal\Command\Activity\Complex;

use Bitrix\Bizproc\Activity\Dto\Complex\NodeActionCatalogEntry;
use Bitrix\Bizproc\Activity\Dto\Complex\NodeCapabilityCatalog;
use Bitrix\Bizproc\Activity\Enum\NodeBlockType;
use Bitrix\Bizproc\Internal\Service\Container;
use Bitrix\Bizproc\Runtime\ActivitySearcher\Searcher;
use Bitrix\BizprocDesigner\Infrastructure\Dto\Activity\Complex\PortRuleDto;
use Bitrix\BizprocDesigner\Infrastructure\Dto\Activity\Complex\Rule\ActionExpressionDto;
use Bitrix\BizprocDesigner\Infrastructure\Dto\Activity\Complex\Rule\BaseExpressionDto;
use Bitrix\BizprocDesigner\Infrastructure\Dto\Activity\Complex\Rule\BaseSettingsExpressionDto;
use Bitrix\BizprocDesigner\Infrastructure\Dto\Activity\Complex\Rule\ConstructionDto;
use Bitrix\BizprocDesigner\Infrastructure\Enum\ConstructionType;
use Bitrix\BizprocDesigner\Internal\Command\AbstractCommand;
use Bitrix\BizprocDesigner\Internal\Config\Feature;
use Bitrix\Main\DI\ServiceLocator;
use Bitrix\Main\Error;
use Bitrix\Main\Loader;
use Bitrix\Main\Localization\Loc;
use Bitrix\Main\Result;
use Bitrix\Main\Validation\ValidationResult;
use Bitrix\Main\Validation\ValidationService;

class ValidateSingleRuleCommand extends AbstractCommand
{
	private ValidationService $validationService;
	private readonly Searcher $searcher;

	/** @var NodeCapabilityCatalog|false|null Cache: null=not loaded, false=not found */
	private NodeCapabilityCatalog|false|null $catalogCache = null;

	/** @var array<string, true>|null Normalized action id hash-map built once from catalogCache, null until built */
	private ?array $catalogActionIdMap = null;

	/**
	 * @param PortRuleDto $portRuleDto
	 * @param Searcher|null $searcher
	 * @param string|null $activityType Host complex activity type (e.g. 'CrmCompanyComplexActivity').
	 *   When provided, the command validates block types and action IDs against the node's capability catalog.
	 * @param array|null $documentType Document type context used to resolve filterAvailable/relationsAvailable.
	 */
	public function __construct(
		public readonly PortRuleDto $portRuleDto,
		?Searcher $searcher = null,
		public readonly ?string $activityType = null,
		public readonly ?array $documentType = null,
	)
	{
		Loader::requireModule('bizproc');

		$this->validationService = ServiceLocator::getInstance()->get('main.validation.service');
		$this->searcher = $searcher ?? Container::instance()->getActivitySearcherService();
	}

	protected function execute(): ValidateSingleRuleCommandResult
	{
		foreach ($this->portRuleDto->rules as $rule)
		{
			$result = $this->validateConstructions($rule->constructions);
			if (!$result->isSuccess())
			{
				return new ValidateSingleRuleCommandResult(isFilled: false);
			}
		}

		return new ValidateSingleRuleCommandResult(isFilled: true);
	}

	/**
	 * @param list<ConstructionDto> $constructions
	 * @return Result
	 */
	protected function validateConstructions(array $constructions): Result
	{
		// Server-side uniqueness guard: at most one base-settings construction per rule.
		$baseSettingsCount = 0;
		foreach ($constructions as $construction)
		{
			if ($construction->constructionType === ConstructionType::BASE_SETTINGS)
			{
				$baseSettingsCount++;
				if ($baseSettingsCount > 1)
				{
					$result = new Result();
					$result->addError(new Error(
						Loc::getMessage('BIZPROCDESIGNER_COMMAND_VALIDATE_SINGLE_RULE_BASE_SETTINGS_DUPLICATE')
						?? 'Only one base-settings construction is allowed per node.',
						'ERR-BASE-SETTINGS-DUPLICATE',
					));

					return $result;
				}
			}
		}

		foreach ($constructions as $construction)
		{
			$expression = $construction->expression;

			if ($this->activityType !== null)
			{
				$blockTypeResult = $this->validateConstructionBlockType($construction);
				if (!$blockTypeResult->isSuccess())
				{
					return $blockTypeResult;
				}
			}

			// Base-settings is optional (absence is valid); only validate when present.
			if (
				$construction->constructionType === ConstructionType::BASE_SETTINGS
				&& $expression instanceof BaseSettingsExpressionDto
			)
			{
				$baseSettingsResult = $this->validateBaseSettings($expression);
				if (!$baseSettingsResult->isSuccess())
				{
					return $baseSettingsResult;
				}

				continue;
			}

			$result = $this->validateExpression($expression, $construction->constructionType);
			if (!$result->isSuccess())
			{
				return $result;
			}
		}

		return new Result();
	}

	/**
	 * Validate a present BASE_SETTINGS construction. Required-field checks are done by the
	 * backing node-action's own ValidateProperties during save (internalizeNodeActionProperties).
	 */
	private function validateBaseSettings(BaseSettingsExpressionDto $expression): Result
	{
		$result = new Result();
		$activityData = $expression->activityData ?? [];

		// Node-action-backed base-settings (actionId !== null): enforce catalog membership and the
		// declared-vs-actual payload guard, identically to ACTION constructions. When actionId is
		// null the construction is host-merged and this extra validation is skipped (legacy behavior).
		if (
			$this->activityType !== null
			&& $expression->actionId !== null
			&& $expression->actionId !== ''
		)
		{
			$this->validateActionCatalogMembership(
				$expression->actionId,
				(string)($activityData['Type'] ?? ''),
				$result,
			);
		}

		return $result;
	}

	/**
	 * Validate that the block type of a construction is allowed by the node's capability descriptor.
	 * Only condition/action/filter/output are validated; relations/group/storages are
	 * not yet active in the pipeline and are not checked here.
	 */
	private function validateConstructionBlockType(ConstructionDto $construction): Result
	{
		$nodeBlockType = $this->resolveNodeBlockType($construction->constructionType);
		if ($nodeBlockType === null)
		{
			// Unknown ConstructionType not in the validated set — skip
			return new Result();
		}

		$catalog = $this->getCatalog();
		if ($catalog === null)
		{
			// No catalog available — skip descriptor validation (graceful degradation)
			return new Result();
		}

		if (!$catalog->availableBlocks->isAvailable($nodeBlockType))
		{
			$result = new Result();
			$result->addError(new Error(
				Loc::getMessage('BIZPROCDESIGNER_COMMAND_VALIDATE_SINGLE_RULE_BLOCK_NOT_AVAILABLE', [
					'#BLOCK#' => $nodeBlockType->value,
				]) ?? sprintf('Block type "%s" is not available for this node.', $nodeBlockType->value),
				'ERR-BLOCK-NOT-AVAILABLE',
			));

			return $result;
		}

		return new Result();
	}

	/**
	 * Validate that an action in an ACTION construction is present in the node's capability catalog.
	 * Checks actual activityData.Type against declared actionId to prevent payload substitution.
	 *
	 * @param ActionExpressionDto $expression
	 * @param ConstructionType $constructionType The construction type; catalog check is only done for ACTION.
	 * @param ValidationResult $result
	 */
	private function validateActionInCatalog(
		ActionExpressionDto $expression,
		ConstructionType $constructionType,
		ValidationResult $result,
	): void
	{
		// Catalog actions check applies only to ACTION constructions, not FILTER.
		if ($constructionType !== ConstructionType::ACTION)
		{
			return;
		}

		$this->validateActionCatalogMembership(
			$expression->actionId,
			(string)($expression->activityData['Type'] ?? ''),
			$result,
		);
	}

	/**
	 * Payload-guard (declared actionId vs actual activityData.Type) plus node catalog membership.
	 * Shared by ACTION constructions and node-action-backed BASE_SETTINGS constructions so the same
	 * substitution guard and catalog check apply regardless of how the node-action reached the node.
	 *
	 * @param string|null $declaredActionId Action id declared by the client.
	 * @param string $actualType activityData.Type carried by the actual payload.
	 * @param Result $result Accumulator for validation errors (ValidationResult or plain Result).
	 */
	private function validateActionCatalogMembership(
		?string $declaredActionId,
		string $actualType,
		Result $result,
	): void
	{
		$catalog = $this->getCatalog();
		if ($catalog === null)
		{
			return;
		}

		// Detect payload substitution — declared actionId vs actual activityData.Type.
		$actualActionId = $actualType !== '' ? $actualType : (string)$declaredActionId;

		$normalizedDeclared = $this->searcher->normalizeActivityCode((string)$declaredActionId);
		$normalizedActual = $this->searcher->normalizeActivityCode($actualActionId);

		if ($normalizedDeclared !== $normalizedActual)
		{
			$message = Loc::getMessage('BIZPROCDESIGNER_COMMAND_VALIDATE_SINGLE_RULE_PAYLOAD_TYPE_MISMATCH', [
				'#DECLARED#' => $declaredActionId,
				'#ACTUAL#' => $actualActionId,
			]) ?? sprintf(
				'Payload type "%s" does not match declared action "%s".',
				$actualActionId,
				(string)$declaredActionId,
			);
			$result->addError(new Error($message, 'ERR-ACTION-TYPE-MISMATCH'));

			return;
		}

		// Build the normalized hash-map once per command instance.
		if ($this->catalogActionIdMap === null)
		{
			$this->catalogActionIdMap = [];
			foreach ($catalog->actions as $action)
			{
				$id = $action instanceof NodeActionCatalogEntry
					? $action->id
					: (string)($action['id'] ?? '');
				if ($id !== '')
				{
					$this->catalogActionIdMap[$this->searcher->normalizeActivityCode($id)] = true;
				}
			}
		}

		if (!isset($this->catalogActionIdMap[$normalizedActual]))
		{
			$message = Loc::getMessage('BIZPROCDESIGNER_COMMAND_VALIDATE_SINGLE_RULE_ACTION_NOT_IN_CATALOG', [
				'#NAME#' => $actualActionId,
			]) ?? sprintf('Action "%s" is not available for this node.', $actualActionId);
			$result->addError(new Error($message, 'ERR-ACTION-NOT-IN-CATALOG'));
		}
	}

	private function getCatalog(): ?NodeCapabilityCatalog
	{
		if ($this->activityType === null)
		{
			return null;
		}

		if ($this->catalogCache === null)
		{
			$fixedDocumentType = Container::instance()
				->getComplexActivityService()
				->getFixedDocumentTypeForNodeAction($this->activityType)
			;
			$moduleId = (string)($fixedDocumentType[0] ?? ($this->documentType[0] ?? ''));

			$filterModuleSupported = Container::instance()
				->getFilterResultPropertyResolverRegistry()
				->supportsModule($moduleId)
			;
			$filterAvailable = Feature::instance()->isNodeFilterAvailable() && $filterModuleSupported;
			$relationsAvailable = Feature::instance()->areComplexNodeConnectionsAvailable();

			$catalog = Container::instance()->getCapabilityCatalogService()->getCatalogForNode(
				activityType: $this->activityType,
				filterModuleSupported: $filterModuleSupported,
				filterAvailable: $filterAvailable,
				relationsAvailable: $relationsAvailable,
			);

			$this->catalogCache = $catalog ?? false;
		}

		return $this->catalogCache === false ? null : $this->catalogCache;
	}

	/**
	 * Map ConstructionType to NodeBlockType for descriptor validation.
	 * Returns null for types not in the validated set.
	 */
	private function resolveNodeBlockType(ConstructionType $constructionType): ?NodeBlockType
	{
		return match ($constructionType)
		{
			ConstructionType::IF_CONDITION,
			ConstructionType::AND_CONDITION,
			ConstructionType::OR_CONDITION => NodeBlockType::CONDITION,
			ConstructionType::ACTION => NodeBlockType::ACTION,
			ConstructionType::FILTER => NodeBlockType::FILTER,
			ConstructionType::OUTPUT => NodeBlockType::OUTPUT,
			// Security: validate base-settings availability against the node descriptor.
			// Blocks a direct payload that sends BASE_SETTINGS on a node where the block
			// is not declared as available (availableBlocks['base-settings'].available === false).
			ConstructionType::BASE_SETTINGS => NodeBlockType::BASE_SETTINGS,
			default => null,
		};
	}

	private function validateExpression(BaseExpressionDto $expression, ConstructionType $constructionType): ValidationResult
	{
		$result = $this->validationService->validate($expression);

		if ($expression instanceof ActionExpressionDto && $expression->actionId)
		{
			$this->validateAction($expression, $constructionType, $result);
		}

		return $result;
	}

	private function validateAction(
		ActionExpressionDto $expression,
		ConstructionType $constructionType,
		ValidationResult $result,
	): void
	{
		$description = $this->searcher->searchByCode($expression->actionId);
		if (!$description)
		{
			$message = Loc::getMessage('BIZPROCDESIGNER_COMMAND_VALIDATE_SINGLE_RULE_NO_ACTIVITY', [
				'#NAME#' => $expression->actionId,
			]);
			$result->addError(new Error($message));

			return;
		}

		$handlesDocument = $description->getNodeActionSettings()['HANDLES_DOCUMENT'] ?? false;
		if ($handlesDocument && empty($expression->document))
		{
			$message = Loc::getMessage('BIZPROCDESIGNER_COMMAND_VALIDATE_SINGLE_RULE_NO_HANDLE_DOCUMENT', [
				'#NAME#' => $description->getName(),
			]);

			$result->addError(new Error($message));
		}

		if ($this->activityType !== null)
		{
			$this->validateActionInCatalog($expression, $constructionType, $result);
		}
	}
}
