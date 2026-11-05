<?php

namespace Luggar\DocGen\Positions;

/**
 * Локальный путь к файлу по значению поля БП: ID файла (b_file), ID объекта Диска («n123» или число) или готовый путь.
 */
final class FileResolver
{
	public static function path($value): string
	{
		if (is_array($value))
		{
			$value = reset($value);
		}
		$value = trim((string)$value);
		if ($value === '')
		{
			throw new \RuntimeException('Файл не указан');
		}
		if (is_file($value))
		{
			return $value;
		}

		$id = (int)ltrim($value, 'nN');
		if ($id > 0)
		{
			$file = \CFile::GetFileArray($id);
			if (is_array($file) && !empty($file['SRC']))
			{
				$path = \Bitrix\Main\Application::getDocumentRoot() . $file['SRC'];
				if (is_file($path))
				{
					return $path;
				}
			}
			if (\Bitrix\Main\Loader::includeModule('disk'))
			{
				$disk = \Bitrix\Disk\File::loadById($id);
				$fileId = $disk ? (int)$disk->getFileId() : 0;
				$file = $fileId > 0 ? \CFile::GetFileArray($fileId) : null;
				if (is_array($file) && !empty($file['SRC']))
				{
					$path = \Bitrix\Main\Application::getDocumentRoot() . $file['SRC'];
					if (is_file($path))
					{
						return $path;
					}
				}
			}
		}

		throw new \RuntimeException('Файл не найден: ' . $value);
	}
}
