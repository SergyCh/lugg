<?php

declare(strict_types=1);

namespace Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Service;

use Bitrix\Bizproc\Activity\ActivityDescription;
use Bitrix\Bizproc\Activity\Enum\ActivityNodeType;
use Bitrix\Bizproc\Internal\Entity\Activity\Result\ActivityAiDescriptionResult;
use Bitrix\Bizproc\Internal\Service\Container as BizprocContainer;
use Bitrix\BizprocDesigner\Internal\Config\Feature;
use Bitrix\BizprocDesigner\Internal\Entity\ComplexBlockDetail;
use Bitrix\BizprocDesigner\Internal\Entity\ComplexNodeAction;

/**
 * Builds the complex-node detail (DTO-02) for a block: the dictionary of allowed sub-actions,
 * the fixed document type and the node-filter availability in the current environment.
 *
 * Shared by the REST catalog ({@see AgentBlockCatalogService}) and the Marta catalog
 * ({@see BlockDescriptionService}) so both derive the detail from the single source of truth used by
 * the manual editor ({@see \Bitrix\Bizproc\Internal\Service\Activity\ComplexActivityService}) -
 * never from a parallel AI-side description. Mirrors the logic of the manual editor's
 * {@see \Bitrix\BizprocDesigner\Infrastructure\Controller\Activity\Complex::loadSettingsAction()}
 * without copying it.
 */
final class ComplexBlockDetailFactory
{
	/**
	 * Returns the complex detail for the block, or `null` when the block is not a COMPLEX node
	 * (behaviour is unchanged for simple/trigger/operators blocks, which never carry a complex detail).
	 *
	 * @param string $blockType activity code of the block (any case; normalized internally)
	 * @param string|null $nodeType the block's NODE_TYPE (from the resolved description or the raw catalog array)
	 */
	public function build(string $blockType, ?string $nodeType): ?ComplexBlockDetail
	{
		if ($nodeType !== ActivityNodeType::COMPLEX->value)
		{
			return null;
		}

		$complexActivityService = BizprocContainer::instance()->getComplexActivityService();
		$searcher = BizprocContainer::instance()->getActivitySearcherService();

		$complexActivityCode = mb_strtolower($blockType);

		$actionDictionary = $complexActivityService
			->getActivityDescriptionByCode($complexActivityCode)
			?->getComplexActivitySettings()
			?->actionDictionary
		;

		$fixedDocumentType = $complexActivityService->getFixedDocumentTypeForNodeAction($blockType);

		$nodeActions = [];
		foreach ($complexActivityService->getCorrespondingNodeActionActivityByName($complexActivityCode) as $nodeActivity)
		{
			/** @var ActivityDescription $nodeActivity */
			$normalizedCode = $searcher->normalizeActivityCode((string)$nodeActivity->getClass());
			$nodeAction = $actionDictionary?->get($normalizedCode);
			$handlesDocument = (bool)($nodeActivity->getNodeActionSettings()['HANDLES_DOCUMENT'] ?? false);

			$nodeActions[] = new ComplexNodeAction(
				activityCode: $nodeAction?->activityCode ?? $normalizedCode,
				title: $nodeActivity->getName(),
				handlesDocument: $handlesDocument,
				sort: $nodeAction?->sort ?? ($nodeActivity->getSort() ?? 0),
				presetId: $nodeAction?->presetId,
				settingsSchema: $this->buildSettingsSchema($normalizedCode, $fixedDocumentType),
				documentSchema: $this->buildDocumentSchema($handlesDocument, $fixedDocumentType),
			);
		}

		return new ComplexBlockDetail(
			nodeActions: $nodeActions,
			fixedDocumentType: $fixedDocumentType,
			filterSupported: $this->isFilterSupported($fixedDocumentType),
		);
	}

	/**
	 * Machine-readable settings schema of a sub-action (DTO-04), built by the SAME domain service that
	 * describes ordinary nodes ({@see \Bitrix\Bizproc\Service\AiDescription::getActivityDescription}) -
	 * never a parallel AI description of the sub-action. The document type is the complex node's fixed
	 * document (e.g. `['crm', 'CCrmDocumentDeal', 'DEAL']`).
	 *
	 * Failure isolation: a missing fixed document or a non-successful Result (an unresolvable/broken
	 * sub-action) yields an empty schema so a single sub-action never breaks the whole ComplexBlockDetail.
	 * An empty schema is also the valid value for an HTML-only sub-action.
	 *
	 * @return list<array> {@see \Bitrix\Bizproc\Internal\Entity\Activity\Setting::toArray()} entries
	 */
	private function buildSettingsSchema(string $activityCode, ?array $fixedDocumentType): array
	{
		if ($fixedDocumentType === null)
		{
			return [];
		}

		$description = \CBPRuntime::getRuntime()
			->getAiDescriptionService()
			->getActivityDescription($activityCode, $fixedDocumentType)
		;

		if (!$description instanceof ActivityAiDescriptionResult)
		{
			return [];
		}

		return $description->settings->toArray();
	}

	/**
	 * Machine-readable contract of the sub-action's `document` construction field - the bizproc expression
	 * `{=<sourceBlockId>:<propertyId>}` the manual editor stores for a document-handling sub-action. Only the
	 * FORMAT is described: the concrete value set is a function of the graph topology and thus uncomputable in
	 * the catalog, so the agent assembles the value from the ancestor block's DOCUMENT return property
	 * (`returnProperties`, P11). The `documentType` mirrors the complex node's fixed document (e.g.
	 * `['crm', 'CCrmDocumentDeal', 'DEAL']`); the source block must match by module ([0]).
	 *
	 * Symmetric to {@see buildSettingsSchema}: a sub-action that does not handle the document, or a complex node
	 * without a fixed document, carries no document contract (`null`) - the key is not emitted, which is not a
	 * regression.
	 *
	 * @return array{
	 *     required: bool,
	 *     type: string,
	 *     format: string,
	 *     valueSource: string,
	 *     documentType: array,
	 * }|null
	 */
	private function buildDocumentSchema(bool $handlesDocument, ?array $fixedDocumentType): ?array
	{
		if (!$handlesDocument || $fixedDocumentType === null)
		{
			return null;
		}

		return [
			'required' => true, // == handlesDocument
			'type' => 'document',
			'format' => 'bizprocExpression', // a string like {=<sourceBlockId>:<propertyId>}
			'valueSource' => 'ancestorReturnProperty', // DOCUMENT output of an ancestor block (from returnProperties, P11)
			'documentType' => $fixedDocumentType, // [module, class, type]; source block matches by module [0]
		];
	}

	/**
	 * Identical to {@see \Bitrix\BizprocDesigner\Infrastructure\Controller\Activity\Complex::loadSettingsAction()}:
	 * the node filter is available only when the feature is enabled AND the fixed-document module has a
	 * registered filter-result resolver. An empty/missing fixed document yields `false`.
	 */
	private function isFilterSupported(?array $fixedDocumentType): bool
	{
		return Feature::instance()->isNodeFilterAvailable()
			&& BizprocContainer::instance()
				->getFilterResultPropertyResolverRegistry()
				->supportsModule((string)($fixedDocumentType[0] ?? ''))
		;
	}
}
