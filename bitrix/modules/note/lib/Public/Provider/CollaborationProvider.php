<?php

declare(strict_types=1);

namespace Bitrix\Note\Public\Provider;

use Bitrix\Main\Loader;
use Bitrix\Note\Internal\Integration\Pull\HistoryPullGateway;
use Bitrix\Note\Internal\Model\Document;
use Bitrix\Note\Internal\Model\DocumentTable;
use Bitrix\Note\Internal\Repository\DocumentRepository;
use Bitrix\Note\Internal\Repository\DocumentUpdateRepository;
use Bitrix\Note\Internal\Service\Document\DocumentLastChangeResolver;
use Bitrix\Note\Internal\Service\User\AvatarUrl;
use Bitrix\Note\Internal\Service\User\IdentityColor;

class CollaborationProvider
{
	private DocumentRepository $documentRepository;
	private DocumentUpdateRepository $updateRepository;
	private DocumentLastChangeResolver $lastChangeResolver;

	public function __construct(
		?DocumentRepository $documentRepository = null,
		?DocumentUpdateRepository $updateRepository = null,
		?DocumentLastChangeResolver $lastChangeResolver = null,
	)
	{
		$this->documentRepository = $documentRepository ?? new DocumentRepository();
		$this->updateRepository = $updateRepository ?? new DocumentUpdateRepository();
		$this->lastChangeResolver = $lastChangeResolver ?? new DocumentLastChangeResolver();
	}

	public function buildCollaborationMeta(
		int $documentId,
		int $collectionId,
		int $userId,
		bool $canEdit,
	): ?array
	{
		if ($userId <= 0 || $collectionId <= 0 || $documentId <= 0)
		{
			return null;
		}

		$this->subscribeUserToDocumentTag($userId, $documentId, $collectionId);

		$presence = $this->resolveUserPresence($userId);

		return [
			'readOnly' => !$canEdit,
			'currentUser' => [
				'id' => (string)$userId,
				'name' => $presence['name'],
				'color' => IdentityColor::forUser($userId),
				'avatar' => $presence['avatar'],
			],
			'patches' => $this->updateRepository->getByDocumentId($documentId),
			'lastPatchId' => $this->updateRepository->getLastId($documentId),
		];
	}

	public function loadForCollaboration(int $documentId, int $userId): array
	{
		$document = $this->documentRepository->getById($documentId);
		$patches = $this->updateRepository->getByDocumentId($documentId);
		$lastPatchId = $this->updateRepository->getLastId($documentId);

		$this->subscribeUserToDocumentTag($userId, $documentId, (int)($document?->getCollectionId() ?? 0));

		// The activity-line chip is remounted on a content-overwrite reload (see the FE
		// #handleContentOverwritten), so this response must carry the fresh last-change or the
		// chip would fall back to its stale bootstrap prop and revert to the pre-overwrite time.
		$lastChange = $this->lastChangeResolver->resolve($documentId);

		$contentFormat = (string)($document?->getContentFormat() ?? DocumentTable::CONTENT_FORMAT_YJS);
		$yjsState = $document?->getYjsState();
		if ($document !== null
			&& $contentFormat === DocumentTable::CONTENT_FORMAT_YJS
			&& $yjsState !== null
			&& $yjsState !== ''
		)
		{
			return [
				'yjsState' => $yjsState,
				'contentFormat' => $contentFormat,
				'patches' => $patches,
				'lastPatchId' => $lastPatchId,
				'lastChange' => $lastChange,
			];
		}

		return [
			'markdown' => $document?->getMarkdown(),
			'contentFormat' => $contentFormat,
			'patches' => $patches,
			'lastPatchId' => $lastPatchId,
			'lastChange' => $lastChange,
		];
	}

	public function loadPatches(int $documentId): array
	{
		$patches = $this->updateRepository->getByDocumentId($documentId);
		$lastPatchId = $this->updateRepository->getLastId($documentId);

		return [
			'patches' => $patches,
			'lastPatchId' => $lastPatchId,
		];
	}

	private function subscribeUserToDocumentTag(int $userId, int $documentId, int $collectionId = 0): void
	{
		if (!Loader::includeModule('pull'))
		{
			return;
		}

		$tags = [
			'NOTE_DOC_' . $documentId,
			'NOTE_DOC_AWARE_' . $documentId,
			// History sidebar live-updates channel — see HistoryPullGateway / EventLogService::record().
			HistoryPullGateway::watchTag($documentId),
			// ACL channel — capability pushes flow here. FE extendWatch only renews; server-side Add is required.
			'NOTE_DOC_' . $documentId . '_ACL',
		];
		if ($collectionId > 0)
		{
			// Collection cascade (archive/delete) and ACL flips fan out via these tags;
			// without server-side Add an editor opened on a bare template would never get them.
			$tags[] = 'NOTE_COLLECTION_' . $collectionId;
			$tags[] = 'NOTE_COLLECTION_' . $collectionId . '_ACL';
		}
		foreach ($tags as $tag)
		{
			\CPullWatch::Add($userId, $tag);
		}
	}

	private function resolveUserPresence(int $userId): array
	{
		$row = \Bitrix\Main\UserTable::query()
			->setSelect(['ID', 'NAME', 'LAST_NAME', 'SECOND_NAME', 'LOGIN', 'TITLE', 'EMAIL', 'PERSONAL_PHOTO'])
			->where('ID', $userId)
			->setCacheTtl(3600)
			->fetch()
		;

		// Format via CUser::FormatName with $bUseLogin=true so a nameless account (e.g. invited by
		// email, profile not filled) falls back to LOGIN (the email) instead of a bare "User #id" —
		// same path as the History/User AuthorResolver and UserMentionResolver.
		$name = 'User #' . $userId;
		if ($row)
		{
			$name = \CUser::FormatName(\CSite::GetNameFormat(), $row, true, false);
		}

		return [
			'name' => $name,
			'avatar' => $this->resolveAvatar((int)($row['PERSONAL_PHOTO'] ?? 0)),
		];
	}

	private function resolveAvatar(int $fileId): ?string
	{
		return AvatarUrl::forFile($fileId);
	}
}
