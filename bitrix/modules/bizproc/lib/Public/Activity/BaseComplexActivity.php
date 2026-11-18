<?php

declare(strict_types=1);

namespace Bitrix\Bizproc\Public\Activity;

use Bitrix\Bizproc\FieldType;
use Bitrix\Bizproc\Internal\Entity\Workflow\ExecutionPayload;
use Bitrix\Bizproc\Public\Activity\Interface\FilterResultPropertyResolver;
use Bitrix\Bizproc\Public\Activity\Structure\FlowDirectedActivity;
use Bitrix\Bizproc\Internal\Entity\Activity\Interface\FlowCompositeActivity;
use Bitrix\Bizproc\Internal\Service\Container;
use Bitrix\Main\Localization\Loc;
use CBPActivity;
use CBPWorkflowTemplateUser;
use IBPConfigurableActivity;

/**
 * @property-read $Rules
 * @property-read $InputNames
 * @property-read $OutputNames
 */
abstract class BaseComplexActivity extends FlowDirectedActivity implements
	IBPConfigurableActivity,
	FlowCompositeActivity
{
	protected const RULES_PARAM = 'Rules';
	protected const RELATIONS_PARAM = 'Relations';
	protected const INPUT_ACTIVITY_NAMES = 'InputNames';
	protected const OUTPUT_ACTIVITY_NAMES = 'OutputNames';
	protected const FILTER_SETTINGS = 'FilterSettings';
	protected const FILTER_RETURN_PROPERTIES_MAP = 'FilterReturnPropertiesMap';
	protected const FILTER_RESULT_ALL_SUFFIX = '_all';
	protected const NOT_FILLED_MARK = 'NotFilled';

	protected array $queuePortIds = [];

	protected function __construct($name)
	{
		parent::__construct($name);

		$this->arProperties = array_merge(
			$this->arProperties,
			[
				static::RULES_PARAM => [],
				static::RELATIONS_PARAM => [],
				static::INPUT_ACTIVITY_NAMES => [],
				static::OUTPUT_ACTIVITY_NAMES => [],
				static::FILTER_SETTINGS => [],
				static::FILTER_RETURN_PROPERTIES_MAP => [],
			],
		);

		$this->setPropertiesTypes([
			static::RULES_PARAM => [
				'Type' => FieldType::RULES,
			],
			static::FILTER_SETTINGS => [
				'Type' => FieldType::RULES,
			],
			static::FILTER_RETURN_PROPERTIES_MAP => [
				'Type' => FieldType::JSON,
			],
		]);
	}

	public function executeWithPayload(ExecutionPayload $payload): int
	{
		$this->queuePortIds[] = $payload->getInputPort();

		return $this->execute();
	}

	public function execute(): int
	{
		$this->initializeFilterResultProperties();

		return parent::execute();
	}

	public static function validateChild($childActivity, $bFirstChild = false)
	{
		$errors = [];

		$whiteList = [
			'IfElseActivity',
			'EmptyBlockActivity',
		];

		$complexActivityService = Container::instance()
			->getComplexActivityService()
		;

		$activityName = static::getActivityName();

		$nodeActionCollection = $complexActivityService
			->getCorrespondingNodeActionActivityByName($activityName)
		;
		foreach ($nodeActionCollection as $nodeAction)
		{
			$whiteList[] = $nodeAction->getClass();
		}

		$relationActionActivity = $complexActivityService
			->getRelationActionActivity($activityName)
		;

		if ($relationActionActivity !== null)
		{
			$whiteList[] = $relationActionActivity->getClass();
		}

		// Compare by normalized activity codes (case, CBP prefix) like the rest of bizproc:
		// a child node-action type comes from the preset in lower case (BaseSettingsAction),
		// while getClass() returns PascalCase — strict class-name comparison would falsely
		// reject a valid child.
		$searcher = Container::instance()->getActivitySearcherService();
		$normalizedWhiteList = array_map(
			static fn(string $class): string => $searcher->normalizeActivityCode($class),
			$whiteList,
		);

		if (!in_array($searcher->normalizeActivityCode((string)$childActivity), $normalizedWhiteList, true))
		{
			$errors[] = [
				'code' => 'WrongChildType',
				'message' => Loc::getMessage('BIZPROC_PUBLIC_ACTIVITY_BCA_INVALID_CHILD'),
			];
		}

		return [...$errors, ...parent::validateChild($childActivity, $bFirstChild)];
	}

	protected static function getActivityName(): string
	{
		$class = static::class;

		return mb_strtolower(str_starts_with($class, 'CBP') ? mb_substr($class, 3) : $class);
	}

	/**
	 * @return list<string>
	 */
	protected function getStartActivityNames(): array
	{
		$matchedInputNames = array_intersect_key(
			$this->getRawProperty(static::INPUT_ACTIVITY_NAMES),
			array_flip($this->queuePortIds)
		);

		// A single input port may carry several rules: its InputNames entry is then a list of input
		// activity names (all rules start when the port fires). A single-rule port keeps a scalar entry,
		// so (array) normalises both shapes without changing single-rule behaviour.
		$startNames = [];
		foreach ($matchedInputNames as $entry)
		{
			foreach ((array)$entry as $name)
			{
				$startNames[] = $name;
			}
		}

		return $startNames;
	}

	protected function onDeadEndReached(CBPActivity $lastActivity): array
	{
		$outputNames = $this->getRawProperty(static::OUTPUT_ACTIVITY_NAMES);

		$portId = 0;
		$nameWithPort = static::createOutputName($lastActivity->getName(), $lastActivity->getOutputPortId());
		if (isset($outputNames[$nameWithPort]))
		{
			$portId = (int)$outputNames[$nameWithPort];
		}

		$this->outputPortId = $portId;

		return [];
	}

	protected function close(): void
	{
		$this->queuePortIds = [];

		parent::close();
	}

	public static function validateProperties($arTestProperties = [], ?CBPWorkflowTemplateUser $user = null): array
	{
		$arErrors = [];
		if (empty($arTestProperties[self::RULES_PARAM]))
		{
			$arErrors[] = [
				'code' => 'NotExist',
				'parameter' => self::RULES_PARAM,
				'message' => Loc::getMessage('BIZPROC_PUBLIC_ACTIVITY_BCA_EMPTY_RULES'),
			];
		}

		if (($arTestProperties[static::NOT_FILLED_MARK] ?? 'N') === 'Y')
		{
			$arErrors[] = [
				'code' => 'NotExist',
				'message' => Loc::getMessage('BIZPROC_PUBLIC_ACTIVITY_BCA_NOT_FILLED'),
			];
		}

		return array_merge($arErrors, parent::validateProperties($arTestProperties, $user));
	}

	protected static function getPropertiesMap(array $documentType, array $context = []): array
	{
		$complexActivityService = Container::instance()->getComplexActivityService();

		return [
			...$complexActivityService->configureRuleProperty(),
		];
	}

	protected function initializeFilterResultProperties(): void
	{
		$returnPropertiesMap = $this->getRawProperty(static::FILTER_RETURN_PROPERTIES_MAP);
		if (!is_array($returnPropertiesMap))
		{
			return;
		}

		foreach (array_keys($returnPropertiesMap) as $propertyId)
		{
			$this->arProperties[$propertyId] = null;
		}

		if (empty($returnPropertiesMap))
		{
			return;
		}

		$propertyTypes = [];
		foreach ($returnPropertiesMap as $propertyId => $property)
		{
			if (is_array($property))
			{
				$propertyTypes[$propertyId] = $property;
			}
		}

		if (!empty($propertyTypes))
		{
			$this->setPropertiesTypes($propertyTypes);
		}

		$resolver = $this->getFilterResultPropertyResolver();
		if ($resolver === null)
		{
			return;
		}

		foreach ($resolver->resolveProperties($this) as $filterId => $result)
		{
			if (array_key_exists($filterId, $returnPropertiesMap))
			{
				$this->arProperties[$filterId] = $result['documentId'] ?? null;
			}

			$allPropertyId = $filterId . static::FILTER_RESULT_ALL_SUFFIX;
			if (array_key_exists($allPropertyId, $returnPropertiesMap))
			{
				$this->arProperties[$allPropertyId] = $result['documentIds'] ?? [];
			}
		}
	}

	private function getFilterResultPropertyResolver(): ?FilterResultPropertyResolver
	{
		return Container::instance()->getFilterResultPropertyResolverRegistry()->resolve($this);
	}

	public static function getPropertiesDialogValues(
		$documentType,
		$activityName,
		&$workflowTemplate,
		&$workflowParameters,
		&$workflowVariables,
		$currentValues,
		&$errors,
	): bool
	{
		// todo: realize base logic
		$errors = [];
		$properties = [];

		$documentService = \CBPRuntime::getRuntime()->getDocumentService();
		$map = static::getPropertiesMap($documentType, is_array($currentValues) ? $currentValues : []);

		foreach ($map as $id => $property)
		{
			$value = $documentService->getFieldInputValue(
				$documentType,
				$property,
				$property['FieldName'],
				$currentValues,
				$errors,
			);

			if (!empty($errors))
			{
				return false;
			}

			$properties[$id] = $value;
		}

		$currentActivity = &\CBPWorkflowTemplateLoader::findActivityByName($workflowTemplate, $activityName);
		$currentActivity['Properties'] = $properties;

		return true;
	}
}
