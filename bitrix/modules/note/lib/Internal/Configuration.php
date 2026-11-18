<?php

declare(strict_types=1);

namespace Bitrix\Note\Internal;

use Bitrix\Main\Config\Option;

final class Configuration
{
	public const RECYCLE_BIN_TTL_OPTION = 'recycle_bin_ttl_days';
	public const RECYCLE_BIN_TTL_DEFAULT = 30;
	public const ACTIVITY_ENABLED_OPTION = 'activity_enabled';
	public const HISTORY_ENABLED_OPTION = 'history_enabled';
	public const NOTIFICATIONS_ENABLED_OPTION = 'notifications_enabled';
	public const HOTKEYS_ENABLED_OPTION = 'hotkeys_enabled';
	public const VERSION_TTL_OPTION = 'version_ttl_days';
	public const VERSION_TTL_DEFAULT = 90;
	public const NOTIFY_INTERVAL_OPTION = 'notify_interval';
	// 5 min: KB notifications aren't urgent, and a wider drain window collapses an active
	// editing session into fewer pings before the im-side tag-collapse even kicks in.
	public const NOTIFY_INTERVAL_DEFAULT = 300;
	public const NOTIFY_BATCH_SIZE_OPTION = 'notify_batch_size';
	public const NOTIFY_BATCH_SIZE_DEFAULT = 500;
	public const EVENT_NOTIFY_LAST_ID_OPTION = 'event_notify_last_id';
	public const MARKDOWN_IO_ENABLED_OPTION = 'markdown_io_enabled';
	public const SUBTREE_INHERITANCE_OPTION = 'subtree_inheritance_enabled';
	// Kept as-is despite the phase-numbered name: the key is already set on portals, and renaming it
	// would silently reset the switch back to its default.
	public const ACCESS_CASCADE_BROADCAST_OPTION = 'phase4_broadcast_enabled';
	public const BULK_SELECTION_LIMIT_OPTION = 'bulk_selection_limit';
	// [FEAT-kb2-tree-bulk-archive / Q-1] Max documents a single bulk operation may touch
	// after subtree expansion + dedup. Provisional value pending a product decision — the
	// cap is enforced once, in SelectionResolver (getSubtreeIds itself has no cap).
	public const BULK_SELECTION_LIMIT_DEFAULT = 1000;

	/**
	 * Days a document stays in the recycle bin before the cleanup agent hard-deletes it.
	 * -1 disables automatic cleanup (the agent self-unregisters).
	 */
	public static function getRecycleBinTtl(): int
	{
		return (int)Option::get('note', self::RECYCLE_BIN_TTL_OPTION, self::RECYCLE_BIN_TTL_DEFAULT);
	}

	/**
	 * Days a content-version snapshot (b_note_document_version) is kept before the
	 * cleanup agent deletes it. -1 disables automatic cleanup (the agent self-unregisters).
	 * Only the version row is affected — b_note_event/b_note_event_author survive TTL.
	 */
	public static function getVersionTtl(): int
	{
		return (int)Option::get('note', self::VERSION_TTL_OPTION, self::VERSION_TTL_DEFAULT);
	}

	/**
	 * Kill-switch for the document activity/history feature (events, versions, co-authors).
	 * Default is enabled. When disabled, every call site must skip the whole
	 * "version + event + co-authors" write block, not just EventLogService::record() —
	 * otherwise a version could be written without a matching event id.
	 */
	public static function isActivityEnabled(): bool
	{
		return Option::get('note', self::ACTIVITY_ENABLED_OPTION, 'Y') === 'Y';
	}

	/**
	 * UI-only opt-in for the history timeline surfaces (activity-line chip click + version
	 * timeline sidebar + version restore entry point). Default off. This does NOT gate the
	 * backend activity/history write path — that stays governed by isActivityEnabled(). Never
	 * call this from backend commands/providers/drainer; it is meant for the component layer only.
	 */
	public static function isHistoryUiEnabled(): bool
	{
		return Option::get('note', self::HISTORY_ENABLED_OPTION, 'N') === 'Y';
	}

	/**
	 * UI-only opt-in for the subscription bell (document activity-line and collection header).
	 * Default off. Gates display only — the subscription backend and the bootstrap `subscription`
	 * payload keep working regardless. Never call this from backend commands/providers/drainer.
	 */
	public static function isNotificationsUiEnabled(): bool
	{
		return Option::get('note', self::NOTIFICATIONS_ENABLED_OPTION, 'N') === 'Y';
	}

	/**
	 * UI-only opt-in for the keyboard-shortcuts help surfaces (floating button, the `?`/`Cmd+/`
	 * listener and the help panel itself). Default off. The editor keymap is not gated: shortcuts
	 * keep working, only the way to look them up is hidden. Never call this from backend
	 * commands/providers/drainer.
	 */
	public static function isHotkeysUiEnabled(): bool
	{
		return Option::get('note', self::HOTKEYS_ENABLED_OPTION, 'N') === 'Y';
	}

	/**
	 * [P7.T4 / ALG-03] Seconds between NotificationDrainAgent ticks — the natural
	 * agent-window rung of the antiflood ladder (dedup batch + im tag collapse are
	 * the other two).
	 */
	public static function getNotifyInterval(): int
	{
		$interval = (int)Option::get('note', self::NOTIFY_INTERVAL_OPTION, self::NOTIFY_INTERVAL_DEFAULT);

		// Clamp misconfiguration: a 0/negative interval would break the agent schedule.
		return $interval > 0 ? $interval : self::NOTIFY_INTERVAL_DEFAULT;
	}

	/**
	 * [P7.T1] Max rows fetched per NotificationDrainAgent batch iteration.
	 */
	public static function getNotifyBatchSize(): int
	{
		$batchSize = (int)Option::get('note', self::NOTIFY_BATCH_SIZE_OPTION, self::NOTIFY_BATCH_SIZE_DEFAULT);

		// Clamp misconfiguration: a 0/negative size makes listAfterId return [], so drain()
		// breaks on the first iteration and the cursor never advances — notifications stall silently.
		return $batchSize > 0 ? $batchSize : self::NOTIFY_BATCH_SIZE_DEFAULT;
	}

	/**
	 * [P7.T1 / ALG-03] Persistent keyset cursor of the notification drainer — the
	 * last b_note_event.ID already fully delivered. Moved only after a whole batch
	 * is delivered, never mid-batch. Initialized to the current MAX(ID) at install/
	 * update time so enabling the drainer never floods subscribers with the
	 * already-accumulated history (see install/index.php, dev/updates/current/updater.php).
	 */
	public static function getEventNotifyLastId(): int
	{
		return (int)Option::get('note', self::EVENT_NOTIFY_LAST_ID_OPTION, 0);
	}

	public static function setEventNotifyLastId(int $id): void
	{
		Option::set('note', self::EVENT_NOTIFY_LAST_ID_OPTION, (string)$id);
	}

	/**
	 * UI-only opt-in for markdown import/export entry points (download .md, upload .md).
	 * Default off. Gates display only — the import/export backend keeps working regardless.
	 */
	public static function isMarkdownIoEnabled(): bool
	{
		return Option::get('note', self::MARKDOWN_IO_ENABLED_OPTION, 'N') === 'Y';
	}

	/**
	 * Gates the CREATION of new subtree grants (a marker where the subject had none) and the UI that
	 * offers them — the scope checkbox in the permissions popup and the "Shared with me" section.
	 * Default off. Keeping, re-levelling and revoking an EXISTING marker stays always-on, and the read
	 * path is never gated: rows already materialised keep granting access, so switching the flag off
	 * is a safe rollback of the entry points, not of the data.
	 */
	public static function isSubtreeInheritanceEnabled(): bool
	{
		return Option::get('note', self::SUBTREE_INHERITANCE_OPTION, 'N') === 'Y';
	}

	/**
	 * Kill-switch for the ACL-change pull cascade (collection channel + personal channel of every
	 * affected recipient). Default on. Disabling it only stops live tree updates — access itself is
	 * unaffected, and a client sees the change on its next load.
	 */
	public static function isAccessCascadeBroadcastEnabled(): bool
	{
		return Option::get('note', self::ACCESS_CASCADE_BROADCAST_OPTION, 'Y') === 'Y';
	}

	/**
	 * Upper bound on the affected-document set a single bulk tree operation may resolve
	 * to. When the expanded, deduplicated selection exceeds this value the operation is
	 * aborted before any mutation (SelectionResolver reports limitExceeded).
	 */
	public static function getBulkSelectionLimit(): int
	{
		return (int)Option::get('note', self::BULK_SELECTION_LIMIT_OPTION, self::BULK_SELECTION_LIMIT_DEFAULT);
	}
}
