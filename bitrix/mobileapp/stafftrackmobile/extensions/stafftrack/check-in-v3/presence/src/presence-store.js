/**
 * @module stafftrack/check-in-v3/presence/src/presence-store
 */
jn.define('stafftrack/check-in-v3/presence/src/presence-store', (require, exports, module) => {
	const { getPresencePortion, PresenceErrorCode } = require('stafftrack/check-in-v3/presence/src/api');
	const { VISIBLE_AVATAR_COUNT } = require('stafftrack/check-in-v3/presence/src/presence-summary');

	// How long whatever a load settled with stands before an automatic load asks again: the card and the map
	// beside it may disagree for as long. An answer cut from an index built a while ago stands for what is left of it.
	const DEFAULT_TTL_MS = 60000;
	// What is left of the window for an answer cut from an index as old as the window or older: the least the answer
	// stands for, so that the store is never asked again at once, round after round.
	const LEAST_REMEMBERED_MS = 1000;

	// The card draws the first faces of the tab without check-ins (ADR, «Карточка»): the card asks the first portion of
	// that tab, a row for every face, with the number of the people on the map and the age of the index the portion is
	// cut from.
	const CARD_TAB = 'no_checkins';

	const SETTLED_STATUSES = new Set(['ready', 'error', 'off']);

	/**
	 * The refusals that take the widget off the screen: no list on the portal, the viewer is nobody's
	 * manager, the team is past the ceiling. The manager can do nothing about them, so there is no retry.
	 * Every other code, an unknown one included, is an error with a retry.
	 */
	const SILENT_ERROR_CODES = new Set([
		PresenceErrorCode.UNAVAILABLE,
		PresenceErrorCode.NOT_APPLICABLE,
		PresenceErrorCode.TEAM_TOO_LARGE,
	]);

	const localDayOf = (ms) => {
		const moment = new Date(ms);

		return `${moment.getFullYear()}-${moment.getMonth() + 1}-${moment.getDate()}`;
	};

	/**
	 * @param {Set<Function>} listeners
	 * @param {Function} listener
	 * @return {Function} the way to stop listening
	 */
	const listen = (listeners, listener) => {
		listeners.add(listener);

		return () => {
			listeners.delete(listener);
		};
	};

	/**
	 * The state of the presence card for one date and composition (the key): the first portion of the tab without
	 * check-ins of `presence.list.v2`, with the numbers of every tab and the number of the map.
	 *
	 * Loads of the key being asked about share one request, and the answer of a key nobody asks about any
	 * more is dropped by its generation. What the last request of a key settled with - an answer, an error
	 * or `off` - is remembered for the TTL. An answer the server cut from its index of the team is remembered
	 * for what is left of the TTL past the age of that index, so the card shows no team older than the TTL
	 * (Q-006), and for a second at least, whatever the age; the answer of a server that tells no age is as
	 * old as its moment. The key of today holds the local date, so nothing about today outlives the midnight
	 * of the phone: the answer to a question about today put before it and come after it is dropped, and today
	 * is asked about again. `invalidate` makes the next load go to the server anyway - that is the retry of the
	 * manager.
	 */
	class PresenceStore
	{
		#api;
		#ttlMs;
		#status = 'idle';
		#data = null;
		#code = null;
		#listeners = new Set();
		#generation = 0;
		#settledKey = null;
		#settledAtMs = null;
		#pending = null;

		/**
		 * The window of the store and the age of the index of an answer go together: the age counts against the
		 * window, and an index the server keeps longer than the window may be older than it. The age is counted up
		 * to a second short of the window, so that an answer stands for a second at least: the moment the store
		 * stops answering from memory (`getRememberedUntilMs`) is never past when the answer comes, and the widget
		 * that revalidates the card a moment past it does not ask again at once, round after round.
		 *
		 * @param {object} [options]
		 * @param {{getPresencePortion: Function}} [options.api]
		 * @param {number} [options.ttlMs] how long what a load settled with is remembered
		 */
		constructor({ api = { getPresencePortion }, ttlMs = DEFAULT_TTL_MS } = {})
		{
			this.#api = api;
			this.#ttlMs = ttlMs;
		}

		/**
		 * @param {number} [timestamp=0]
		 * @param {Array} [entities]
		 * @return {Promise<{status: string, data: object|null, code: string|null}>}
		 */
		load(timestamp = 0, entities = null)
		{
			const key = PresenceStore.#keyOf(timestamp, entities);

			if (this.#isRemembered(key))
			{
				return Promise.resolve(this.getState());
			}

			if (this.#pending?.key === key)
			{
				return this.#pending.promise;
			}

			return this.#request(key, timestamp, entities);
		}

		/**
		 * The next load asks the server whatever is remembered; the rows stay on the screen meanwhile.
		 */
		invalidate()
		{
			this.#settledAtMs = null;
		}

		/**
		 * @return {{status: 'idle'|'loading'|'ready'|'error'|'off', data: object|null, code: string|null}}
		 */
		getState()
		{
			return { status: this.#status, data: this.#data, code: this.#code };
		}

		/**
		 * The moment past which a load of what the store settled with asks the server again, on the clock of
		 * `Date.now`; null while nothing settled is remembered.
		 *
		 * @return {?number}
		 */
		getRememberedUntilMs()
		{
			if (this.#settledAtMs === null || !SETTLED_STATUSES.has(this.#status))
			{
				return null;
			}

			return this.#settledAtMs + this.#ttlMs;
		}

		/**
		 * @param {Function} listener
		 * @return {Function} the way to stop listening
		 */
		subscribe(listener)
		{
			return listen(this.#listeners, listener);
		}

		#request(key, timestamp, entities)
		{
			this.#generation += 1;
			const generation = this.#generation;

			// A refresh of the same key keeps its rows and changes nothing until the answer: announced, it would
			// only redraw them. Another key, or one that holds no rows, starts from nothing.
			if (this.#settledKey !== key || this.#data === null)
			{
				this.#setState({ status: 'loading', data: null, code: null });
			}

			const promise = this.#api.getPresencePortion({
				timestamp,
				entities,
				tab: CARD_TAB,
				limit: VISIBLE_AVATAR_COUNT,
				withMapPoints: true,
				withIndexAge: true,
			})
				// the transport answers a refusal instead of rejecting; a rejection must not leave it loading
				.catch(() => ({ ok: false, code: PresenceErrorCode.NETWORK }))
				.then((result) => this.#accept({ generation, key, timestamp, entities }, result))
			;

			this.#pending = { key, promise };

			return promise;
		}

		#accept({ generation, key, timestamp, entities }, result)
		{
			if (generation !== this.#generation)
			{
				return this.getState();
			}

			// only the key of today moves with the clock: past the midnight the answer is about the day before
			if (PresenceStore.#keyOf(timestamp, entities) !== key)
			{
				return this.load(timestamp, entities);
			}

			this.#pending = null;
			this.#settledKey = key;
			this.#settledAtMs = Date.now() - this.#indexAgeMsOf(result);

			if (result?.ok)
			{
				this.#setState({ status: 'ready', data: result.data, code: null });

				return this.getState();
			}

			// a refusal wipes what was held: old rows under a failure would read as the state of the team
			const code = result?.code ?? PresenceErrorCode.INCOMPLETE;
			this.#setState({
				status: SILENT_ERROR_CODES.has(code) ? 'off' : 'error',
				data: null,
				code,
			});

			return this.getState();
		}

		/**
		 * `off` spares the server a request per push of the team, and no more: the team and the rights of the
		 * viewer can change under the same key.
		 */
		#isRemembered(key)
		{
			return this.#settledKey === key
				&& this.#settledAtMs !== null
				&& SETTLED_STATUSES.has(this.#status)
				&& (Date.now() - this.#settledAtMs) <= this.#ttlMs;
		}

		#setState({ status, data, code })
		{
			this.#status = status;
			this.#data = data;
			this.#code = code;

			const state = this.getState();
			this.#listeners.forEach((listener) => listener(state));
		}

		// A refusal, and an answer that tells no age it can read, are as old as the moment they came; an older one is
		// counted up to a second short of the window (see the constructor).
		#indexAgeMsOf(result)
		{
			const ageSec = result?.ok ? result.data?.indexAgeSec : null;

			if (!Number.isFinite(ageSec) || ageSec <= 0)
			{
				return 0;
			}

			return Math.min(ageSec * 1000, Math.max(this.#ttlMs - LEAST_REMEMBERED_MS, 0));
		}

		static #keyOf(timestamp, entities)
		{
			// zero is today whatever the day, so the day is the one of the phone
			const day = timestamp ? '' : localDayOf(Date.now());

			return `${timestamp}|${day}|${JSON.stringify(entities)}`;
		}
	}

	module.exports = { PresenceStore, DEFAULT_TTL_MS };
});
