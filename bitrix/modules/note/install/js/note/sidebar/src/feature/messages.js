import { Loc } from 'main.core';

export function buildSidebarMessages()
{
	const msg = (code) => Loc.getMessage(code);

	return {
		brandName: msg('NOTE_SIDEBAR_BRAND_NAME'),
		brandSuffix: msg('NOTE_SIDEBAR_BRAND_SUFFIX'),
		knowledgeBase: msg('NOTE_SIDEBAR_KNOWLEDGE_BASE'),
		collections: msg('NOTE_SIDEBAR_COLLECTIONS'),
		documents: msg('NOTE_SIDEBAR_DOCUMENTS'),
		emptyCollections: msg('NOTE_SIDEBAR_EMPTY_COLLECTIONS'),
		emptyDocuments: msg('NOTE_SIDEBAR_EMPTY_DOCUMENTS'),
		createDocument: msg('NOTE_SIDEBAR_CREATE_DOCUMENT'),
		delete: msg('NOTE_SIDEBAR_DELETE'),
		deleteWithNested: msg('NOTE_SIDEBAR_DELETE_WITH_NESTED'),
		confirmDeleteCollection: msg('NOTE_SIDEBAR_CONFIRM_DELETE_COLLECTION'),
		confirmDeleteCollectionTitle: msg('NOTE_SIDEBAR_CONFIRM_DELETE_COLLECTION_TITLE'),
		confirmDeleteDocument: msg('NOTE_SIDEBAR_CONFIRM_DELETE_DOCUMENT'),
		confirmDeleteDocumentTitle: msg('NOTE_SIDEBAR_CONFIRM_DELETE_DOCUMENT_TITLE'),
		archiveConfirm: msg('NOTE_APP_ARCHIVE'),
		archiveWithNested: msg('NOTE_SIDEBAR_ARCHIVE_WITH_NESTED'),
		confirmArchiveDocument: msg('NOTE_APP_CONFIRM_ARCHIVE_DOCUMENT'),
		confirmArchiveDocumentTitle: msg('NOTE_APP_CONFIRM_ARCHIVE_DOCUMENT_TITLE'),
		promptCollectionName: msg('NOTE_SIDEBAR_PROMPT_COLLECTION_NAME'),
		promptDocumentName: msg('NOTE_SIDEBAR_PROMPT_DOCUMENT_NAME'),
		errorGeneric: msg('NOTE_SIDEBAR_ERROR_GENERIC'),
		moveAccessEscalation: msg('NOTE_SIDEBAR_MOVE_ACCESS_ESCALATION'),
		errorDocumentNotFound: msg('NOTE_SIDEBAR_ERROR_DOCUMENT_NOT_FOUND'),
		openPermissions: msg('NOTE_SIDEBAR_OPEN_PERMISSIONS'),
		sharedWithMe: msg('NOTE_SIDEBAR_SHARED_WITH_ME'),
		expandShared: msg('NOTE_SIDEBAR_SHARED_EXPAND'),
		collapseShared: msg('NOTE_SIDEBAR_SHARED_COLLAPSE'),
		expandSharedContainer: msg('NOTE_SIDEBAR_SHARED_CONTAINER_EXPAND'),
		collapseSharedContainer: msg('NOTE_SIDEBAR_SHARED_CONTAINER_COLLAPSE'),
		emptyShared: msg('NOTE_SIDEBAR_SHARED_EMPTY'),
		archive: msg('NOTE_SIDEBAR_ARCHIVE'),
		recycleBin: msg('NOTE_SIDEBAR_RECYCLE_BIN'),
		expandCollections: msg('NOTE_SIDEBAR_COLLECTIONS_EXPAND'),
		collapseCollections: msg('NOTE_SIDEBAR_COLLECTIONS_COLLAPSE'),
		fileDropWarningSkipped: msg('NOTE_SIDEBAR_FILE_DROP_WARNING_SKIPPED'),
		fileDropWarningNoMarkdown: msg('NOTE_SIDEBAR_FILE_DROP_WARNING_NO_MARKDOWN'),
		fileDropSummary: msg('NOTE_SIDEBAR_FILE_DROP_SUMMARY'),
		fileDropSummaryPartial: msg('NOTE_SIDEBAR_FILE_DROP_SUMMARY_PARTIAL'),
	};
}
