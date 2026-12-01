/**
 * @module stafftrack/check-in-v3/presence/src/presence-list-store
 */
jn.define('stafftrack/check-in-v3/presence/src/presence-list-store', (require, exports, module) => {
	const { getPresencePortion, PresenceErrorCode } = require('stafftrack/check-in-v3/presence/src/api');

	const DEFAULT_PORTION_LIMIT = 30;
	// How long the typing rests before the query goes to the server.
	const DEFAULT_QUERY_DELAY_MS = 300;
	// The search looks from three characters on, as the searches of the platform do (`layout/ui/search-bar`,
	// `layout/ui/stateful-list`), and the owner of the product decided so for this list on 30.09: a shorter query is no
	// query at all. Nothing goes to the server for it, and the list, the tabs and their numbers stay as without one.
	const MIN_QUERY_LENGTH = 3;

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

	/**
	 * The rows of a portion after the rows held, each employee once: the cursor is a key of the order, and an
	 * employee renamed between two portions comes again after it.
	 *
	 * @param {object[]} held
	 * @param {object[]} portion
	 * @return {object[]}
	 */
	const appendUnseen = (held, portion) => {
		const seen = new Set(held.map((item) => item.userId));
		const unseen = portion.filter((item) => {
			if (seen.has(item.userId))
			{
				return false;
			}

			seen.add(item.userId);

			return true;
		});

		return [...held, ...unseen];
	};

	/**
	 * The employees of the rows added, each as the portion that brought his row sent him.
	 *
	 * @param {Map<number, object>} usersById
	 * @param {object[]} addedItems
	 * @param {object[]} users
	 * @return {Map<number, object>}
	 */
	const withUsersOf = (usersById, addedItems, users) => {
		const added = new Set(addedItems.map((item) => Number(item.userId)));
		const next = new Map(usersById);
		users.forEach((user) => {
			const id = Number(user?.id);
			if (added.has(id))
			{
				next.set(id, user);
			}
		});

		return next;
	};

	/**
	 * The list of the sheet: one tab of one date and composition under one query (the key), portion by portion
	 * in the order of the server.
	 *
	 * Another tab or query starts the list over from its first portion, and the answer of a key nobody asks about
	 * any more is dropped by its generation. The query is the text of the search trimmed, and none while it is shorter
	 * than three characters (`queryOf`). A failed first portion leaves no rows; a failed next one leaves the
	 * rows and the cursor, and the retry asks for the portion that failed - but for a cursor the server refused,
	 * which it would refuse again: that retry starts the tab over. A next portion of another date, today past the
	 * midnight of the phone, does not go under the rows of the date before either: the tab starts over from the
	 * first portion of the new date, and the tabs of the date before go with its rows. Nothing outlives an opening:
	 * there is no cache and no window, and the sheet opened anew asks the server on the default tab of the date.
	 */
	class PresenceListStore
	{
		#api;
		#limit;
		#queryDelayMs;
		#listeners = new Set();
		#state = PresenceListStore.#initialState();
		// the tab stays null until an answer names the default one of the date
		#key = { timestamp: 0, entities: null, tab: null, query: '' };
		#generation = 0;
		#typedQuery = null;
		#queryTimer = null;

		/**
		 * @param {object} [options]
		 * @param {{getPresencePortion: Function}} [options.api]
		 * @param {number} [options.limit] how many rows a portion brings at most
		 * @param {number} [options.queryDelayMs]
		 */
		constructor({
			api = { getPresencePortion },
			limit = DEFAULT_PORTION_LIMIT,
			queryDelayMs = DEFAULT_QUERY_DELAY_MS,
		} = {})
		{
			this.#api = api;
			this.#limit = limit;
			this.#queryDelayMs = queryDelayMs;
		}

		/**
		 * @param {number} [timestamp=0] moment of the date being asked about, zero for today
		 * @param {?Array} [entities=null] the composition the selector of the screen narrowed the map to
		 */
		open(timestamp = 0, entities = null)
		{
			this.#dropTypedQuery();
			this.#key = { timestamp, entities, tab: null, query: '' };
			this.#askFirstPortion({ date: null, dateKind: null, serverNow: null, tabs: [] });
		}

		/**
		 * @param {string} code
		 */
		selectTab(code)
		{
			const query = this.#typedQuery ?? this.#key.query;
			this.#dropTypedQuery();
			this.#key = { ...this.#key, tab: code, query };
			this.#askFirstPortion();
		}

		/**
		 * @param {string} text what the search field holds
		 */
		search(text)
		{
			this.#dropTypedQuery();
			this.#typedQuery = PresenceListStore.queryOf(text);
			this.#queryTimer = setTimeout(() => {
				const query = this.#typedQuery;
				this.#dropTypedQuery();
				if (query !== this.#key.query)
				{
					this.#key = { ...this.#key, query };
					this.#askFirstPortion();
				}
			}, this.#queryDelayMs);
		}

		loadMore()
		{
			const { status, nextCursor, nextStatus } = this.#state;
			if (status === 'ready' && nextCursor !== null && nextStatus === 'idle')
			{
				this.#askNextPortion();
			}
		}

		retry()
		{
			const { status, code, nextStatus } = this.#state;
			const isNextFailed = status === 'ready' && nextStatus === 'error';
			if (status === 'error' || (isNextFailed && code === PresenceErrorCode.BAD_CURSOR))
			{
				this.#askFirstPortion();
			}
			else if (isNextFailed)
			{
				this.#askNextPortion();
			}
		}

		/**
		 * Lets the sheet go: a query typed and not yet asked is not asked, an answer on its way is dropped, and nobody
		 * is told anything more.
		 */
		destroy()
		{
			this.#dropTypedQuery();
			this.#generation += 1;
			this.#listeners.clear();
		}

		/**
		 * @return {{
		 *     status: 'idle'|'loading'|'ready'|'error'|'off',
		 *     code: string|null,
		 *     date: string|null,
		 *     dateKind: string|null,
		 *     serverNow: number|null,
		 *     tab: string|null,
		 *     tabs: Array<{code: string, count: number}>,
		 *     items: object[],
		 *     usersById: Map<number, object>,
		 *     nextCursor: string|null,
		 *     nextStatus: 'idle'|'loading'|'error',
		 * }}
		 */
		getState()
		{
			return this.#state;
		}

		/**
		 * @param {Function} listener
		 * @return {Function} the way to stop listening
		 */
		subscribe(listener)
		{
			this.#listeners.add(listener);

			return () => {
				this.#listeners.delete(listener);
			};
		}

		/**
		 * The query the text of the search field stands for: the text trimmed, and no query at all while it is shorter
		 * than a query is looked for from.
		 *
		 * @param {?string} text
		 * @return {string}
		 */
		static queryOf(text)
		{
			const query = String(text ?? '').trim();

			return query.length >= MIN_QUERY_LENGTH ? query : '';
		}

		/**
		 * @param {object} [reset] what else the list forgets: a new opening its date, a new date its tabs
		 */
		#askFirstPortion(reset = {})
		{
			this.#generation += 1;
			const generation = this.#generation;

			this.#setState({
				...reset,
				status: 'loading',
				code: null,
				tab: this.#key.tab,
				items: [],
				usersById: new Map(),
				nextCursor: null,
				nextStatus: 'idle',
			});

			void this.#ask(null).then((result) => {
				if (generation === this.#generation)
				{
					this.#acceptFirstPortion(result);
				}
			});
		}

		#acceptFirstPortion(result)
		{
			if (!result?.ok)
			{
				const code = result?.code ?? PresenceErrorCode.INCOMPLETE;
				this.#setState({ status: SILENT_ERROR_CODES.has(code) ? 'off' : 'error', code });

				return;
			}

			const { date, dateKind, serverNow, tab, tabs, items, users, nextCursor } = result.data;
			const shown = appendUnseen([], items);
			this.#key = { ...this.#key, tab };
			this.#setState({
				status: 'ready',
				date,
				dateKind,
				serverNow,
				tab,
				tabs,
				items: shown,
				usersById: withUsersOf(new Map(), shown, users),
				nextCursor,
			});
		}

		#askNextPortion()
		{
			const generation = this.#generation;
			this.#setState({ nextStatus: 'loading', code: null });

			void this.#ask(this.#state.nextCursor).then((result) => {
				if (generation === this.#generation)
				{
					this.#acceptNextPortion(result);
				}
			});
		}

		#acceptNextPortion(result)
		{
			if (!result?.ok)
			{
				this.#setState({ nextStatus: 'error', code: result?.code ?? PresenceErrorCode.INCOMPLETE });

				return;
			}

			const { date, tabs, items, users, nextCursor } = result.data;
			if (date !== this.#state.date)
			{
				// the numbers of the tabs are of the date before: the new date names its own tabs
				this.#askFirstPortion({ tabs: [] });

				return;
			}

			const held = this.#state.items;
			const shown = appendUnseen(held, items);
			this.#setState({
				tabs,
				items: shown,
				usersById: withUsersOf(this.#state.usersById, shown.slice(held.length), users),
				nextCursor,
				nextStatus: 'idle',
			});
		}

		/**
		 * @param {?string} cursor
		 * @return {Promise<{ok: true, data: object} | {ok: false, code: string}>}
		 */
		#ask(cursor)
		{
			const { timestamp, entities, tab, query } = this.#key;

			return this.#api.getPresencePortion({ timestamp, entities, tab, query, cursor, limit: this.#limit })
				// the transport answers a refusal instead of rejecting; a rejection must not leave it loading
				.catch(() => ({ ok: false, code: PresenceErrorCode.NETWORK }))
			;
		}

		#dropTypedQuery()
		{
			clearTimeout(this.#queryTimer);
			this.#queryTimer = null;
			this.#typedQuery = null;
		}

		#setState(patch)
		{
			this.#state = { ...this.#state, ...patch };

			const state = this.#state;
			this.#listeners.forEach((listener) => listener(state));
		}

		static #initialState()
		{
			return {
				status: 'idle',
				code: null,
				date: null,
				dateKind: null,
				serverNow: null,
				tab: null,
				tabs: [],
				items: [],
				usersById: new Map(),
				nextCursor: null,
				nextStatus: 'idle',
			};
		}
	}

	module.exports = { PresenceListStore };
});
