<?php

declare(strict_types=1);

namespace Bitrix\Note\Public\Command;

use Bitrix\Main\Application;
use Bitrix\Main\Command\AbstractCommand;
use Bitrix\Main\Result;
use Bitrix\Main\SystemException;
use Bitrix\Note\Internal\Configuration;
use Bitrix\Note\Internal\Entity\History\DocumentVersion;
use Bitrix\Note\Internal\Exceptions\DocumentArchivedException;
use Bitrix\Note\Internal\Exceptions\DocumentInRecycleBinException;
use Bitrix\Note\Public\Event\OnDocumentContentSettledEvent;
use Bitrix\Note\Internal\Model\EventTable;
use Bitrix\Note\Internal\Service\DomainEventPublisher;
use Bitrix\Note\Internal\Repository\DocumentRepository;
use Bitrix\Note\Internal\Repository\DocumentUpdateRepository;
use Bitrix\Note\Internal\Repository\DocumentVersionRepository;
use Bitrix\Note\Internal\Service\Collaboration\DocumentLockService;
use Bitrix\Note\Internal\Service\History\EventLogService;
use Bitrix\Note\Internal\Service\RecycleBin\RecycleBinFilter;
use Bitrix\Note\Internal\Service\Search\SearchIndexService;

class CompactDocumentCommand extends AbstractCommand
{
	public function __construct(
		private readonly int $documentId,
		private readonly int $userId,
		private readonly string $markdown,
		private readonly int $processedUpToId,
		private readonly ?string $yjsState = null,
		private readonly DocumentRepository $documentRepository = new DocumentRepository(),
		private readonly DocumentUpdateRepository $updateRepository = new DocumentUpdateRepository(),
		private readonly DocumentLockService $lockService = new DocumentLockService(),
		private readonly SearchIndexService $searchIndexService = new SearchIndexService(),
		private readonly RecycleBinFilter $recycleBinFilter = new RecycleBinFilter(),
		private readonly DomainEventPublisher $eventPublisher = new DomainEventPublisher(),
		private readonly DocumentVersionRepository $documentVersionRepository = new DocumentVersionRepository(),
		private readonly EventLogService $eventLogService = new EventLogService(),
	) {}

	protected function execute(): Result
	{
		if (!$this->lockService->acquireLock($this->documentId))
		{
			// Concurrent compaction: MARKDOWN is not updated, so no content-settled event (Errata E1).
			$result = new Result();
			$result->setData(['locked' => true]);

			return $result;
		}

		try
		{
			$collectionId = $this->performCompaction();
		}
		finally
		{
			$this->lockService->releaseLock($this->documentId);
		}

		$this->eventPublisher->emitContentSettled(
			OnDocumentContentSettledEvent::COMPACTED,
			$collectionId,
			$this->documentId,
		);

		return new Result();
	}

	private function performCompaction(): int
	{
		// MARKDOWN is read alongside the meta (uncached: the version no-op check below needs the
		// authoritative pre-compact body, and the archived/recycle guards are fresher this way) so
		// no extra query is spent — the previous content is captured before the overwrite.
		$document = $this->documentRepository->getMetaById(
			$this->documentId,
			// COLLECTION_ID is selected for the lifecycle event emitted after the compaction.
			['ID', 'COLLECTION_ID', 'TITLE', 'IS_ARCHIVED', 'UPDATED_AT', 'MARKDOWN'],
			useCache: false,
		);
		if ($document === null)
		{
			throw new SystemException('Document not found');
		}
		$previousMarkdown = $document->getMarkdownRaw();

		if ($this->recycleBinFilter->isInRecycleBin($this->documentId))
		{
			throw new DocumentInRecycleBinException();
		}

		if ($document->getIsArchived())
		{
			throw new DocumentArchivedException();
		}

		$connection = Application::getConnection();
		$connection->startTransaction();

		try
		{
			$document->setMarkdown($this->markdown);
			if ($this->yjsState !== null)
			{
				$document->setYjsState($this->yjsState);
			}
			$document->setUpdatedBy($this->userId);
			$saveResult = $this->documentRepository->save($document);
			if (!$saveResult->isSuccess())
			{
				throw new SystemException('Failed to save document');
			}

			$deleteResult = $this->updateRepository->deleteUpToIdReturningAuthors(
				$this->documentId,
				$this->processedUpToId,
			);
			$authorIds = $deleteResult->getData()['authorIds'] ?? [];

			// Two guards skip the version/event/authors block while the document save and patch
			// purge above still run unconditionally (compact must always drain the patch log):
			//   1. Empty window → another editor already compacted this batch (ALG-01 dedup).
			//   2. Content unchanged → the window's patches cancelled out (add then remove), so
			//      the snapshot equals the stored content and its diff would be empty. Recording
			//      it would litter the timeline with a no-op version.
			// Also gated by the activity_enabled kill-switch: disabled → the block is skipped, as
			// a version without a matching event would leave saveAuthors() with no eventId.
			$contentChanged = $this->markdown !== $previousMarkdown;
			if (Configuration::isActivityEnabled() && !empty($authorIds) && $contentChanged)
			{
				$versionId = null;
				if ($this->markdown !== '')
				{
					$version = $this->documentVersionRepository->save(
						DocumentVersion::create($this->documentId, $this->markdown, $document->getTitle(), $this->userId),
					);
					$versionId = $version->getId();
				}

				$this->eventLogService->record(
					EventTable::SCOPE_DOCUMENT,
					$this->documentId,
					'content_changed',
					$this->userId,
					$versionId,
					$authorIds,
				);
			}

			// Full-text index update is part of the same transaction: if the commit
			// fails, the index stays consistent with the document's previous markdown.
			// Failure of the indexing step itself must not abort compact.
			try
			{
				$this->searchIndexService->indexDocument($this->documentId, $this->markdown, $document->getTitle());
			}
			catch (\Throwable)
			{
			}

			$connection->commitTransaction();
		}
		catch (\Throwable $e)
		{
			$connection->rollbackTransaction();

			throw $e;
		}

		return (int)$document->getCollectionId();
	}
}
