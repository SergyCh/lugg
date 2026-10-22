<?php

namespace Bitrix\Rpa\UI;

use Bitrix\Main\Page\Asset;
use Bitrix\Main\Page\AssetLocation;
use Bitrix\Rpa\Driver;
use Bitrix\UI\Buttons;
use CUtil;

class TypeSelector
{
	protected $currentTypeId;
	protected $types;
	protected $button;

	public function __construct(int $currentTypeId = 0)
	{
		$this->currentTypeId = $currentTypeId;
	}

	public function getButton(): ?Buttons\Button
	{
		if($this->button === null)
		{
			$types = $this->getTypes();
			if(!isset($types[$this->currentTypeId]))
			{
				$this->currentTypeId = reset(array_keys($types));
			}

			if(!isset($types[$this->currentTypeId]))
			{
				return null;
			}

			$text = $types[$this->currentTypeId]['text'];

			$this->button = new Buttons\Button([
				'color' => Buttons\Color::LIGHT_BORDER,
				'className' => 'ui-btn ui-btn-themes ui-btn-light-border ui-btn-dropdown',
				'text' => $text,
			]);

			$this->addScript($this->button->getUniqId());
		}

		return $this->button;
	}

	protected function addScript(string $buttonUniqId)
	{
		\Bitrix\Main\UI\Extension::load(['ui.buttons', 'main.popup']);
		Asset::getInstance()->addString($this->getScript($buttonUniqId), true, AssetLocation::BODY_END);
	}

	protected function getTypes(): array
	{
		if($this->types === null)
		{
			$this->types = [];

			$types = \Bitrix\Rpa\Model\TypeTable::getList([
				'filter' => Driver::getInstance()->getUserPermissions()->getFilterForViewableTypes(),
			]);
			while($type = $types->fetchObject())
			{
				$this->types[$type->getId()] = [
					'text' => $type->getTitle(),
					'href' => Driver::getInstance()->getUrlManager()->getUserItemsUrl($type->getId()),
				];
			}
		}


		return $this->types;
	}

	protected function getScript(string $buttonUniqId): string
	{
		return '
<script>
	BX.ready(function()
	{
		var typesButton = BX.UI.ButtonManager.getByUniqid(\''.CUtil::JSEscape($buttonUniqId).'\');
		if(typesButton)
		{
			var types = '.CUtil::PhpToJSObject(array_values($this->getTypes())).';
			if(types)
			{
				typesButton.bindEvent(\'click\', function(button, event)
				{
					event.preventDefault();
					BX.PopupMenu.show(
						\'rpa-process-selector\',
						typesButton.getContainer(),
						types,
						{autoHide: true, closeByEsc: true }
					);
				});
			}
		}
	});
</script>
		';
	}
}