<?php
namespace Luggar\DocGen\Storage;

use Bitrix\Main\Loader;
use Luggar\DocGen\Settings\Settings;

/**
 * Сохранение файла в папку Диска от имени служебного пользователя.
 */
class DiskSaver
{
    /**
     * Загружает файл (xlsx, docx и т.д.) в папку Диска из настроек.
     *
     * @return int ID файла на Диске
     */
    public function saveFile(string $tmpPath, string $fileName): int
    {
        if (!Loader::includeModule('disk')) {
            throw new \RuntimeException('Не подключен модуль disk');
        }

        $folderId = Settings::getRequiredInt('DISK_FOLDER_ID');
        $userId = Settings::getRequiredInt('SERVICE_USER_ID');

        $folder = \Bitrix\Disk\Folder::loadById($folderId);
        if (!$folder) {
            throw new \RuntimeException('Папка Диска не найдена: ' . $folderId);
        }

        $fileArray = \CFile::MakeFileArray($tmpPath);
        if (!is_array($fileArray)) {
            throw new \RuntimeException('Не удалось подготовить файл для загрузки на Диск');
        }
        $fileArray['name'] = $fileName;

        // ПРОВЕРИТЬ: сигнатуру uploadFile на вашей версии модуля disk
        $file = $folder->uploadFile($fileArray, ['CREATED_BY' => $userId]);
        if (!$file) {
            $messages = [];
            foreach ($folder->getErrors() as $error) {
                $messages[] = $error->getMessage();
            }
            throw new \RuntimeException('Не удалось загрузить файл на Диск: ' . implode('; ', $messages));
        }

        return (int)$file->getId();
    }
}
