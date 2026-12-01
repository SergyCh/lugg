import { Loc, Type } from 'main.core';
import 'ui.notification';
import { NoteAnalytics } from 'note.analytics';
import { DocumentList, createLevelLoader } from 'note.ui.document-list';
import { notifyError } from 'note.ui.notify';
import { SearchService } from './services/search-service';
import { syncIMEModel } from './utils/sync-ime-model';

// A page of findings inside one section. Short on purpose: a section of the search is a handful of
// hits under a header, and the price of reading one is bytes of documents - every row carries the
// indexed text the snippet is cut out of. A short page is what lets the whole page of sections be
// asked about at once instead of a request per screenful of scrolling.
const PAGE_SIZE = 10;
// How many sections one batch of levels names here: the page of sections whole, so scrolling
// through the findings of a query costs one request and not one per base the reader passes.
const SEARCH_BATCH_SECTIONS = 50;
const MIN_QUERY_LENGTH = 3;
const DEBOUNCE_MS = 400;

export const NoteSearchPageComponent = {
	name: 'NoteSearchPage',
	components: {
		DocumentList,
	},
	props: {
		query: {
			type: String,
			default: '',
		},
	},
	emits: ['open', 'update-query'],
	data()
	{
		// The levels of the search are the sections themselves: inside a section there is no tree,
		// the structure of a finding is carried by its path.
		const tree = createLevelLoader({
			load: ({ collectionId, cursor, limit }) => this.service.level({
				query: this.trimmedQuery,
				collectionId,
				cursor,
				limit,
			}),
			// A screenful of sections in one request. The query goes along - a section of the
			// findings means nothing without the question it answers - and it is read at the moment
			// the request goes out, so a batch queued for the previous query cannot come back as an
			// answer about this one.
			loadMany: ({ collectionIds, limit }) => this.service.levels({
				query: this.trimmedQuery,
				collectionIds,
				limit,
			}),
			maxBatch: SEARCH_BATCH_SECTIONS,
			limit: PAGE_SIZE,
			onError: (error) => this.showErrorToast(error?.message || ''),
		});

		return {
			inputQuery: this.query || '',
			sections: [],
			// The bases the query hits are read a page at a time, by their place in the ranking.
			hasMoreSections: false,
			sectionCursor: null,
			sectionsLoading: false,
			// The last page of sections came back with a failure: automatic paging stops until the
			// reader asks again, or every re-render walks the page into the same failing request.
			sectionsLoadFailed: false,
			tree,
			loading: false,
			hasError: false,
			requestId: 0,
			analyticsClickTracked: false,
		};
	},
	computed: {
		trimmedQuery(): string
		{
			return (this.query || '').trim();
		},
		isTooShort(): boolean
		{
			return this.trimmedQuery.length > 0 && this.trimmedQuery.length < MIN_QUERY_LENGTH;
		},
		placeholderText(): string
		{
			return Loc.getMessage('NOTE_SEARCH_PAGE_PLACEHOLDER') || '';
		},
		tooShortMessage(): string
		{
			return Loc.getMessage('NOTE_SEARCH_QUERY_TOO_SHORT') || '';
		},
	},
	watch: {
		query(value): void
		{
			this.inputQuery = value || '';
		},
		trimmedQuery(): void
		{
			void this.runSearch();
		},
	},
	created()
	{
		this.service = new SearchService();
		this.debounceTimer = null;
		void this.runSearch();
	},
	beforeUnmount()
	{
		clearTimeout(this.debounceTimer);
	},
	methods: {
		onInput(event): void
		{
			syncIMEModel(this, 'inputQuery', event);
			clearTimeout(this.debounceTimer);
			this.debounceTimer = setTimeout(() => {
				this.$emit('update-query', this.inputQuery.trim());
			}, DEBOUNCE_MS);
		},
		onKeydown(event): void
		{
			if (event.key === 'Enter')
			{
				clearTimeout(this.debounceTimer);
				this.$emit('update-query', this.inputQuery.trim());
			}
		},
		onSearchClick(): void
		{
			// Deliberate pointer click into the search field. mousedown never fires from the
			// initial autofocus or from a tab-switch refocus, so no false/duplicate events.
			if (!this.analyticsClickTracked)
			{
				NoteAnalytics.searchClicked(true);
				this.analyticsClickTracked = true;
			}
		},
		onBlur(): void
		{
			// Re-arm click_search so a click after leaving the field counts again.
			this.analyticsClickTracked = false;
		},
		// A new query resets the results outright: a cursor of the previous query says nothing
		// about the new one.
		async runSearch(): Promise<void>
		{
			const currentRequestId = ++this.requestId;
			this.sections = [];
			this.hasMoreSections = false;
			this.sectionCursor = null;
			this.tree.reset();
			this.hasError = false;
			this.sectionsLoadFailed = false;

			if (this.trimmedQuery.length < MIN_QUERY_LENGTH)
			{
				this.loading = false;

				return;
			}

			this.loading = true;

			try
			{
				const { sections, hasMoreSections, nextSectionCursor, levels } = await this.service.sections(
					this.trimmedQuery,
					PAGE_SIZE,
				);

				if (currentRequestId !== this.requestId)
				{
					return;
				}

				this.sections = sections;
				this.hasMoreSections = hasMoreSections;
				this.sectionCursor = nextSectionCursor;
				this.tree.seedSections(levels);
			}
			catch (error)
			{
				if (currentRequestId !== this.requestId)
				{
					return;
				}

				this.hasError = true;
				this.showErrorToast(error?.message || '');
			}
			finally
			{
				if (currentRequestId === this.requestId)
				{
					this.loading = false;
				}
			}
		},
		onOpenPathSegment(segment: Object): void
		{
			// A segment carries the state of what it points at: a deleted or archived parent leads
			// into that node inside the recycle bin or the archive, a live one into the document.
			if (Number(segment?.documentId) > 0)
			{
				this.$emit('open', { documentId: Number(segment.documentId) });

				return;
			}

			if (Number(segment?.collectionId) > 0)
			{
				this.$router.push({ name: 'workspace', params: { id: Number(segment.collectionId) } });
			}
		},
		// The next page of bases the query hits, appended to what is on screen. A page of the previous
		// query is never appended: runSearch drops the cursor together with the results.
		async loadMoreSections(): Promise<void>
		{
			if (this.sectionsLoading || this.sectionCursor === null)
			{
				return;
			}

			const currentRequestId = this.requestId;
			this.sectionsLoading = true;

			try
			{
				const { sections, hasMoreSections, nextSectionCursor, levels } = await this.service.sections(
					this.trimmedQuery,
					PAGE_SIZE,
					this.sectionCursor,
				);

				if (currentRequestId !== this.requestId)
				{
					return;
				}

				this.sections = [...this.sections, ...sections];
				this.hasMoreSections = hasMoreSections;
				this.sectionCursor = nextSectionCursor;
				this.tree.seedSections(levels);
			}
			catch (error)
			{
				this.sectionsLoadFailed = true;
				this.showErrorToast(error?.message || '');
			}
			finally
			{
				this.sectionsLoading = false;
			}
		},
		// The page of sections stopped after a failure, and this is the way back: the reader asks
		// again, and only then does the automatic paging resume.
		retryLoadMoreSections(): void
		{
			this.sectionsLoadFailed = false;
			void this.loadMoreSections();
		},

		onOpen(item): void
		{
			this.$emit('open', { documentId: item.documentId });
		},
		onOpenCollection({ collectionId }): void
		{
			if (!collectionId)
			{
				return;
			}
			// Opening a collection tile from the full search-results page.
			NoteAnalytics.collectionViewed('search_page');
			this.$router.push({ name: 'workspace', params: { id: collectionId } });
		},
		showErrorToast(text: string): void
		{
			const message = Type.isStringFilled(text)
				? text
				: (Loc.getMessage('NOTE_SEARCH_PAGE_ERROR_GENERIC') || '')
			;
			if (!Type.isStringFilled(message))
			{
				return;
			}

			notifyError({ content: message, position: 'top-right' });
		},
	},
	// language=Vue
	template: `
		<div class="note-search-page">
			<div class="note-search-page-input-wrap">
				<input
					type="text"
					class="note-search-page-input"
					:aria-label="placeholderText"
					:placeholder="placeholderText"
					:value="inputQuery"
					@input="onInput"
					@compositionend="onInput"
					@change="onInput"
					@keydown="onKeydown"
					@mousedown="onSearchClick"
					@blur="onBlur"
					autofocus
				/>
			</div>
			<div v-if="isTooShort" class="note-search-page-hint">{{ tooShortMessage }}</div>
			<DocumentList
				v-else-if="!hasError"
				mode="search"
				:sections="sections"
				:has-more-sections="hasMoreSections"
				:sections-loading="sectionsLoading"
				:sections-load-failed="sectionsLoadFailed"
				:tree="tree"
				:expand-nodes="false"
				:loading="loading"
				@open="onOpen"
				@open-collection="onOpenCollection"
				@open-path-segment="onOpenPathSegment"
				@load-more-sections="loadMoreSections"
				@retry-load-more-sections="retryLoadMoreSections"
			/>
		</div>
	`,
};
