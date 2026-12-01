import { Dom, Loc } from 'main.core';
import { Input } from 'ui.system.input';

import { type EmployeeSearchResult, type Office } from '../../lib/api/office-api';
import { MIN_QUERY_LENGTH, normalizeQuery } from '../../lib/search/office-matcher';
import { resolveSearch, type SearchView } from '../../lib/search/search-resolver';

const INPUT_TEST_ID = 'stafftrack-offices-search-input';
const INPUT_DEBOUNCE_MS = 300;

export type OfficeSearchOptions = {
	container: HTMLElement,
	getOffices: () => Promise<Office[] | null>,
	searchEmployees: (query: string) => Promise<EmployeeSearchResult | null>,
	onView: (view: SearchView) => void,
};

export class OfficeSearch
{
	#options: OfficeSearchOptions;
	#input: Input;
	#element: HTMLElement;
	#timerId: ReturnType<typeof setTimeout> | null = null;
	#requestId: number = 0;

	constructor(options: OfficeSearchOptions)
	{
		this.#options = options;
		this.#input = new Input({
			withSearch: true,
			withClear: false,
			placeholder: Loc.getMessage('STAFFTRACK_OFFICES_SEARCH_PLACEHOLDER') ?? '',
			dataTestId: INPUT_TEST_ID,
			onInput: this.#handleInput,
			onClear: this.#handleClear,
		});
		this.#element = this.#input.render();

		Dom.append(this.#element, options.container);
	}

	getInputElement(): HTMLElement
	{
		return this.#element;
	}

	reset(): void
	{
		this.#cancelPending();
		this.#input.setValue('');
		this.#input.setWithClear(false);
	}

	destroy(): void
	{
		this.#cancelPending();
		this.#input.destroy();
		Dom.remove(this.#element);
	}

	#handleInput = (): void => {
		const value = this.#input.getValue();
		const query = normalizeQuery(value);

		this.#input.setWithClear(value !== '');

		this.#cancelPending();

		if (query.length < MIN_QUERY_LENGTH)
		{
			this.#options.onView({ kind: 'all' });

			return;
		}

		const requestId = this.#requestId;

		this.#timerId = setTimeout(() => {
			this.#timerId = null;
			void this.#search(query, requestId);
		}, INPUT_DEBOUNCE_MS);
	};

	#handleClear = (): void => {
		this.#input.setWithClear(false);
		this.#cancelPending();
		this.#options.onView({ kind: 'all' });
	};

	#cancelPending(): void
	{
		this.#requestId += 1;

		if (this.#timerId !== null)
		{
			clearTimeout(this.#timerId);
			this.#timerId = null;
		}
	}

	async #search(query: string, requestId: number): Promise<void>
	{
		const [offices, employees] = await Promise.all([
			this.#options.getOffices(),
			this.#options.searchEmployees(query),
		]);

		if (requestId !== this.#requestId)
		{
			return;
		}

		this.#options.onView(resolveSearch(offices ?? [], query, employees));
	}
}
