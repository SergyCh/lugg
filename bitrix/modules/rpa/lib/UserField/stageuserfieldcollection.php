<?php

namespace Bitrix\Rpa\UserField;

use Bitrix\Rpa\Model\FieldTable;
use Bitrix\Rpa\Model\Stage;

class StageUserFieldCollection extends UserFieldCollection
{
	protected $stage;

	public function __construct(array $fields, Stage $stage)
	{
		parent::__construct($fields);
		$this->stage = $stage;
	}

	public function getFieldsByVisibility(string $visibility): array
	{
		if(!\Bitrix\Rpa\UserPermissions::isStageFieldSettingsAvailable($visibility))
		{
			return parent::getFieldsByVisibility($visibility);
		}
		$settings = $this->stage->getFieldSettings();
		$result = [];

		foreach($this->fields as $id => $field)
		{
			if(
//				(
//					$this->stage->isFirst() &&
//					(
//						$visibility === FieldTable::VISIBILITY_VISIBLE ||
//						$visibility === FieldTable::VISIBILITY_EDITABLE
//					)
//					&&
//					(!isset($settings[$visibility]) && !isset($settings[$visibility][$id]))
					//|| $settings[$visibility][$userField['ID']]['VISIBILITY'] === FieldTable::VISIBILITY_MANDATORY
//				) ||
				(
					isset($settings[$visibility]) &&
					isset($settings[$visibility][$id]) &&
					$settings[$visibility][$id]['VISIBILITY'] === $visibility
				)
			)
			{
				$result[$field->getName()] = $field->getName();
			}
		}

		return $result;
	}
}