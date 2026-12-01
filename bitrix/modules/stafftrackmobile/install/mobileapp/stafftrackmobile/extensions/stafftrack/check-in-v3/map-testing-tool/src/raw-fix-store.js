/**
 * @module stafftrack/check-in-v3/map-testing-tool/src/raw-fix-store
 */
jn.define('stafftrack/check-in-v3/map-testing-tool/src/raw-fix-store', (require, exports, module) => {
	/**
	 * The container of the session, one per portal and belonging to this tool alone. A container of its
	 * own and never the one the tracker keeps its queue and its journal in: nothing outside the tool
	 * writes here, and a clear of the session cannot reach anything the tracker owns. The domain rides
	 * in the NAME, as it does for the live path buffer, so two portals on one device never read each
	 * other's session.
	 */
	const STORAGE_NAME = `check-in-v3-raw-fixes_${currentDomain}`;

	/**
	 * The one record of the container: an envelope of the owner and the fixes, written as a single
	 * value. Who a session belongs to and what it holds land together or not at all - two separate
	 * names could interleave across contexts into one account's marker over another account's
	 * coordinates, and the envelope makes that unrepresentable.
	 *
	 * Precise coordinates outlive the screen and the container is per portal, so on a device where
	 * accounts change the first touch by ANOTHER user rotates the previous session out (the way the
	 * live path buffer claims its container) instead of showing one person's route to the next.
	 */
	const SESSION_KEY = 'session';

	/**
	 * The ceiling of the session. Two thousand fixes is about half an hour at the full rate of the
	 * receiver, and some 200 KB of JSON - the order the queue of the tracker reaches at capacity.
	 */
	const MAX_FIXES = 2000;

	/**
	 * The width of the write window. A fix arrives as often as once a second and a write is synchronous
	 * storage I/O on the thread that draws, so the writes are coalesced the way the queue of the tracker
	 * coalesces its own. What a window can lose is the fixes of one window, and only if the context dies
	 * without a flush; a stop of the recording flushes.
	 */
	const WRITE_WINDOW_MS = 2500;

	/**
	 * Makes room by thinning the oldest half rather than by cutting it off. A cut would take the start of
	 * the session, which is the stretch a recording is usually made for - the first fixes after the
	 * receiver locked on. Thinning keeps that stretch and its span, at half the detail.
	 *
	 * Order is preserved, and the recent half is never touched: whatever the ceiling costs, it is never
	 * the resolution of what just happened.
	 * @param {Array<object>} fixes
	 * @param {number} [maxFixes]
	 * @returns {Array<object>}
	 */
	const thinOldestFixes = (fixes, maxFixes = MAX_FIXES) => {
		if (fixes.length <= maxFixes)
		{
			return fixes;
		}

		const half = Math.floor(fixes.length / 2);
		const thinned = [
			...fixes.slice(0, half).filter((fix, index) => index % 2 === 0),
			...fixes.slice(half),
		];

		// A recent half longer than the whole ceiling on its own leaves nothing to thin, and then the
		// oldest fixes do go - the alternative is a session that grows without bound.
		return thinned.length > maxFixes ? thinned.slice(thinned.length - maxFixes) : thinned;
	};

	/**
	 * The recorded session as it lives on the device. Reading, appending and clearing - and no other
	 * writer: the session has one owner, the recorder of this tool.
	 * @class RawFixStore
	 */
	class RawFixStore
	{
		/**
		 * @param {{ storage?: object, maxFixes?: number, writeWindowMs?: number }} [props]
		 */
		constructor(props = {})
		{
			this.storage = props.storage ?? Application.sharedStorage(STORAGE_NAME);
			this.maxFixes = props.maxFixes ?? MAX_FIXES;
			this.writeWindowMs = props.writeWindowMs ?? WRITE_WINDOW_MS;
			this.userId = String(props.userId ?? (typeof env === 'undefined' ? '' : (env?.userId ?? '')));
			this.writeTimer = null;
			// The ownership is decided BEFORE anything is kept: a record that is not this user's own
			// envelope never reaches memory - not on a claim that failed to write, not on any path at
			// all - and the rotation of a foreign session is a best effort on top of that guarantee.
			const restored = this.#restore();
			this.fixes = restored ?? [];
			if (restored === null)
			{
				this.#persist();
			}
		}

		/**
		 * @returns {Array<object>} the session, newest last
		 */
		read()
		{
			return this.fixes;
		}

		/**
		 * @param {object} fix
		 */
		append(fix)
		{
			this.fixes = thinOldestFixes([...this.fixes, fix], this.maxFixes);
			this.#scheduleWrite();
		}

		clear()
		{
			this.fixes = [];
			this.#cancelWrite();
			this.#persist();
		}

		/**
		 * Writes whatever the open window still holds. Called when the recording stops, so the last
		 * fixes of a session are on the device before the tester reads or shares it.
		 */
		flush()
		{
			if (this.writeTimer === null)
			{
				return;
			}

			this.#cancelWrite();
			this.#persist();
		}

		#scheduleWrite()
		{
			if (this.writeWindowMs <= 0)
			{
				this.#persist();

				return;
			}

			if (this.writeTimer !== null)
			{
				return;
			}

			this.writeTimer = setTimeout(() => {
				this.writeTimer = null;
				this.#persist();
			}, this.writeWindowMs);
		}

		#cancelWrite()
		{
			if (this.writeTimer !== null)
			{
				clearTimeout(this.writeTimer);
				this.writeTimer = null;
			}
		}

		/**
		 * @returns {?Array<object>} this user's fixes; [] for an empty container; null for a record
		 * that is not this user's own envelope - another account's session, a record from before the
		 * envelope, or one that cannot be parsed - which the caller rotates out, and which is never
		 * returned whether that rotation succeeds or not
		 */
		#restore()
		{
			let stored = null;
			let parsed = null;
			try
			{
				stored = this.storage.get(SESSION_KEY);
				parsed = stored ? JSON.parse(stored) : null;
			}
			catch (error)
			{
				// an unreadable record is rotated below like any other that is not this user's own:
				// the recording restarts rather than bringing down the tool that reads it
				return stored ? null : [];
			}

			if (parsed === null)
			{
				return [];
			}

			if (parsed.owner === this.userId && Array.isArray(parsed.fixes))
			{
				return parsed.fixes;
			}

			return null;
		}

		#persist()
		{
			try
			{
				// one value, one write: the owner rides IN the record, so no interleaving of contexts
				// can leave one account's name over another account's coordinates
				this.storage.set(SESSION_KEY, JSON.stringify({ owner: this.userId, fixes: this.fixes }));
			}
			catch (error)
			{
				// the native storage is written synchronously and can fail on its own; a recording that
				// brings down the tool is worse than a recording that loses a window
				console.error('[map-testing-tool] raw fix session cannot be written', error);
			}
		}
	}

	/**
	 * The session as it leaves the device: fixes verbatim and in the order they were recorded, wrapped
	 * in an envelope that says when the copy was taken. Nothing is derived onto a fix - what a developer
	 * reads is what the receiver declared and what the production checks made of it.
	 *
	 * Unlike the telemetry journal this payload DOES carry coordinates, which is the whole point of a
	 * recording; the section says so in as many words before a tester shares one.
	 * @param {Array<object>} fixes
	 * @param {number} [exportedAt]
	 * @returns {string}
	 */
	const buildRawFixPayload = (fixes, exportedAt = Date.now()) => {
		const entries = Array.isArray(fixes) ? fixes : [];

		return JSON.stringify(
			{
				exportedAt: new Date(exportedAt).toISOString(),
				count: entries.length,
				fixes: entries,
			},
			null,
			2,
		);
	};

	module.exports = { RawFixStore, thinOldestFixes, buildRawFixPayload, MAX_FIXES, STORAGE_NAME };
});
