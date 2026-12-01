/**
 * @module stafftrack/layout/check-in-v3/tabs/offices/content/src/search
 */
jn.define('stafftrack/layout/check-in-v3/tabs/offices/content/src/search', (require, exports, module) => {
	const { SearchLayout } = require('layout/ui/search-bar');
	const { Loc } = require('loc');
	const {
		MIN_QUERY_LENGTH,
		normalizeQuery,
		resolveSearch,
	} = require('stafftrack/layout/check-in-v3/tabs/offices/content/src/search-resolver');

	const SEARCH_LAYOUT_ID = 'stafftrack_check_in_offices_search';
	const INPUT_DEBOUNCE_MS = 300;
	const ALL_VIEW = Object.freeze({ kind: 'all' });

	class OfficeSearch
	{
		#getOffices;
		#searchEmployees;
		#onView;
		#onInput;
		#onButtonChange;
		#isButtonAccent = false;
		#searchLayout;
		#timerId = null;
		#requestId = 0;
		#isSearchApplied = false;

		/**
		 * @param {{
		 *     layout: object,
		 *     getOffices: function(): Promise<?object[]>,
		 *     searchEmployees: function(string): Promise<?object>,
		 *     onView: function(object): void,
		 *     onInput?: function(): void,
		 *     onButtonChange?: function(): void,
		 * }} options
		 */
		constructor({ layout, getOffices, searchEmployees, onView, onInput = () => {}, onButtonChange = () => {} })
		{
			this.#getOffices = getOffices;
			this.#searchEmployees = searchEmployees;
			this.#onView = onView;
			this.#onInput = onInput;
			this.#onButtonChange = onButtonChange;

			this.#searchLayout = new SearchLayout({
				id: SEARCH_LAYOUT_ID,
				layout,
				disablePresets: true,
				onCancel: () => this.#handleCancel(),
			});

			const nativeSearch = layout.search;
			nativeSearch.placeholder = Loc.getMessage('M_STAFFTRACK_CHECKIN_OFFICES_SEARCH_PLACEHOLDER');
			nativeSearch.on('textChanged', ({ text = '' } = {}) => this.#handleText(text));
		}

		getSearchButton()
		{
			const button = this.#searchLayout.getSearchButton();
			this.#isButtonAccent = Boolean(button.accent);

			return button;
		}

		close()
		{
			this.#cancelPending();
			this.#searchLayout.close();
		}

		#handleText(text)
		{
			const query = normalizeQuery(text);

			this.#cancelPending();
			this.#onInput();
			this.#syncButton();

			if (query.length < MIN_QUERY_LENGTH)
			{
				this.#showAll();

				return;
			}

			const requestId = this.#requestId;
			this.#timerId = setTimeout(() => {
				this.#timerId = null;
				void this.#search(query, requestId);
			}, INPUT_DEBOUNCE_MS);
		}

		#handleCancel()
		{
			this.#cancelPending();
			this.#syncButton();
			this.#showAll();
		}

		#syncButton()
		{
			if (this.#searchLayout.hasChanges() !== this.#isButtonAccent)
			{
				this.#onButtonChange();
			}
		}

		#showAll()
		{
			if (!this.#isSearchApplied)
			{
				return;
			}

			this.#isSearchApplied = false;
			this.#onView(ALL_VIEW);
		}

		#cancelPending()
		{
			this.#requestId += 1;

			if (this.#timerId !== null)
			{
				clearTimeout(this.#timerId);
				this.#timerId = null;
			}
		}

		async #search(query, requestId)
		{
			const [offices, employees] = await Promise.all([
				this.#getOffices(),
				this.#searchEmployees(query),
			]);

			if (requestId !== this.#requestId)
			{
				return;
			}

			const view = resolveSearch(offices ?? [], query, employees);
			if (view.kind !== 'unchanged')
			{
				this.#isSearchApplied = true;
			}

			this.#onView(view);
		}
	}

	module.exports = { OfficeSearch };
});
