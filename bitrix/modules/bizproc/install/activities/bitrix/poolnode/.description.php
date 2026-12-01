<?php

declare(strict_types=1);

if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

use Bitrix\Bizproc\Activity\ActivityDescription;
use Bitrix\Bizproc\Activity\Dto\NodeSettings;
use Bitrix\Bizproc\Activity\Dto\NodeSettingsParam;
use Bitrix\Bizproc\Activity\Enum\ActivityColorIndex;
use Bitrix\Bizproc\Activity\Enum\ActivityGroup;
use Bitrix\Bizproc\Activity\Enum\ActivityNodeType;
use Bitrix\Bizproc\Activity\Enum\ActivityType;
use Bitrix\Bizproc\Public\Feature\Node\PoolNodeFlag;
use Bitrix\Main\Config\Feature;
use Bitrix\Main\Localization\Loc;
use Bitrix\Ui\Public\Enum\IconSet\Outline;

$arActivityDescription = (new ActivityDescription(
	name: Loc::getMessage('BPPOOL_DESCR_NAME') ?? '',
	description: Loc::getMessage('BPPOOL_DESCR_DESCR') ?? '',
	type: [ ActivityType::NODE->value ],
))
	->setClass('PoolNode')
	->setExcluded(!Feature::isEnabled(PoolNodeFlag::class))
	->setGroups([ ActivityGroup::WORKFLOW->value ])
	->setColorIndex(ActivityColorIndex::GREY->value)
	->setIcon(Outline::COLUMNS->name)
	->setNodeType(ActivityNodeType::POOL->value)
	->setNodeSettings(
		new NodeSettings(
			1008,
			288,
			null,
			new NodeSettingsParam('poolLanes', [['id' => 'lane0']]),
		),
	)
	->toArray()
;
