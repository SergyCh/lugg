<?php
namespace Luggar\DocGen\Storage;

use Bitrix\Main\Loader;
use Luggar\DocGen\Settings\Settings;
use Luggar\DocGen\Support\Logger;

/**
 * Сохранение файла в папку Диска от имени служебного пользователя.
 */
class DiskSaver
{
    /**
     * Загружает файл (xlsx, docx и т.д.) в папку Диска.
     *
     * @param int $folderId ID папки; 0 = взять из настроек модуля (DISK_FOLDER_ID)
     * @return int ID файла на Диске
     */
    public function saveFile(string $tmpPath, string $fileName, int $folderId = 0): int
    {
        $source = 'активити';
        if ($folderId <= 0) {
            $folderId = Settings::getRequiredInt('DISK_FOLDER_ID');
            $source = 'настройки модуля';
        }
        $userId = Settings::getRequiredInt('SERVICE_USER_ID');

        Logger::info([
            'file' => $fileName,
            'tmp_exists' => is_file($tmpPath),
            'tmp_size' => is_file($tmpPath) ? filesize($tmpPath) : null,
            'folder_id' => $folderId,
            'folder_source' => $source,
            'created_by' => $userId,
        ], 'disk: upload start');

        if (!Loader::includeModule('disk')) {
            throw new \RuntimeException('Не подключен модуль disk');
        }

        $folder = \Bitrix\Disk\Folder::loadById($folderId);
        if (!$folder) {
            throw new \RuntimeException('Папка Диска не найдена: ' . $folderId . ' (источник: ' . $source . ')');
        }
        Logger::info(['id' => $folderId, 'name' => method_exists($folder, 'getName') ? $folder->getName() : null], 'disk: folder found');

        $fileArray = \CFile::MakeFileArray($tmpPath);
        if (!is_array($fileArray)) {
            throw new \RuntimeException('Не удалось подготовить файл для загрузки на Диск (CFile::MakeFileArray вернул не массив)');
        }
        $fileArray['name'] = $fileName;
        Logger::info(array_intersect_key($fileArray, array_flip(['name', 'size', 'type', 'tmp_name'])), 'disk: file array');

        // Для Диска обязательны NAME и CREATED_BY. Четвёртый параметр: при совпадении имён подобрать уникальное.
        // ПРОВЕРИТЬ: сигнатуру uploadFile на вашей версии модуля disk
        $file = $folder->uploadFile($fileArray, ['NAME' => $fileName, 'CREATED_BY' => $userId], [], true);
        if (!$file) {
            $errors = [];
            foreach ($folder->getErrors() as $error) {
                $errors[] = $error->getMessage() . ($error->getCode() ? ' (' . $error->getCode() . ')' : '');
            }
            Logger::error($errors, 'disk: upload failed');
            throw new \RuntimeException('Не удалось загрузить файл на Диск: ' . implode('; ', $errors));
        }

        $fileId = (int)$file->getId();
        Logger::info(['file_id' => $fileId, 'name' => $file->getName()], 'disk: uploaded');

        return $fileId;
    }
}
