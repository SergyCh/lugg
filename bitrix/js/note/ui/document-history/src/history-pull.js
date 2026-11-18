import { Type } from 'main.core';
import { PullClient } from 'pull.client';

// [NEW-C] Shared client half of the document-history push contract. The server registers the
// NOTE_DOC_HISTORY_{documentId} tag in CollaborationProvider::subscribeUserToDocumentTag and
// broadcasts freshly recorded b_note_event rows on it via HistoryPullGateway; FE extendWatch only
// renews an existing tag, it never subscribes a new one. Both the sidebar feed (version-timeline)
// and the activity-line chip consume this same stream — hence a single helper instead of two
// copies of the subscribe/extend/route plumbing.
const HISTORY_PUSH_COMMAND = 'documentHistoryEvent';
const HISTORY_PULL_TAG_PREFIX = 'NOTE_DOC_HISTORY_';

// Subscribes to the pushed history-event stream for one document. `onEvent(event)` gets each pushed
// tile (a listFeed row shape, see HistoryPullGateway::emit/FeedProvider::enrichOne). Returns a
// disposer; calling it detaches the subscription. Safe to call before BX.PULL exists (no-op disposer).
export function subscribeDocumentHistory(documentId: number, onEvent: (event: Object) => void): () => void
{
	const id = Number(documentId);
	if (!Type.isFunction(BX?.PULL?.subscribe) || !(id > 0) || !Type.isFunction(onEvent))
	{
		return () => {};
	}

	const handler = (data) => {
		if (data?.command !== HISTORY_PUSH_COMMAND)
		{
			return;
		}

		const params = data?.params;
		if (Number(params?.documentId) !== id || !Type.isPlainObject(params?.event))
		{
			return;
		}

		onEvent(params.event);
	};

	const unsubscribe = BX.PULL.subscribe({
		type: PullClient.SubscriptionType.Server,
		moduleId: 'note',
		callback: handler,
	});
	extendDocumentHistoryWatch(id);

	return () => {
		if (typeof unsubscribe === 'function')
		{
			unsubscribe();
		}
	};
}

// Cheap keepalive for the per-document tag — extendWatch prolongs an already-registered tag, it
// does not create one (that happened server-side). Call it when a consumer becomes visible again.
export function extendDocumentHistoryWatch(documentId: number): void
{
	if (!Type.isFunction(BX?.PULL?.extendWatch))
	{
		return;
	}

	const id = Number(documentId);
	if (id > 0)
	{
		BX.PULL.extendWatch(`${HISTORY_PULL_TAG_PREFIX}${id}`);
	}
}
