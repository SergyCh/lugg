import { type LogEntry, type GroupedLog } from '../classes/log-entry-provider';

/**
 * Collapses duplicate entries into a single GroupedLog with `count` and the
 * list of source `ids`. Server-side uses `ids` for dedup after the client
 * deletes the corresponding rows.
 *
 * Entries are grouped by `message` plus the call identifier from `data`
 * (`roomId`, falling back to `callId`), so identical errors from different
 * calls stay in separate groups. Legacy entries without call context keep
 * grouping by `message` alone (empty identifier).
 *
 * NOTE: the group key must stay a primitive string. Object-valued keys would
 * be compared by reference in the Map and silently produce one group per
 * entry with no collapsing.
 */
export function groupLogs(logs: LogEntry[]): GroupedLog[]
{
	const groups = new Map<string, GroupedLog>();

	for (const log of logs)
	{
		const hash = getGroupKey(log);
		const existing = groups.get(hash);

		if (existing)
		{
			existing.count++;
			existing.ids.push(log.id);
		}
		else
		{
			groups.set(hash, { ...log, ids: [log.id], count: 1 });
		}
	}

	return [...groups.values()];
}

function getGroupKey(entry: LogEntry): string
{
	const callIdentifier = entry.data?.roomId ?? entry.data?.callId ?? '';

	// Structured serialization keeps component boundaries and value types distinct:
	// "x|room"+"" and "x"+"room" (or a numeric callId vs a string roomId) map to different keys
	return JSON.stringify([entry.message, callIdentifier]);
}
