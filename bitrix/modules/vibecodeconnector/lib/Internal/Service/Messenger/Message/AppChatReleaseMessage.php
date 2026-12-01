<?php

declare(strict_types=1);

namespace Bitrix\Vibecodeconnector\Internal\Service\Messenger\Message;

use Bitrix\Main\ArgumentException;
use Bitrix\Main\Messenger\Entity\AbstractMessage;
use Bitrix\Main\Messenger\Entity\MessageInterface;

final class AppChatReleaseMessage extends AbstractMessage
{
	public function __construct(
		public int $catalogItemId,
		public int $attemptCount = 0,
	) {
		if ($this->catalogItemId <= 0)
		{
			throw new \InvalidArgumentException('Catalog item id must be positive');
		}
		if ($this->attemptCount < 0)
		{
			throw new \InvalidArgumentException('Attempt count must not be negative');
		}
	}

	public static function createFromData(array $data): MessageInterface
	{
		try
		{
			return parent::createFromData($data);
		}
		catch (ArgumentException $exception)
		{
			throw $exception;
		}
		catch (\InvalidArgumentException|\TypeError|\ValueError $exception)
		{
			throw new ArgumentException($exception->getMessage(), 'data', $exception);
		}
	}
}
