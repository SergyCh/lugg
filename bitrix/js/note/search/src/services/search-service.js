import { ajax, Type } from 'main.core';
import { normalizeLevel, normalizeSection, normalizePreloadedLevels } from 'note.ui.document-list';

// Sections of the search results and the content of one level.
const ACTION_SECTIONS = 'note.infrastructure.SearchController.sections';
const ACTION_LEVEL = 'note.infrastructure.SearchController.level';
const ACTION_LEVELS = 'note.infrastructure.SearchController.levels';

// The cursor of the search carries an offset and nothing else: anything else is not its cursor.
function normalizeSearchCursor(cursor: mixed): ?Object
{
	const offset = Number(cursor?.offset) || 0;

	return offset > 0 ? { offset } : null;
}

type ApiClient = {
	run(action: string, data?: Object, options?: Object): Promise<mixed>,
};

export class SearchService
{
	// Knowledge bases the query was found in, with the counters of the findings.
	// The bases arrive a page at a time, taken by their place in the ranking: relevance has no key to
	// run a keyset on, so the answer says how far it got and that offset comes back with the request
	// for the page after it.
	// `limit` is not a count of bases: it sizes the page of findings preloaded inside the first
	// sections, and it has to be the size the surface asks the next pages with, or the list starts
	// with a page no cursor of it matches.
	async sections(
		query: string,
		limit: number = 50,
		cursor: ?Object = null,
	): Promise<{
		sections: Array<Object>,
		hasMoreSections: boolean,
		nextSectionCursor: ?Object,
		levels: Object,
	}>
	{
		try
		{
			const data = { query, limit };
			if (cursor !== null)
			{
				data.cursor = cursor;
			}

			const response = await ajax.runAction(ACTION_SECTIONS, { data });
			const raw = response?.data?.sections;

			return {
				sections: (Array.isArray(raw) ? raw : []).map((section) => normalizeSection(section)),
				hasMoreSections: response?.data?.hasMoreSections === true,
				nextSectionCursor: response?.data?.nextSectionCursor ?? null,
				// First page of the sections the reader lands on, shipped with the list itself.
				levels: normalizePreloadedLevels(response?.data?.levels),
			};
		}
		catch (error)
		{
			throw new Error(this.#extractErrorMessage(error));
		}
	}

	// A page of findings inside one section. The cursor of the search is a shape of its own,
	// `{offset}`: ranking gives no keyset to page by - a finding has no date the order follows - so
	// the next page is asked for by its distance from the beginning.
	async level(
		{ query = '', collectionId = null, cursor = null, limit = 50 }: {
			query?: string, collectionId?: ?number, cursor?: ?Object, limit?: number,
		} = {},
	): Promise<Object>
	{
		try
		{
			const response = await ajax.runAction(ACTION_LEVEL, {
				data: {
					query,
					collectionId,
					cursor: normalizeSearchCursor(cursor),
					limit,
				},
			});

			return normalizeLevel(response?.data);
		}
		catch (error)
		{
			throw new Error(this.#extractErrorMessage(error));
		}
	}

	/**
	 * First pages of several sections of the findings at once - the ones the reader scrolled to,
	 * past those whose content travelled with the list. The map comes in the shape the section list
	 * carries it, so both are read by the same parser.
	 *
	 * The query goes along: a section of the findings means nothing without the question it answers.
	 * A section the answer does not name is one the reader may not see, or one past the bound of the
	 * batch - not a failure: the surface reads such a section on its own.
	 */
	async levels(
		{ query = '', collectionIds = [], limit = 50 }: {
			query?: string, collectionIds?: Array<number>, limit?: number,
		} = {},
	): Promise<Object>
	{
		try
		{
			const response = await ajax.runAction(ACTION_LEVELS, {
				data: { query, collectionIds, limit },
			});

			return normalizePreloadedLevels(response?.data?.levels);
		}
		catch (error)
		{
			throw new Error(this.#extractErrorMessage(error));
		}
	}

	#extractErrorMessage(error: mixed): string
	{
		if (Type.isPlainObject(error))
		{
			const firstError = error?.errors?.[0]?.message;
			if (Type.isStringFilled(firstError))
			{
				return firstError;
			}
			if (Type.isStringFilled(error.message))
			{
				return error.message;
			}
		}

		return 'Search request failed';
	}
}
