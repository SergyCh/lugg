<?php

declare(strict_types=1);

namespace Bitrix\Bizproc\Internal\AI\Agent\Generator;

/**
 * Captures the on-disk state of generator output files before generation so it
 * can be restored (rolled back) when post-generation validation fails.
 *
 * A file that did not exist at capture time is removed on restore; an existing
 * file is rewritten with its original bytes.
 */
final class GeneratedFilesSnapshot
{
	/**
	 * @param array<string, string|null> $entries path => original contents, or null when the file was absent
	 */
	private function __construct(
		private readonly array $entries,
	)
	{
	}

	/**
	 * @param list<string> $paths
	 */
	public static function capture(array $paths): self
	{
		$entries = [];
		foreach ($paths as $path)
		{
			if (is_file($path))
			{
				$contents = file_get_contents($path);
				$entries[$path] = $contents === false ? null : $contents;
			}
			else
			{
				$entries[$path] = null;
			}
		}

		return new self($entries);
	}

	public function restore(): void
	{
		foreach ($this->entries as $path => $contents)
		{
			if ($contents === null)
			{
				if (is_file($path))
				{
					unlink($path);
				}
			}
			else
			{
				file_put_contents($path, $contents);
			}
		}
	}
}
