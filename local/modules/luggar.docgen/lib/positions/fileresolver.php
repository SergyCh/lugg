<?php

namespace Luggar\DocGen\Positions;

/**
 * Локальный путь к файлу по значению поля БП: ID файла (b_file), ID объекта Диска («n123») или готовый путь.
 * Просто число — сначала ID файла, затем (если такого файла нет) ID объекта Диска.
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

		// «n123» — это ID объекта Диска, и только он: обычный файл с ID 123 тут ни при чём.
		// Раньше префикс просто отбрасывался и первым проверялся b_file с тем же номером,
		// из-за чего печатался совсем другой файл.
		if (preg_match('/^[nN](\d+)$/', $value, $m))
		{
			$path = self::diskPath((int)$m[1]);
			if ($path !== '')
			{
				return $path;
			}
			throw new \RuntimeException('Файл Диска не найден: ' . $value);
		}

		// просто число — ID файла (b_file), как в полях типа «Файл»; если такого нет, пробуем объект Диска
		$id = (int)$value;
		if ($id > 0 && ctype_digit($value))
		{
			$path = self::filePath($id);
			if ($path !== '')
			{
				return $path;
			}
			$path = self::diskPath($id);
			if ($path !== '')
			{
				return $path;
			}
		}

		throw new \RuntimeException('Файл не найден: ' . $value);
	}

	private static function filePath(int $fileId): string
	{
		$file = \CFile::GetFileArray($fileId);
		if (is_array($file) && !empty($file['SRC']))
		{
			$path = \Bitrix\Main\Application::getDocumentRoot() . $file['SRC'];
			if (is_file($path))
			{
				return $path;
			}
		}

		return '';
	}

	private static function diskPath(int $objectId): string
	{
		if (!\Bitrix\Main\Loader::includeModule('disk'))
		{
			return '';
		}
		$disk = \Bitrix\Disk\File::loadById($objectId);

		return $disk ? self::filePath((int)$disk->getFileId()) : '';
	}
}
