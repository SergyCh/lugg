<?php

namespace Bitrix\Bizproc\Integration\UI\EntitySelector;

use Bitrix\Bizproc\Api\Enum\Template\WorkflowTemplateType;
use Bitrix\Main\ORM\Query\Filter\ConditionTree;
use Bitrix\Main\ORM\Query\Query;

class StartWorkflowTemplateProvider extends TemplateProvider
{
	protected const ENTITY_ID = 'bizproc-start-workflow-template';

	protected function getDefaultTemplateFilter(): ConditionTree
	{
		$filter = parent::getDefaultTemplateFilter();

		return $filter->where(
			Query::filter()
				->logic(ConditionTree::LOGIC_OR)
				->whereNot('TYPE', WorkflowTemplateType::Nodes->value)
				->whereNull('TYPE')
		);
	}
}
