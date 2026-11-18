<?php

namespace Bitrix\Bizproc\Internal\Service\Activity;

use Bitrix\Bizproc\Activity\ActivityDescription;
use Bitrix\Bizproc\Activity\Dto\Complex\NodeAction;
use Bitrix\Bizproc\Activity\Dto\Complex\Settings;
use Bitrix\Bizproc\Activity\Enum\ActivityNodeType;
use Bitrix\Bizproc\Activity\Enum\ActivityType;
use Bitrix\Bizproc\FieldType;
use Bitrix\Bizproc\Public\Activity\Interface\FixedDocumentComplexActivity;
use Bitrix\Bizproc\Runtime\ActivitySearcher\Activities;
use Bitrix\Bizproc\Runtime\ActivitySearcher\Searcher;
use CBPRuntime;

use Bitrix\Main\Localization\Loc;

class ComplexActivityService
{
	/**
	 * Request-local memo for getRelationActionActivity(), negative results included: the relation
	 * action and its description are the same for every caller within one request (validateChild()
	 * alone resolves it once per child activity).
	 *
	 * @var array<string, ActivityDescription|null>
	 */
	private array $relationActionActivityCache = [];

	public function __construct(
		private readonly Searcher $searcher,
		private readonly ActionCatalogMap $actionCatalogMap,
	)
	{
	}

	private const RULES_PARAM = 'Rules';

	public function getActivityDescriptionByCode(string $complexActivityCode): ?ActivityDescription
	{
		$description = $this->searcher->searchByCode($complexActivityCode);
		if (!$description)
		{
			return null;
		}

		if (!$description->getComplexActivitySettings())
		{
			return null;
		}

		if (!in_array(ActivityType::NODE->value, $description->getType(), true))
		{
			return null;
		}

		if ($description->getNodeType() !== ActivityNodeType::COMPLEX->value)
		{
			return null;
		}

		return $description;
	}

	public function getFixedDocumentTypeForNodeAction(string $activityType): ?array
	{
		CBPRuntime::getRuntime()->includeActivityFile($activityType);

		$className = 'CBP' . $activityType;
		if (
			!class_exists($className)
			|| !isset(class_implements($className, false)[FixedDocumentComplexActivity::class])
		)
		{
			return null;
		}

		/* @var FixedDocumentComplexActivity $className */
		return $className::getDocumentTypeForNodeAction();
	}

	/**
	 * @param string $complexActivityCode
	 * @param array|null $documentType Document context of the edited template. Descriptions receive
	 *     it while being included, so context-dependent restrictions (LOCKED) apply: a locked
	 *     action is excluded from the node catalog and thereby from server-side validation.
	 */
	public function getCorrespondingNodeActionActivityByName(
		string $complexActivityCode,
		?array $documentType = null,
	): Activities
	{
		$complexActivityDescription = $this->getActivityDescriptionByCode($complexActivityCode);
		if (!$complexActivityDescription)
		{
			return new Activities();
		}

		$settings = $complexActivityDescription->getComplexActivitySettings();
		if (!$settings)
		{
			return new Activities();
		}

		if (!$settings->useGlobalActionCatalog && $settings->actionDictionary->isEmpty())
		{
			return new Activities();
		}

		$nodeActionDescriptionCollection = $this->searcher->searchByType(
			ActivityType::NODE_ACTION->value,
			$documentType,
		);

		// Classification is context-free — reuse the collection in hand so the catalog map
		// does not repeat the expensive folder traversal within the same request.
		$this->actionCatalogMap->warmUp($nodeActionDescriptionCollection);

		$nodeActionDescriptionCollection = $nodeActionDescriptionCollection->filter(
			static fn(ActivityDescription $description) => $description->getLocked() === [],
		);

		$declaredActivities = (new Activities(
			$nodeActionDescriptionCollection
				->filter(fn(ActivityDescription $description) => $this->getDictionaryAction($settings, $description) !== null)
				->map(
					function (ActivityDescription $description) use ($settings): ActivityDescription
					{
						$action = $this->getDictionaryAction($settings, $description);
						if ($action === null)
						{
							return $description;
						}

						$descriptionWithPreset = $action->presetId
							? $description->applyPresetById($action->presetId)
							: $description
						;

						$nodeActionPreset = $action->toPreset();
						if (empty($nodeActionPreset))
						{
							return $descriptionWithPreset;
						}

						return $descriptionWithPreset->applyPreset($nodeActionPreset);
					},
				),
		))->sort();

		if (!$settings->useGlobalActionCatalog)
		{
			return $declaredActivities;
		}

		// Explicit dictionary entries keep their presets and precedence; the rest of the
		// classified catalog follows them, so widening the node never reorders declared actions.
		$classifiedCodes = $this->actionCatalogMap->getAvailable();
		$catalogActivities = $nodeActionDescriptionCollection
			->filter(
				fn(ActivityDescription $description) => $this->getDictionaryAction($settings, $description) === null
					&& isset($classifiedCodes[$this->searcher->normalizeActivityCode($description->getClass())])
			)
			->sort()
		;

		return $declaredActivities->addCollection($catalogActivities);
	}

	private function getDictionaryAction(Settings $settings, ActivityDescription $description): ?NodeAction
	{
		return $settings->actionDictionary->get($this->searcher->normalizeActivityCode($description->getClass()));
	}


	public function getRelationActionActivity(string $complexActivityCode): ?ActivityDescription
	{
		$cacheKey = $this->searcher->normalizeActivityCode($complexActivityCode);
		if (array_key_exists($cacheKey, $this->relationActionActivityCache))
		{
			return $this->relationActionActivityCache[$cacheKey];
		}

		return $this->relationActionActivityCache[$cacheKey] = $this->resolveRelationActionActivity($complexActivityCode);
	}

	private function resolveRelationActionActivity(string $complexActivityCode): ?ActivityDescription
	{
		$complexActivityDescription = $this->getActivityDescriptionByCode($complexActivityCode);
		if (!$complexActivityDescription)
		{
			return null;
		}

		$settings = $complexActivityDescription->getComplexActivitySettings();
		if (!$settings || $settings->relationAction === null)
		{
			return null;
		}

		$relationAction = $settings->relationAction;
		$description = $this->searcher->searchByCode($relationAction->activityCode);
		if (!$description)
		{
			return null;
		}

		// Same preset contract as the ordinary node-action path above: a named preset first,
		// then the dictionary-level overrides (applyPreset ignores empty values itself).
		if ($relationAction->presetId)
		{
			$description = $description->applyPresetById($relationAction->presetId);
		}

		return $description->applyPreset($relationAction->toPreset());
	}

	public function configureRuleProperty(): array
	{
		$defaultParamValue = [
			'i0' => [
				'portId' => 'i0',
				'ruleCards' => [],
			],
		];

		return [
			self::RULES_PARAM => [
				'Name' => Loc::getMessage('BIZPROC_BCA_RULES_PROPERTY_NAME'),
				'FieldName' => self::RULES_PARAM,
				'Type' => FieldType::RULES,
				'Required' => true,
				'Default' => $defaultParamValue,
			],
		];
	}
}
