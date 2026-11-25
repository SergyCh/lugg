<?php

if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

use Bitrix\Bizproc\Activity\ActivityDescription;
use Bitrix\Bizproc\Activity\Dto\Complex\AvailableBlock;
use Bitrix\Bizproc\Activity\Dto\Complex\BlockAvailability;
use Bitrix\Bizproc\Activity\Dto\Complex\NodeAction;
use Bitrix\Bizproc\Activity\Dto\Complex\NodeActionDictionary;
use Bitrix\Bizproc\Activity\Dto\Complex\Settings;
use Bitrix\Bizproc\Activity\Enum\ActionGroup;
use Bitrix\Bizproc\Activity\Enum\ActivityColorIndex;
use Bitrix\Bizproc\Activity\Enum\ActivityGroup;
use Bitrix\Bizproc\Activity\Enum\ActivityNodeType;
use Bitrix\Bizproc\Activity\Enum\ActivityType;
use Bitrix\Bizproc\Activity\Enum\NodeBlockType;
use Bitrix\Main\Localization\Loc;
use Bitrix\Ui\Public\Enum\IconSet\Outline;

$type = [];
if (defined('Bitrix\Bizproc\Dev\ENV'))
{
	$type[] = ActivityType::NODE->value;
}

$arActivityDescription = (new ActivityDescription(
	name: Loc::getMessage('BIZPROC_UNIFIED_NODE_NAME') ?? '',
	description: Loc::getMessage('BIZPROC_UNIFIED_NODE_DESCRIPTION') ?? '',
	type: $type,
))
	->setClass('UnifiedNode')
	->setNodeType(ActivityNodeType::COMPLEX->value)
	->setGroups([
		'dev',
	])
	->setColorIndex(ActivityColorIndex::ORANGE->value)
	->setIcon(Outline::NOTIFICATION->name)
	->setComplexActivitySettings(
		new Settings(
			actionDictionary: new NodeActionDictionary(
				new NodeAction(
					activityCode: 'imnotifyactivity',
					sort: 100,
					group: ActionGroup::SEND,
				),
				new NodeAction(
					activityCode: 'mailactivity',
					sort: 200,
					group: ActionGroup::SEND,
				),
			),
			availableBlocks: BlockAvailability::fromMap([
				NodeBlockType::BASE_SETTINGS->value => new AvailableBlock(available: true),
				NodeBlockType::CONDITION->value => new AvailableBlock(available: true),
				NodeBlockType::ACTION->value => new AvailableBlock(available: true),
				NodeBlockType::OUTPUT->value => new AvailableBlock(available: true),
				NodeBlockType::STORAGES->value => new AvailableBlock(available: true),
				// Filter is offered because the node publishes FilterReturnPropertiesMap
				// (setAdditionalResult below), so its selection result reaches downstream blocks.
				NodeBlockType::FILTER->value => new AvailableBlock(available: true),
				NodeBlockType::GROUP->value => new AvailableBlock(available: true),
				NodeBlockType::RELATIONS->value => new AvailableBlock(available: false),
			]),
			useGlobalActionCatalog: true,
		),
	)
	->setPresets([
		[
			'ID' => 'notification',
			'NAME' => Loc::getMessage('BIZPROC_UNIFIED_NODE_PRESET_NOTIFICATION_NAME') ?? '',
			'DESCRIPTION' => Loc::getMessage('BIZPROC_UNIFIED_NODE_PRESET_NOTIFICATION_DESCRIPTION') ?? '',
			'NODE_ICON' => Outline::NOTIFICATION->name,
			'GROUPS' => [
				ActivityGroup::INTERNAL_COMMUNICATION->value,
			],
			'PROPERTIES' => [
				'BaseSettingsAction' => 'IMNotifyActivity',
			],
		],
	])
	// Filter results (`<filterId>` / `<filterId>_all`) are written into Properties by the designer, so the
	// node's return properties are only complete once the engine expands them from FilterReturnPropertiesMap:
	// TemplateToNodes recomputes ReturnProperties on every template load and would otherwise drop them.
	->setAdditionalResult(['FilterReturnPropertiesMap'])
	->toArray()
;
