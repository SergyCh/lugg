<?php

declare(strict_types=1);

namespace Bitrix\Anonymizer\Internal\Integration\AnonymizerService;

use Bitrix\Anonymizer\Internal\Integration\AnonymizerService\Command\AnonymizeText;
use Bitrix\Anonymizer\Internal\Integration\AnonymizerService\Command\CommandInterface;

/**
 * Registry of command codes to command classes. Used to resolve command by code when processing response.
 */
class CommandRegistry
{
	/** @var array<string, class-string<CommandInterface>> */
	private static array $registry = [
		'anonymize_text' => AnonymizeText::class,
	];

	public static function getCommandByCode(string $code): ?CommandInterface
	{
		$class = self::$registry[$code] ?? null;
		if ($class === null)
		{
			return null;
		}

		return new $class();
	}
}
