import { type AddressSource } from '../../infrastructure/service/address-source/address-source';
import { OsmAddressSource } from '../../infrastructure/service/address-source/osm-address-source';
import { type OsmSource, type Suggestion } from '../../infrastructure/service/address-source/types';
import { type MapPoint } from '../../model/office-form/types';

export const ADDRESS_MAX_LENGTH = 500;

const SUGGEST_MIN_LENGTH = 4;
const SUGGEST_DELAY_MS = 300;
const RESOLVE_POINT_DELAY_MS = 700;

export type AddressLookupHandlers = {
	onSuggestions(suggestions: Suggestion[]): void,
	// The text the source gave for the point: the pair becomes the reference of the field
	onSourceText(text: string, point: MapPoint): void,
	onResolvePendingChange(isPending: boolean): void,
};

type SuggestRequest = {
	query: string,
	seq: number,
};

export type { AddressSource, Suggestion };

export function createOsmAddressSource(source: OsmSource): AddressSource
{
	return new OsmAddressSource(source);
}

function truncateAddress(text: string): string
{
	return text.slice(0, ADDRESS_MAX_LENGTH);
}

export class AddressLookup
{
	#source: AddressSource;
	#handlers: AddressLookupHandlers;

	#suggestTimer: ReturnType<typeof setTimeout> | null = null;
	#suggestSeq: number = 0;
	#isSuggesting: boolean = false;
	#queuedRequest: SuggestRequest | null = null;

	#resolveTimer: ReturnType<typeof setTimeout> | null = null;
	#resolveSeq: number = 0;
	#isResolvePending: boolean = false;

	constructor(source: AddressSource, handlers: AddressLookupHandlers)
	{
		this.#source = source;
		this.#handlers = handlers;
	}

	// Typing by the user only: a programmatic text must not come here
	inputQuery(query: string): void
	{
		this.#stopResolve();
		this.#cancelSuggest();

		if (query.trim().length < SUGGEST_MIN_LENGTH)
		{
			this.#handlers.onSuggestions([]);

			return;
		}

		const request = { query, seq: this.#suggestSeq };
		this.#suggestTimer = setTimeout(() => {
			this.#suggestTimer = null;
			void this.#runSuggest(request);
		}, SUGGEST_DELAY_MS);
	}

	pickSuggestion(suggestion: Suggestion): void
	{
		this.#stopResolve();
		this.#cancelSuggest();
		this.#handlers.onSourceText(truncateAddress(suggestion.text), suggestion.point);
	}

	pickMapPoint(point: MapPoint): void
	{
		this.#cancelResolve();

		const seq = this.#resolveSeq;
		this.#setResolvePending(true);
		this.#resolveTimer = setTimeout(() => {
			this.#resolveTimer = null;
			void this.#resolvePoint(point, seq);
		}, RESOLVE_POINT_DELAY_MS);
	}

	// The value of the field was replaced from outside: nothing awaited may overwrite it
	reset(): void
	{
		this.#stopResolve();
		this.#cancelSuggest();
		this.#queuedRequest = null;
	}

	destroy(): void
	{
		this.#cancelResolve();
		this.#cancelSuggest();
		this.#queuedRequest = null;
	}

	async #runSuggest(request: SuggestRequest): Promise<void>
	{
		if (this.#isSuggesting)
		{
			this.#queuedRequest = request;

			return;
		}

		this.#isSuggesting = true;
		const suggestions = await this.#source.suggest(request.query);
		this.#isSuggesting = false;

		if (request.seq === this.#suggestSeq)
		{
			this.#handlers.onSuggestions(suggestions);
		}

		const queued = this.#queuedRequest;
		this.#queuedRequest = null;
		if (queued !== null && queued.seq === this.#suggestSeq)
		{
			await this.#runSuggest(queued);
		}
	}

	async #resolvePoint(point: MapPoint, seq: number): Promise<void>
	{
		const text = await this.#source.resolvePoint(point);
		if (seq !== this.#resolveSeq)
		{
			return;
		}

		this.#setResolvePending(false);
		if (text !== null)
		{
			this.#handlers.onSourceText(truncateAddress(text), point);
		}
	}

	#cancelSuggest(): void
	{
		clearTimeout(this.#suggestTimer ?? undefined);
		this.#suggestTimer = null;
		this.#suggestSeq += 1;
	}

	#cancelResolve(): void
	{
		clearTimeout(this.#resolveTimer ?? undefined);
		this.#resolveTimer = null;
		this.#resolveSeq += 1;
	}

	#stopResolve(): void
	{
		this.#cancelResolve();
		this.#setResolvePending(false);
	}

	#setResolvePending(isPending: boolean): void
	{
		if (this.#isResolvePending !== isPending)
		{
			this.#isResolvePending = isPending;
			this.#handlers.onResolvePendingChange(isPending);
		}
	}
}
