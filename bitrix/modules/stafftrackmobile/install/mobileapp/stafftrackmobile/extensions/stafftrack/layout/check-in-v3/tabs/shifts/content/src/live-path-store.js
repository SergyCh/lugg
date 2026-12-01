/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/live-path-store
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/live-path-store', (require, exports, module) => {
	/**
	 * The container of the buffer, one per portal. The same native storage the tracker keeps its queue in:
	 * synchronous, and readable from the other JS contexts of the app, which the screen is torn down and
	 * built again in. The domain is in the NAME rather than in the record, so two portals on one device
	 * never reach each other's buffer whatever their records are keyed by.
	 */
	const STORAGE_NAME = `check-in-v3-live-path_${currentDomain}`;

	/**
	 * The width of the write window. A fix arrives every ten metres and a write is storage I/O on the
	 * thread that draws, so the writes are coalesced the way the queue of the tracker coalesces its own
	 * (`PERSIST_WINDOW_MS` of check-in-sender). What the window can lose is the fixes of one window - the
	 * uncovered tail of the way, ten metres apiece - and only if the context dies without a flush.
	 */
	const WRITE_WINDOW_MS = 2500;

	/**
	 * The ceiling of the buffer. At the twenty-metre step of the observed path an hour at 60 km/h comes to
	 * about three thousand points, some 210 KB of JSON - the order the queue of the tracker reaches at
	 * capacity. Past it the buffer is thinned rather than cut: the beginning of the way is what a cut
	 * would take, and the beginning is the part nothing else records.
	 */
	const MAX_POINTS = 3000;

	/**
	 * The age past which a fix is dropped on sight, as the queue bounds its own points. The day boundary
	 * itself is held by the key and not by this bound - a record of another day is not read at all - so
	 * what is left for it is a record that should not exist: one written by a build that keyed it
	 * differently, or one somebody edited by hand. Measured against the newest fix of the record rather
	 * than against the clock, so reading a buffer is reproducible and says the same thing twice.
	 */
	const MAX_POINT_AGE_SEC = 86_400;

	/**
	 * The marker naming the owner of the container: the record it currently holds a buffer for, and the
	 * shift that record is a witness of (containerMarker). The native storage takes a value away by name
	 * and gives no list of names, so without it a record could only ever be added: a device whose working
	 * day is never closed would keep a way of every day it has seen, and the way of a user who signed out
	 * would stay on it after they had gone. Kept as a name rather than read out of the buffer, so a
	 * container is reclaimed without parsing what is in it.
	 *
	 * The name is one no buffer can be keyed by: a record key is `{userId}_{localDate}`, and no date is
	 * spelled in underscores.
	 *
	 * A build before the shift was named claimed the container by the record key alone. Such a marker
	 * never matches the full one and the first touch after the upgrade rotates the container - one
	 * buffer of one day, gone once. The deliberate price of the guarantee: a claim that cannot say
	 * which shift its record witnessed is a claim this module does not read a record on.
	 */
	const CURRENT_RECORD_KEY = '__current__';

	/**
	 * The record is kept in two parts, so a window write costs the small part and not the day. The BASE
	 * lives under the record key as the same flat list of fixes it always was - a record written by an
	 * older build IS a base, and an older build reading a newer record gets the base and misses at most
	 * one delta. The DELTA holds every fix of the day the base does not: it is small, it is what the
	 * window rewrites, and it is folded back into the base now and then (a compaction), which is also
	 * when the ceiling and the thinning are applied. The container holds one record at a time, so one
	 * slot each is enough - a delta of another day cannot survive the clear that made room for this one.
	 */
	const TAIL_KEY = '__tail__';

	/**
	 * The word of the container on which base the delta was cut against, rewritten with every base. The
	 * delta names the version it belongs to, and one naming any other - left behind by a write torn
	 * mid-way, or by a base another context has moved on - is dropped rather than read onto a record it
	 * was never measured against. The same word is what lets the head of the day be kept in memory
	 * between windows: a copy that still carries the container's version is the container's content.
	 */
	const BASE_VERSION_KEY = '__base-version__';

	/**
	 * How many fixes the delta may grow to before the day is compacted back into one base. The bound of
	 * what a window write costs, and of how far past the ceiling the assembled record can run between
	 * compactions. At the twenty-metre step it is four kilometres of way between the full snapshots -
	 * one snapshot per a couple of hundred windows, against one per window this bound was carved out of.
	 */
	const TAIL_COMPACT_POINTS = 200;

	const storage = () => Application.sharedStorage(STORAGE_NAME);

	/**
	 * The record the buffer of one day of one user lives under. The user is in the key because a buffer
	 * describes one person's own way: signed out and signed in as somebody else, the record is not theirs
	 * to read. The local date is in the key for the same reason the domain is in the name - a record of
	 * yesterday is then never read, rather than read and thrown away.
	 *
	 * The shift is NOT in the key: the record stays where every build has kept it, and the identity of
	 * the shift is held by the claim of the container instead (containerMarker).
	 *
	 * @param {{ userId: (number|string), localDate: string }} context
	 * @returns {?string} null when the context names no record
	 */
	const recordKey = (context) => {
		const userId = context?.userId;
		const localDate = context?.localDate;

		if ((userId === null || userId === undefined || userId === '') || !localDate)
		{
			return null;
		}

		return `${userId}_${localDate}`;
	};

	/**
	 * The word the container is claimed with: the record key, and the identity of the shift whose way
	 * the record is a witness of - the second the shift started, or `none` for a context on no shift.
	 * The key alone tells the user and the day apart, and the day is not the shift: a shift closed in
	 * another interface while the map was unmounted sees no clearLivePath, and the next shift of the
	 * same user on the same date opens onto the very same key - reading the way of the one that closed
	 * as its own. Named in the marker, any change of shift is a change of hands (claimContainer).
	 *
	 * `none` is an identity too, not a wildcard: a way walked on no shift belongs to no shift, so a
	 * shift opening where there was none - and a record outliving its shift - rotate like any other
	 * change. A start that is not a finite number claims as `none`, the way the context reads.
	 *
	 * @param {string} key
	 * @param {{ shiftStartSec?: ?number }} context
	 * @returns {string}
	 */
	const containerMarker = (key, context) => {
		const shiftStartSec = context?.shiftStartSec;

		return `${key}|shift:${Number.isFinite(shiftStartSec) ? shiftStartSec : 'none'}`;
	};

	const isFix = (point) => point !== null
		&& typeof point === 'object'
		&& Number.isFinite(point.latitude)
		&& Number.isFinite(point.longitude)
		&& Number.isFinite(point.timeSec);

	/**
	 * The fixes of the record that are still worth drawing, in the order they were written. Anything the
	 * record holds that is not a fix is dropped rather than carried: the buffer is drawn as geometry, and
	 * one malformed entry in it is a hole in the line or a throw in the middle of a render.
	 *
	 * @param {Array} path
	 * @returns {Array<{ latitude: number, longitude: number, timeSec: number }>}
	 */
	const withoutStalePoints = (path) => {
		const fixes = path.filter(isFix);

		if (fixes.length === 0)
		{
			return [];
		}

		const newestSec = fixes[fixes.length - 1].timeSec;

		return fixes.filter((point) => (newestSec - point.timeSec) <= MAX_POINT_AGE_SEC);
	};

	/**
	 * The path brought under the ceiling by coarsening its oldest half - every second fix of it - and
	 * again while it is still over. Doubling the step of the old part and leaving the new one alone: the
	 * newest half is the part still being drawn and still being added to, and the oldest is the part a
	 * map at any sane zoom cannot tell apart at twenty metres from at forty. The first fix is never
	 * dropped, whatever the round: the beginning of the way is what the whole buffer exists to keep.
	 *
	 * The mark of a restart (`gapBefore`) names the leg BEFORE its fix as a stretch nobody observed.
	 * Dropping the fix that carries it must not close that stretch back up - a restored path would then
	 * draw one leg across it - so the mark moves onto the next fix kept.
	 *
	 * @param {Array<{ latitude: number, longitude: number, timeSec: number }>} path
	 * @param {number} maxPoints
	 * @returns {Array<{ latitude: number, longitude: number, timeSec: number }>}
	 */
	const thinned = (path, maxPoints) => {
		let kept = path;

		while (kept.length > maxPoints)
		{
			const half = Math.floor(kept.length / 2);
			const newer = kept.slice(half);
			const older = [];
			let orphanedGap = false;

			kept.slice(0, half).forEach((point, index) => {
				if (index % 2 !== 0)
				{
					orphanedGap = orphanedGap || point.gapBefore === true;

					return;
				}

				older.push(orphanedGap && point.gapBefore !== true ? { ...point, gapBefore: true } : point);
				orphanedGap = false;
			});

			if (orphanedGap && newer.length > 0 && newer[0].gapBefore !== true)
			{
				newer[0] = { ...newer[0], gapBefore: true };
			}

			kept = [...older, ...newer];
		}

		return kept;
	};

	// The write the window is holding: the record and the owner marker it belongs to, the path last
	// handed over, and the timer that will put it down. One at a time - a second path for the same owner
	// replaces the first, since the buffer is written whole and the newest one already carries everything
	// the earlier one did.
	let pending = null;

	/**
	 * The path brought inside every bound the buffer keeps: the stale fixes off, the ceiling met by
	 * coarsening the oldest half. Exported because the screen holds the same path in memory and has to
	 * bound it the same way - left to the rule that grows the path, the ceiling would be met by cutting
	 * the OLDEST fixes off instead, and the beginning of the way is the part nothing else records.
	 *
	 * @param {Array<{ latitude: number, longitude: number, timeSec: number }>} path
	 * @returns {Array<{ latitude: number, longitude: number, timeSec: number }>}
	 */
	function boundLivePath(path)
	{
		return thinned(withoutStalePoints(Array.isArray(path) ? path : []), MAX_POINTS);
	}

	// What the last successful write of this module left in the container, held so the windows that
	// follow neither read the record back nor serialise it whole: the version the base was written
	// under, its shape (count and newest second - what a cheap integrity check needs), and the fixes of
	// the assembled record. Only ever a COPY of the container, and believed only while the container
	// still carries the same base version: the screen writes through one instance of this module at a
	// time, but the context it lives in is not the only one of the app, and a copy the container has
	// moved on from is read again rather than trusted (withKnownHead).
	let written = null;

	const freshBaseVersion = () => (
		`${Date.now().toString(36)}-${Math.floor(Math.random() * 2_176_782_336).toString(36)}`
	);

	const newestFixTimeSec = (points) => {
		for (let index = points.length - 1; index >= 0; index--)
		{
			if (isFix(points[index]))
			{
				return points[index].timeSec;
			}
		}

		return null;
	};

	/**
	 * The record as the container holds it, base and delta assembled into one day. The delta is taken
	 * only on the container's word (BASE_VERSION_KEY) and only past the base's newest fix - a delta a
	 * torn write left standing next to a base that already carries its fixes must not read them twice.
	 * The strict cut costs no real fix even when two of them share a second: a day that grows a second
	 * point inside the second of the base's newest fails the prefix count of the cheap window and is
	 * snapshotted whole (writeNow), so no delta ever carries a fix of the base's own second.
	 * Null for a record that is absent or cannot be read, which the callers answer each in their own way.
	 *
	 * @param {string} key
	 * @returns {?Array<{ latitude: number, longitude: number, timeSec: number }>}
	 */
	const storedRecord = (key) => {
		try
		{
			const stored = storage().get(key);
			const base = stored ? JSON.parse(stored) : null;

			if (!Array.isArray(base))
			{
				return null;
			}

			const rawTail = storage().get(TAIL_KEY);
			const tail = rawTail ? JSON.parse(rawTail) : null;
			const belongs = tail !== null
				&& typeof tail === 'object'
				&& !Array.isArray(tail)
				&& Array.isArray(tail.fixes)
				&& tail.base === storage().get(BASE_VERSION_KEY);

			if (!belongs)
			{
				return base;
			}

			const newestSec = newestFixTimeSec(base);
			const delta = tail.fixes.filter(
				(point) => isFix(point) && (newestSec === null || point.timeSec > newestSec),
			);

			return delta.length > 0 ? [...base, ...delta] : base;
		}
		catch
		{
			return null;
		}
	};

	/**
	 * The path with the head of the day the record already holds in front of it: the fixes older than
	 * the path in memory begins. The path is a SUFFIX of the day - the rule that grows it starts it
	 * over on a jump and on a silence, and the standstill cut rewinds it to the way that led to the
	 * stop - so written as it stands it would replace the record whole, and a two-minute pause mid-way
	 * would end the day's record at whatever the restart left. Only the head is taken: a fix the path
	 * DID hold and let go of - the drift a standstill cut takes away - stays dropped rather than
	 * brought back from the write before.
	 *
	 * The head is cut off the copy in memory while the container still vouches for it (one small read
	 * of the version slot), and off the container itself only when it does not: once per screen life,
	 * not once per window - the read-back and the parse of a day-sized record on every window is half
	 * of what the window used to cost.
	 *
	 * @param {string} key
	 * @param {Array<{ latitude: number, longitude: number, timeSec: number }>} path
	 * @returns {Array<{ latitude: number, longitude: number, timeSec: number }>}
	 */
	const withKnownHead = (key, path) => {
		const first = path.length > 0 ? path[0] : null;

		if (!isFix(first))
		{
			return path;
		}

		if (written !== null
			&& (written.key !== key || storage().get(BASE_VERSION_KEY) !== written.version))
		{
			written = null;
		}

		// A record that cannot be read holds nothing worth keeping the write from: the path alone is
		// what the record held before the head rule existed, and never a wrong one.
		const record = written !== null ? written.fixes : (storedRecord(key) ?? []);

		// The boundary second belongs to both sides. Two fixes can land inside one second and be two
		// real points - a restart names its first fix with the second of the jump, and the record may
		// end on that very second - so cut by time alone the head loses the end of the previous
		// segment. What tells the two apart is the reading itself: the coordinates and the second name
		// it, while the declared error and the gap mark only annotate it. A record copy of the path's
		// own first is the one same-second fix left out - kept, it would stand the same vertex twice.
		const isFirstReading = (point) => point.latitude === first.latitude
			&& point.longitude === first.longitude
			&& point.timeSec === first.timeSec;
		const head = record.filter((point) => isFix(point)
			&& (point.timeSec < first.timeSec
				|| (point.timeSec === first.timeSec && !isFirstReading(point))));

		return head.length > 0 ? [...head, ...path] : path;
	};

	/**
	 * The full snapshot: the day bounded and thinned into one flat base, a fresh version put on it, and
	 * an empty delta cut against it. Written in that order, so a write torn between the steps leaves a
	 * readable pair: a delta next to a newer base fails the version word, or repeats fixes the base
	 * already carries and is cut by time (storedRecord) - never a record with a hole in it.
	 *
	 * @param {string} key
	 * @param {Array<{ latitude: number, longitude: number, timeSec: number }>} merged
	 */
	const compact = (key, merged) => {
		// Bounded here and not where the path was handed over: a fix arrives every ten metres, and
		// walking three thousand points on each of them to find the one that is over the ceiling is the
		// per-fix cost the window exists to take away.
		const bounded = boundLivePath(merged);
		const version = freshBaseVersion();

		storage().set(key, JSON.stringify(bounded));
		storage().set(BASE_VERSION_KEY, version);
		storage().set(TAIL_KEY, JSON.stringify({ base: version, fixes: [] }));
		written = {
			key,
			version,
			baseCount: bounded.length,
			baseNewestSec: bounded.length > 0 ? bounded[bounded.length - 1].timeSec : null,
			fixes: bounded,
		};
	};

	/**
	 * The container made the named owner's, whatever it held before: everything of the previous
	 * record is cleared and the marker goes back naming this one. Claimed on the first TOUCH of a new
	 * context - the read (readLivePath) as well as the write (writeNow) - because the write alone is
	 * too late by exactly the case that matters: a user signs out with their day over, the next
	 * context has nothing to put down, and the way of the one who left stays on the device - readable
	 * again the moment they sign back in the same day. For the owner the container already names,
	 * one look at the marker and nothing else.
	 *
	 * The marker is matched WHOLE, the shift included, and any mismatch is a rotation - the same date
	 * under another shift, a shift where there was none, none where there was one. No exception for
	 * the record key still matching: the key would find the buffer of a shift somebody closed from
	 * another interface, and hand it to the next shift of the same day as its own way.
	 *
	 * The window is settled the hard way: a pending held for another owner is dropped unwritten,
	 * timer and all - come due after the rotation, its write would claim the container right back and
	 * lay the previous record down again. What that costs is the one window a context losing the
	 * container was going to lose anyway; a pending of the claiming owner itself is left to come
	 * due. The copy in memory goes before the storage is touched, so a clear or a marker write that
	 * throws cannot leave it vouching for a container it no longer matches.
	 *
	 * @param {string} marker
	 */
	const claimContainer = (marker) => {
		if (storage().get(CURRENT_RECORD_KEY) === marker)
		{
			return;
		}

		if (pending !== null && pending.marker !== marker)
		{
			clearTimeout(pending.timer);
			pending = null;
		}

		written = null;
		storage().clear();
		storage().set(CURRENT_RECORD_KEY, marker);
	};

	const writeNow = (key, marker, path) => {
		try
		{
			claimContainer(marker);

			const merged = withKnownHead(key, path);

			// The cheap window: everything past the base goes down as the delta, whole, so the window
			// loses nothing to the split - but only onto a base the day still extends. The count and the
			// newest second of the merged record's prefix tell an extended base from a rewritten one: a
			// standstill cut can take away a drift tip an earlier compaction baked into the base, and a
			// delta cut against that base would read it back. Any doubt, and the day is snapshotted whole.
			if (written !== null && written.key === key && merged.length <= MAX_POINTS)
			{
				const prefix = written.baseNewestSec === null
					? []
					: merged.filter((point) => point.timeSec <= written.baseNewestSec);
				const baseIntact = prefix.length === written.baseCount
					&& (written.baseNewestSec === null
						|| prefix[prefix.length - 1].timeSec === written.baseNewestSec);

				if (baseIntact && (merged.length - prefix.length) <= TAIL_COMPACT_POINTS)
				{
					storage().set(
						TAIL_KEY,
						JSON.stringify({ base: written.version, fixes: merged.slice(prefix.length) }),
					);
					written = { ...written, fixes: merged };

					return;
				}
			}

			compact(key, merged);
		}
		catch
		{
			// A write that failed leaves the previous record in place, which is a shorter way than the one
			// the screen holds and never a wrong one. Losing the buffer is losing what the screen would
			// have redrawn anyway; throwing here would take down the render that called it. What the copy
			// in memory can no longer vouch for after a half-done write is the container, so it goes too.
			written = null;
		}
	};

	const settlePending = () => {
		if (pending === null)
		{
			return;
		}

		const { key, marker, path, timer } = pending;
		pending = null;
		clearTimeout(timer);
		writeNow(key, marker, path);
	};

	/**
	 * The uncovered way of this user's day as the last write left it. An absent, unreadable or foreign
	 * record is an empty path and not a failure: what is lost is the part of the way the server does not
	 * carry, and the screen goes on drawing everything the server does.
	 *
	 * The read claims the container before it looks inside (claimContainer): the screen only ever asks
	 * for the record of the signed-in user's today on the shift now on the clock, so by the time the
	 * answer is drawn, whatever the container held for anyone else - another user, another day, another
	 * shift - is off the device, not merely unreadable by its key.
	 *
	 * @param {{ userId: (number|string), localDate: string, shiftStartSec?: ?number }} context
	 * @returns {Array<{ latitude: number, longitude: number, timeSec: number }>}
	 */
	function readLivePath(context)
	{
		const key = recordKey(context);

		if (key === null)
		{
			return [];
		}

		try
		{
			claimContainer(containerMarker(key, context));
		}
		catch
		{
			// A claim the storage refused leaves the container another record's, and a container that
			// is not this record's is not read. An empty path is the answer a foreign record gets
			// anyway; throwing would take the render down with it.
			return [];
		}

		const record = storedRecord(key);

		return record === null ? [] : withoutStalePoints(record);
	}

	/**
	 * Hands the path over to be written within the window. Safe to call on every fix - the window is what
	 * keeps that from costing a serialisation of the whole buffer each time.
	 *
	 * @param {{ userId: (number|string), localDate: string, shiftStartSec?: ?number }} context
	 * @param {Array<{ latitude: number, longitude: number, timeSec: number }>} path
	 */
	function writeLivePath(context, path)
	{
		const key = recordKey(context);

		if (key === null || !Array.isArray(path))
		{
			return;
		}

		const marker = containerMarker(key, context);

		// A path handed over for another owner is a day, a user or a shift that has just changed. The
		// one the window was holding belongs to the owner it was taken for and is put down before the
		// new one opens a window of its own.
		if (pending !== null && pending.marker !== marker)
		{
			settlePending();
		}

		if (pending !== null)
		{
			pending.path = path;

			return;
		}

		pending = {
			key,
			marker,
			path,
			timer: setTimeout(settlePending, WRITE_WINDOW_MS),
		};
	}

	/**
	 * Puts down whatever the window is holding, at once. For the last moment the context is known to be
	 * alive - the app going into the background - after which the window may never come due at all.
	 *
	 * @param {{ userId: (number|string), localDate: string, shiftStartSec?: ?number }} context
	 */
	function flushLivePath(context)
	{
		if (recordKey(context) === null)
		{
			return;
		}

		settlePending();
	}

	/**
	 * Forgets the buffer of this user's day. The whole container goes, not the one record: it holds a
	 * single record that matters at a time, and the days and the users before this one have no other way
	 * of being reclaimed - the native storage takes a value away by name and gives no list of names.
	 *
	 * @param {{ userId: (number|string), localDate: string, shiftStartSec?: ?number }} context
	 */
	function clearLivePath(context)
	{
		if (recordKey(context) === null)
		{
			return;
		}

		if (pending !== null)
		{
			clearTimeout(pending.timer);
			pending = null;
		}

		// The copy in memory describes a container this is about to empty, base version and all.
		written = null;

		try
		{
			storage().clear();
		}
		catch
		{
			// Nothing to do about a storage that will not clear, and nothing worth taking a render down for.
		}
	}

	module.exports = {
		boundLivePath,
		livePathRecordKey: recordKey,
		readLivePath,
		writeLivePath,
		flushLivePath,
		clearLivePath,
		WRITE_WINDOW_MS,
		MAX_POINTS,
		MAX_POINT_AGE_SEC,
		TAIL_COMPACT_POINTS,
	};
});
