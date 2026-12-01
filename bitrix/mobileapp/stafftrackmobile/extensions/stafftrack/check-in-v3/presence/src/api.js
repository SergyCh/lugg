/**
 * @module stafftrack/check-in-v3/presence/src/api
 */
jn.define('stafftrack/check-in-v3/presence/src/api', (require, exports, module) => {
	const { Type } = require('type');
	const { RunActionExecutor } = require('rest/run-action-executor');

	const PRESENCE_LIST_ACTION = 'stafftrackmobile.v2.CheckIn.Presence.getList';

	/**
	 * Why a portion of the list did not come: the codes of `presence.list.v2`, and NETWORK for a request that got no
	 * answer at all.
	 *
	 * @type {{
	 *     NETWORK: string,
	 *     INCOMPLETE: string,
	 *     BAD_CURSOR: string,
	 *     UNAVAILABLE: string,
	 *     NOT_APPLICABLE: string,
	 *     TEAM_TOO_LARGE: string,
	 * }}
	 */
	const PresenceErrorCode = Object.freeze({
		NETWORK: 'NETWORK',
		INCOMPLETE: 'PRESENCE_INCOMPLETE',
		BAD_CURSOR: 'PRESENCE_BAD_CURSOR',
		UNAVAILABLE: 'PRESENCE_UNAVAILABLE',
		NOT_APPLICABLE: 'PRESENCE_NOT_APPLICABLE',
		TEAM_TOO_LARGE: 'PRESENCE_TEAM_TOO_LARGE',
	});

	const DATE_KINDS = new Set(['past', 'today', 'future']);
	const ROW_STATES = new Set(['working_no_checkins', 'working_with_checkins', 'finished', 'not_started']);

	// The server keeps the index of the team it cuts the portion from for less than a minute (SDD-backend, «Контракт»).
	const INDEX_AGE_LIMIT_SEC = 60;

	/**
	 * One portion of one tab of the presence of the team on one date (`presence.list.v2`): the rows of the tab
	 * after the cursor, and the number of people in every tab of the date.
	 *
	 * Only what is given is sent: with no tab the server takes the default tab of the date, with no cursor it
	 * starts the tab from the top. Never cached: the store of the card keeps its answer for sixty seconds at most and
	 * the sheet asks on every opening, and a cached portion would show a day that has moved on.
	 *
	 * @param {object} [params]
	 * @param {number} [params.timestamp=0] moment of the date being asked about, zero for today
	 * @param {?Array} [params.entities=null] selector of the composition, the one the map is asked with
	 * @param {?string} [params.tab=null] code of the tab
	 * @param {string} [params.query=''] search over the whole tab
	 * @param {?string} [params.cursor=null] `nextCursor` of the portion before
	 * @param {number} [params.limit=30] how many rows the portion brings at most
	 * @param {boolean} [params.withMapPoints=false] whether to count the people the map draws, which only the
	 *     card needs
	 * @param {boolean} [params.withIndexAge=false] whether to tell how old the index the portion is cut from is,
	 *     which only the card counts the window of its answer from
	 * @return {Promise<{ok: true, data: object} | {ok: false, code: string}>}
	 */
	function getPresencePortion({
		timestamp = 0,
		entities = null,
		tab = null,
		query = '',
		cursor = null,
		limit = 30,
		withMapPoints = false,
		withIndexAge = false,
	} = {})
	{
		const params = { timestamp, limit };
		if (Type.isArray(entities))
		{
			params.entities = entities;
		}

		if (Type.isStringFilled(tab))
		{
			params.tab = tab;
		}

		if (Type.isStringFilled(query))
		{
			params.query = query;
		}

		if (Type.isStringFilled(cursor))
		{
			params.cursor = cursor;
		}

		const isMapCounted = withMapPoints === true;
		if (isMapCounted)
		{
			params.withMapPoints = true;
		}

		const isAgeAsked = withIndexAge === true;
		if (isAgeAsked)
		{
			params.withIndexAge = true;
		}

		return askList(params, (data) => isWholePortion(data, isMapCounted, isAgeAsked));
	}

	/**
	 * The empty cache id keeps the executor from writing the team to the storage of the application, which
	 * outlives the account that asked.
	 *
	 * @param {object} params
	 * @param {function(*): boolean} isWhole
	 * @return {Promise<{ok: true, data: object} | {ok: false, code: string}>}
	 */
	function askList(params, isWhole)
	{
		return new Promise((resolve) => {
			void new RunActionExecutor(PRESENCE_LIST_ACTION, params)
				.setCacheId('')
				.setHandler((response) => {
					resolve(readAnswer(response, isWhole));
				})
				.call()
				// a request that never reaches the server rejects without calling the handler
				.catch(() => resolve({ ok: false, code: PresenceErrorCode.NETWORK }))
			;
		});
	}

	/**
	 * @param {object|null} response
	 * @param {function(*): boolean} isWhole
	 * @return {{ok: true, data: object} | {ok: false, code: string}}
	 */
	function readAnswer(response, isWhole)
	{
		if (response?.status === 'success' && isWhole(response.data))
		{
			return { ok: true, data: response.data };
		}

		return { ok: false, code: firstErrorCode(response) };
	}

	/**
	 * A portion is drawn whole or not at all: a missing field would reach the screen as an empty tab, a silent
	 * zero or the end of the list. The fields of a row beyond its employee and its state are the business of the
	 * row, and they go as they came. The number of the map is null where the server could not count it: unknown,
	 * which is not an empty map. A server before the age of the index tells none, and its portion goes on without it.
	 *
	 * @param {*} data
	 * @param {boolean} isMapCounted whether the number of the people on the map was asked for
	 * @param {boolean} isAgeAsked whether the age of the index was asked for
	 * @return {boolean}
	 */
	function isWholePortion(data, isMapCounted, isAgeAsked)
	{
		if (!Type.isPlainObject(data))
		{
			return false;
		}

		const isHeadWhole = Type.isStringFilled(data.date)
			&& DATE_KINDS.has(data.dateKind)
			&& Type.isNumber(data.serverNow)
			&& Type.isStringFilled(data.tab)
			&& Type.isArray(data.users)
			&& (data.nextCursor === null || Type.isStringFilled(data.nextCursor))
			&& (!isMapCounted || data.mapPointsCount === null || Type.isNumber(data.mapPointsCount))
			&& (!isAgeAsked || data.indexAgeSec === undefined || isIndexAge(data.indexAgeSec));

		return isHeadWhole
			&& Type.isArray(data.tabs)
			&& data.tabs.every((tab) => isWholeTab(tab))
			&& Type.isArray(data.items)
			&& data.items.every((item) => isWholeRow(item))
		;
	}

	/**
	 * @param {*} tab
	 * @return {boolean}
	 */
	function isWholeTab(tab)
	{
		return Type.isPlainObject(tab) && Type.isStringFilled(tab.code) && Type.isNumber(tab.count);
	}

	/**
	 * @param {*} item
	 * @return {boolean}
	 */
	function isWholeRow(item)
	{
		return Type.isPlainObject(item) && Type.isNumber(item.userId) && ROW_STATES.has(item.state);
	}

	/**
	 * Taken at its word, an age below zero would keep the answer on the card past the minute, and one of a minute or
	 * more would have the card asked again at once.
	 *
	 * @param {*} ageSec
	 * @return {boolean}
	 */
	function isIndexAge(ageSec)
	{
		return Number.isInteger(ageSec) && ageSec >= 0 && ageSec < INDEX_AGE_LIMIT_SEC;
	}

	/**
	 * @param {object|null} response
	 * @return {string}
	 */
	function firstErrorCode(response)
	{
		const code = response?.errors?.[0]?.code;

		return Type.isStringFilled(code) ? code : PresenceErrorCode.INCOMPLETE;
	}

	module.exports = { getPresencePortion, PresenceErrorCode };
});
