<?php
use Bitrix\Main\ModuleManager;

class luggar_docgen extends CModule
{
    public $MODULE_ID = 'luggar.docgen';
    public $MODULE_VERSION;
    public $MODULE_VERSION_DATE;
    public $MODULE_NAME;
    public $MODULE_DESCRIPTION;
    public $PARTNER_NAME = 'luggar';
    public $PARTNER_URI = '';

    public function __construct()
    {
        $arModuleVersion = [];
        include __DIR__ . '/version.php';
        $this->MODULE_VERSION = $arModuleVersion['VERSION'];
        $this->MODULE_VERSION_DATE = $arModuleVersion['VERSION_DATE'];
        $this->MODULE_NAME = 'Генерация документов (luggar.docgen)';
        $this->MODULE_DESCRIPTION = 'Реестр оплат: отбор счетов, документ Word через генератор документов, сохранение на Диск и привязка к счетам.';
    }

    public function DoInstall()
    {
        global $APPLICATION;

        $missing = [];
        foreach (['bizproc', 'documentgenerator', 'disk', 'iblock'] as $dependency) {
            if (!ModuleManager::isModuleInstalled($dependency)) {
                $missing[] = $dependency;
            }
        }

        if ($missing) {
            $APPLICATION->ThrowException('Не установлены модули: ' . implode(', ', $missing));
        } else {
            $this->InstallFiles();
            ModuleManager::registerModule($this->MODULE_ID);
        }

        $APPLICATION->IncludeAdminFile('Установка модуля ' . $this->MODULE_ID, __DIR__ . '/step.php');
    }

    public function DoUninstall()
    {
        global $APPLICATION;

        $this->UnInstallFiles();
        // Настройки модуля при удалении не стираем, чтобы переустановка их не теряла.
        ModuleManager::unRegisterModule($this->MODULE_ID);

        $APPLICATION->IncludeAdminFile('Удаление модуля ' . $this->MODULE_ID, __DIR__ . '/unstep.php');
    }

    public function InstallFiles()
    {
        // Активити копируется в /local/activities/custom/luggarregistry
        CopyDirFiles(__DIR__ . '/activities', $_SERVER['DOCUMENT_ROOT'] . '/local/activities/custom', true, true);
        return true;
    }

    public function UnInstallFiles()
    {
        DeleteDirFilesEx('/local/activities/custom/luggarregistry');
        return true;
    }
}
