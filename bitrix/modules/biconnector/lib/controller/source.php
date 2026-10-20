<?php

namespace Bitrix\BIConnector\Controller;

use Bitrix\Crm\Tracking\Internals\SourceTable;
use Bitrix\Main\Engine\Controller;
use Bitrix\Main\Error;
use Bitrix\Main\Localization\Loc;

class Source extends Controller
{
	public function changeActivityAction(int $id): ?bool
	{
		if (!\Bitrix\Main\Loader::includeModule('biconnector') || !\Bitrix\Main\Loader::includeModule('crm'))
		{
			return null;
		}

		$source = SourceTable::getById($id)->fetchObject();
		if (!$source)
		{
			$this->addError(new Error(Loc::getMessage('BICONNECTOR_CONTROLLER_SOURCE_ERROR_NOT_FOUND')));

			return null;
		}

		if ($source->getActive())
		{
			$source->setActive(false);
		}
		else
		{
			$source->setActive(true);
		}

		if (!$source->save()->isSuccess())
		{
			$this->addError(new Error(Loc::getMessage('BICONNECTOR_CONTROLLER_SOURCE_ERROR_NOT_SAVED')));

			return null;
		}

		return true;
	}
}
