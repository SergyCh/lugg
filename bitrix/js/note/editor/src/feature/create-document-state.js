import { Type } from 'main.core';

export function createEmptyDocument(): Object
{
	return {
		type: 'doc',
		content: [{ type: 'paragraph' }],
	};
}

export function cloneDocumentContent(value: Object | string): Object | string
{
	if (Type.isString(value))
	{
		return value;
	}

	return JSON.parse(JSON.stringify(value));
}

export function createDocumentState(): Object
{
	return {
		editorMountId: `note-app-document-editor-${Math.random().toString(16).slice(2)}`,
		title: '',
		titleDraft: '',
		collectionId: 0,
		collectionTitle: '',
		ancestors: [],
		canEdit: false,
		canEditCollection: false,
		canManagePermissions: false,
		isMain: false,
		isArchived: false,
		archivedAt: null,
		isTrashed: false,
		recycleBinId: null,
		trashedAt: null,
		isOrphan: false,
		canRestore: false,
		canHardDelete: false,
		sharedAccess: false,
		collaborationStatus: 'idle',
		readOnly: false,
		currentUser: {},
		participants: [],
		mode: 'view',
		isLoading: true,
		isSaving: false,
		loadRequestId: 0,
		// [#6] Initial "who viewed" snapshot bundled with the document bootstrap — handed down
		// to ViewsWidgetComponent so it can skip its own getViews call on mount (see type.js's
		// DocumentViewsSnapshot).
		initialViews: null,
		// [#2] `{ authors, time } | null` — last content-change snapshot bundled with the
		// document bootstrap, handed down to ActivityLineComponent's chip (see type.js's
		// DocumentLastChange).
		lastChange: null,
		// [P8.T5] ISO-8601 creation timestamp from the bootstrap payload — the activity-line chip
		// falls back to "Created <date>" when there is no last-change info to show.
		createdAt: null,
		// Bell state bundled with the document bootstrap, handed down to SubscriptionBellComponent
		// so it skips its own getState request on mount.
		initialSubscription: null,
	};
}
