<?php

use Bitrix\Main\Localization\Loc;
use Bitrix\Main\ModuleManager;

Loc::loadMessages(__FILE__);

if (class_exists('Superset'))
{
	return;
}

class Superset extends \CModule
{
	public $MODULE_ID = 'superset';
	public $MODULE_VERSION;
	public $MODULE_VERSION_DATE;
	public $MODULE_NAME;
	public $MODULE_DESCRIPTION;
	public $MODULE_GROUP_RIGHTS = 'N';

	public function __construct()
	{
		$arModuleVersion = [];

		include __DIR__ . '/version.php';

		if (
			is_array($arModuleVersion)
			&& array_key_exists('VERSION', $arModuleVersion)
			&& array_key_exists('VERSION_DATE', $arModuleVersion)
		)
		{
			$this->MODULE_VERSION = $arModuleVersion['VERSION'];
			$this->MODULE_VERSION_DATE = $arModuleVersion['VERSION_DATE'];
		}

		$this->MODULE_NAME = Loc::getMessage('SUPERSET_INSTALL_NAME');
		$this->MODULE_DESCRIPTION = Loc::getMessage('SUPERSET_INSTALL_DESCRIPTION');
	}

	public function doInstall()
	{
		global $APPLICATION;

		if ($this->installDB())
		{
			$this->installFiles();
		}

		$APPLICATION->IncludeAdminFile(
			Loc::getMessage('SUPERSET_INSTALL_NAME'),
			$_SERVER['DOCUMENT_ROOT'] . '/bitrix/modules/' . $this->MODULE_ID . '/install/step1.php'
		);
	}

	public function doUninstall()
	{
		global $APPLICATION;

		$step = (int)($_REQUEST['step'] ?? 1);

		// Asked on every step and not only before the confirmation: the step of the deletion itself is an address of
		// its own, so a check that lived on the confirmation alone was a form that could be walked around.
		$refusals = $this->getUninstallRefusals();
		if (!empty($refusals))
		{
			$APPLICATION->throwException(implode('<br>', $refusals));
			$APPLICATION->includeAdminFile(
				Loc::getMessage('SUPERSET_INSTALL_NAME'),
				$_SERVER['DOCUMENT_ROOT'] . '/bitrix/modules/' . $this->MODULE_ID . '/install/unstep1.php'
			);

			return false;
		}

		if ($step < 2)
		{
			$APPLICATION->includeAdminFile(
				Loc::getMessage('SUPERSET_INSTALL_NAME'),
				$_SERVER['DOCUMENT_ROOT'] . '/bitrix/modules/' . $this->MODULE_ID . '/install/unstep1.php'
			);
		}
		elseif ($step === 2)
		{
			$this->uninstallDB([
				'save_tables' => $_REQUEST['save_tables'] ?? '',
			]);
			$this->uninstallFiles();

			$APPLICATION->includeAdminFile(
				Loc::getMessage('SUPERSET_INSTALL_NAME'),
				$_SERVER['DOCUMENT_ROOT'] . '/bitrix/modules/' . $this->MODULE_ID . '/install/unstep2.php'
			);
		}

		return true;
	}

	/**
	 * Reasons the module must not be deleted. The local mode of the BI builder keeps its report data and the
	 * registration of its server here: deleting the module would leave the portal in a mode it can no longer serve.
	 *
	 * The class of the other module is asked for carefully: an old `biconnector` has neither the class nor the
	 * method, and an uninstall must not fall on that.
	 */
	private function getUninstallRefusals(): array
	{
		$refusals = [];

		if (ModuleManager::isModuleInstalled('supersetproxy'))
		{
			$refusals[] = Loc::getMessage('SUPERSET_INSTALL_ERROR_SUPERSETPROXY');
		}

		if (
			\Bitrix\Main\Loader::includeModule('biconnector')
			&& class_exists(\Bitrix\BIConnector\Superset\Selfhost\SupersetHostMode::class)
			&& method_exists(\Bitrix\BIConnector\Superset\Selfhost\SupersetHostMode::class, 'isSelfHosted')
			&& \Bitrix\BIConnector\Superset\Selfhost\SupersetHostMode::isSelfHosted()
		)
		{
			$refusals[] = Loc::getMessage('SUPERSET_INSTALL_ERROR_SELFHOST_MODE');
		}

		return $refusals;
	}

	public function installFiles()
	{
		return true;
	}

	public function uninstallFiles()
	{
		return true;
	}

	public function installDB()
	{
		global $APPLICATION;

		if (!$this->isRequiredLibrariesAvailable())
		{
			$APPLICATION->ThrowException(Loc::getMessage('SUPERSET_INSTALL_ERROR_MAIN_UPDATE_REQUIRED'));

			return false;
		}

		$migrationResult = $this->installMigrations();
		if (!$migrationResult->isSuccess())
		{
			$APPLICATION->ThrowException(implode('<br>', $migrationResult->getErrorMessages()));

			return false;
		}

		ModuleManager::registerModule($this->MODULE_ID);

		return true;
	}

	private function isRequiredLibrariesAvailable(): bool
	{
		return class_exists('Symfony\\Component\\Yaml\\Yaml');
	}

	public function uninstallDB($arParams = [])
	{
		global $APPLICATION;

		$dropTables = !array_key_exists('save_tables', $arParams) || $arParams['save_tables'] !== 'Y';

		$migrationResult = $this->uninstallMigrations($dropTables);
		if (!$migrationResult->isSuccess())
		{
			$APPLICATION->ThrowException(implode('<br>', $migrationResult->getErrorMessages()));

			return false;
		}

		ModuleManager::unregisterModule($this->MODULE_ID);

		return true;
	}
}
