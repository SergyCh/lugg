<?php
use Bitrix\Main\EventManager;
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
            $this->InstallEvents();
        }

        $APPLICATION->IncludeAdminFile('Установка модуля ' . $this->MODULE_ID, __DIR__ . '/step.php');
    }

    public function DoUninstall()
    {
        global $APPLICATION;

        $this->UnInstallEvents();
        $this->UnInstallFiles();
        // Настройки модуля при удалении не стираем, чтобы переустановка их не теряла.
        ModuleManager::unRegisterModule($this->MODULE_ID);
$em->unRegisterEventHandler('main', 'OnBeforeUserUpdate', 'luggar.docgen', $class, 'onBeforeUserUpdate');
 $em->unRegisterEventHandler('main', 'OnAfterUserUpdate',  'luggar.docgen', $class, 'onAfterUserUpdate');
        $APPLICATION->IncludeAdminFile('Удаление модуля ' . $this->MODULE_ID, __DIR__ . '/unstep.php');
    }

    public function InstallFiles()
    {
        // Активити копируются в /local/activities/custom/ (все каталоги из install/activities)
        CopyDirFiles(__DIR__ . '/activities', $_SERVER['DOCUMENT_ROOT'] . '/local/activities/custom', true, true);
        return true;
    }

    public function UnInstallFiles()
    {
        DeleteDirFilesEx('/local/activities/custom/luggarregistry');
        DeleteDirFilesEx('/local/activities/custom/dynamicapproveactivity');
        DeleteDirFilesEx('/local/activities/custom/luggarapprovalsheet');
        DeleteDirFilesEx('/local/activities/custom/luggargetelementsbydate');
        DeleteDirFilesEx('/local/activities/custom/luggartaskmanagerauditoractivity');
        DeleteDirFilesEx('/local/activities/custom/luggarpositionsxlsx');
        DeleteDirFilesEx('/local/activities/custom/luggarsznword');
        DeleteDirFilesEx('/local/activities/custom/luggarfindmanager');
        DeleteDirFilesEx('/local/activities/custom/luggarscansplit');
        DeleteDirFilesEx('/local/activities/custom/luggarscanwait');
        return true;
    }

    /** Обработчики событий для «Согласования (динамический состав)». */
    private function dynamicApproveEvents(): array
    {
        return [
            ['OnAfterIBlockElementUpdate', 'onUpdate'],
            ['OnAfterIBlockElementSetPropertyValuesEx', 'onSetProperties'],
        ];
    }

    public function InstallEvents()
    {
        $manager = EventManager::getInstance();
        foreach ($this->dynamicApproveEvents() as [$event, $method]) {
            $manager->registerEventHandler('iblock', $event, $this->MODULE_ID, '\\Luggar\\DocGen\\DynamicApprove\\RouteSync', $method);
        }
        return true;
    }

    public function UnInstallEvents()
    {
        $manager = EventManager::getInstance();
        foreach ($this->dynamicApproveEvents() as [$event, $method]) {
            $manager->unRegisterEventHandler('iblock', $event, $this->MODULE_ID, '\\Luggar\\DocGen\\DynamicApprove\\RouteSync', $method);
        }
        // Агент напоминаний создаётся самим модулем при первом напоминании
        CAgent::RemoveAgent('\\Luggar\\DocGen\\DynamicApprove\\Reminder::agent();', $this->MODULE_ID);
        return true;
    }
}
