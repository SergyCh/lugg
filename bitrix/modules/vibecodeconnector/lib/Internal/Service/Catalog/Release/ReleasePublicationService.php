<?php

declare(strict_types=1);

namespace Bitrix\Vibecodeconnector\Internal\Service\Catalog\Release;

use Bitrix\Main\Application;
use Bitrix\Main\Localization\Loc;
use Bitrix\Vibecodeconnector\Internal\Entity\Catalog\CatalogItem;
use Bitrix\Vibecodeconnector\Internal\Entity\Catalog\CatalogItemType;
use Bitrix\Vibecodeconnector\Internal\Integration\Im\BbCodeSanitizer;
use Bitrix\Vibecodeconnector\Internal\Repository\Catalog\CatalogItemRepository;
use Bitrix\Vibecodeconnector\Internal\Service\Catalog\AppChat\AppChatMessageService;
use Bitrix\Vibecodeconnector\Internal\Service\Catalog\AppChat\AppChatService;

final class ReleasePublicationService
{
	private const CLAIM_TTL = 300;
	private const MESSAGE_CODE_PREFIX = 'vcc.release.';

	public function __construct(
		private readonly CatalogItemRepository $repository = new CatalogItemRepository(),
		private readonly AppChatService $appChatService = new AppChatService(),
		private readonly AppChatMessageService $messageService = new AppChatMessageService(),
		private readonly BbCodeSanitizer $bbCodeSanitizer = new BbCodeSanitizer(),
	) {}

	public function publish(int $catalogItemId): bool
	{
		if ($catalogItemId <= 0)
		{
			return true;
		}

		$token = bin2hex(random_bytes(16));
		$state = $this->claim($catalogItemId, $token);
		if ($state === null)
		{
			return true;
		}
		if ($state === false)
		{
			return false;
		}

		$versionNumber = $state['version'];
		try
		{
			$item = $this->repository->getById($catalogItemId);
			if (
				$item === null
				|| $item->isDeactivated()
				|| $item->getType() !== CatalogItemType::Application
			)
			{
				return $this->complete($catalogItemId, $versionNumber, $token);
			}
			if (!$this->repository->ownsReleasePublicationClaim($catalogItemId, $versionNumber, $token))
			{
				$this->release($catalogItemId, $token);

				return false;
			}

			$chatId = $this->appChatService->ensureAppChat($item);
			if ($chatId <= 0)
			{
				throw new \RuntimeException('The app chat is unavailable');
			}

			$published = $this->publishClaim(
				$catalogItemId,
				$versionNumber,
				$state['changelog'],
				$chatId,
				$item,
				$token,
			);
			if (!$published)
			{
				$this->release($catalogItemId, $token);
			}

			return $published;
		}
		catch (\Throwable $exception)
		{
			try
			{
				$this->release($catalogItemId, $token);
			}
			catch (\Throwable $releaseException)
			{
				\AddMessage2Log(
					"Catalog item {$catalogItemId}: release claim cleanup failed, {$releaseException->getMessage()}",
					'vibecodeconnector',
				);
			}
			\AddMessage2Log(
				"Catalog item {$catalogItemId}: release publication for version {$versionNumber} failed, "
				. $exception->getMessage(),
				'vibecodeconnector',
			);

			return false;
		}
	}

	private function publishClaim(
		int $catalogItemId,
		int $versionNumber,
		?string $changelog,
		int $chatId,
		CatalogItem $item,
		string $token,
	): bool {
		return $this->transaction(function () use (
			$catalogItemId,
			$versionNumber,
			$changelog,
			$chatId,
			$item,
			$token,
		): bool {
			$this->repository->lockById($catalogItemId);
			if (!$this->repository->ownsReleasePublicationClaim($catalogItemId, $versionNumber, $token))
			{
				return false;
			}

			$messageCode = $this->messageCode($catalogItemId, $versionNumber);
			$messageId = $this->messageService->findSystemUpdateMessageId($chatId, $messageCode);
			if ($messageId === null)
			{
				$messageId = $this->messageService->postSystemUpdate(
					$chatId,
					$item,
					$this->changelogText($changelog, $versionNumber),
					$messageCode,
				);
				if ($messageId === null)
				{
					throw new \RuntimeException('The app-chat update message was not created');
				}
			}

			return $this->repository->completeReleasePublication($catalogItemId, $versionNumber, $token);
		});
	}

	private function claim(int $catalogItemId, string $token): array|false|null
	{
		return $this->transaction(function () use ($catalogItemId, $token): array|false|null {
			$this->repository->lockById($catalogItemId);
			$now = time();

			return $this->repository->claimReleasePublication(
				$catalogItemId,
				$token,
				$now,
				$now - self::CLAIM_TTL,
			);
		});
	}

	private function complete(int $catalogItemId, int $versionNumber, string $token): bool
	{
		return $this->transaction(function () use ($catalogItemId, $versionNumber, $token): bool {
			$this->repository->lockById($catalogItemId);

			return $this->repository->completeReleasePublication($catalogItemId, $versionNumber, $token);
		});
	}

	private function release(int $catalogItemId, string $token): void
	{
		$this->transaction(function () use ($catalogItemId, $token): void {
			$this->repository->lockById($catalogItemId);
			$this->repository->releaseReleasePublicationClaim($catalogItemId, $token);
		});
	}

	private function transaction(\Closure $operation): mixed
	{
		$connection = Application::getConnection();
		$connection->startTransaction();
		try
		{
			$result = $operation();
			$connection->commitTransaction();

			return $result;
		}
		catch (\Throwable $exception)
		{
			$connection->rollbackTransaction();
			throw $exception;
		}
	}

	private function changelogText(?string $changelog, int $versionNumber): string
	{
		$changelog = $changelog !== null ? trim($this->bbCodeSanitizer->sanitize($changelog)) : '';
		if ($changelog !== '')
		{
			return $changelog;
		}

		return (string)Loc::getMessage(
			'VIBECODECONNECTOR_RELEASE_DEFAULT_CHANGELOG',
			['#VERSION#' => $versionNumber],
		);
	}

	private function messageCode(int $catalogItemId, int $versionNumber): string
	{
		return self::MESSAGE_CODE_PREFIX . hash('sha256', $catalogItemId . ':' . $versionNumber);
	}
}
