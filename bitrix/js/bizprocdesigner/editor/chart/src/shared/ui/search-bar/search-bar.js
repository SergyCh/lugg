import { SearchBar as DiagramSearchBar } from 'ui.block-diagram';
import { normalizeSearchText } from 'bizprocdesigner.lib.search';
import { useLoc } from '../../composables';
import type { Block } from '../../types';

// @vue/component
export const SearchBar = {
	name: 'SearchBar',
	components: {
		DiagramSearchBar,
	},
	setup(): {...}
	{
		const { getMessage } = useLoc();

		// `ui.block-diagram` runs the predicate once per block and hands it the raw query every time.
		// The query is prepared once per query rather than once per block: the pass over the canvas
		// compares a ready needle, as the search contract of the module requires.
		let preparedQuery = null;
		let needle = '';

		function searchCallback(block: Block, text: string): boolean
		{
			if (text !== preparedQuery)
			{
				preparedQuery = text;
				needle = normalizeSearchText(text);
			}

			return normalizeSearchText(block.node.title).includes(needle);
		}

		return {
			getMessage,
			searchCallback,
		};
	},
	template: `
		<DiagramSearchBar
			:searchResultTitle="getMessage('BIZPROCDESIGNER_EDITOR_SEARCH_RESULTS')"
			:placeholder="getMessage('BIZPROCDESIGNER_EDITOR_SEARCH_PLACEHOLDER')"
			:searchCallback="searchCallback"
		/>
	`,
};
