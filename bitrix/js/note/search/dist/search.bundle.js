/* eslint-disable */
this.BX = this.BX || {};
(function (exports, main_core, ui_notification, note_analytics, note_ui_documentList, note_ui_notify) {
	'use strict';

	// Sections of the search results and the content of one level.
	const ACTION_SECTIONS = 'note.infrastructure.SearchController.sections';
	const ACTION_LEVEL = 'note.infrastructure.SearchController.level';
	const ACTION_LEVELS = 'note.infrastructure.SearchController.levels';

	// The cursor of the search carries an offset and nothing else: anything else is not its cursor.
	function normalizeSearchCursor(cursor) {
		const offset = Number(cursor?.offset) || 0;
		return offset > 0 ? {
			offset
		} : null;
	}
	class SearchService {
		// Knowledge bases the query was found in, with the counters of the findings.
		// The bases arrive a page at a time, taken by their place in the ranking: relevance has no key to
		// run a keyset on, so the answer says how far it got and that offset comes back with the request
		// for the page after it.
		// `limit` is not a count of bases: it sizes the page of findings preloaded inside the first
		// sections, and it has to be the size the surface asks the next pages with, or the list starts
		// with a page no cursor of it matches.
		async sections(query, limit = 50, cursor = null) {
			try {
				const data = {
					query,
					limit
				};
				if (cursor !== null) {
					data.cursor = cursor;
				}
				const response = await main_core.ajax.runAction(ACTION_SECTIONS, {
					data
				});
				const raw = response?.data?.sections;
				return {
					sections: (Array.isArray(raw) ? raw : []).map(section => note_ui_documentList.normalizeSection(section)),
					hasMoreSections: response?.data?.hasMoreSections === true,
					nextSectionCursor: response?.data?.nextSectionCursor ?? null,
					// First page of the sections the reader lands on, shipped with the list itself.
					levels: note_ui_documentList.normalizePreloadedLevels(response?.data?.levels)
				};
			} catch (error) {
				throw new Error(this.#extractErrorMessage(error));
			}
		}

		// A page of findings inside one section. The cursor of the search is a shape of its own,
		// `{offset}`: ranking gives no keyset to page by - a finding has no date the order follows - so
		// the next page is asked for by its distance from the beginning.
		async level({
			query = '',
			collectionId = null,
			cursor = null,
			limit = 50
		} = {}) {
			try {
				const response = await main_core.ajax.runAction(ACTION_LEVEL, {
					data: {
						query,
						collectionId,
						cursor: normalizeSearchCursor(cursor),
						limit
					}
				});
				return note_ui_documentList.normalizeLevel(response?.data);
			} catch (error) {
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
		async levels({
			query = '',
			collectionIds = [],
			limit = 50
		} = {}) {
			try {
				const response = await main_core.ajax.runAction(ACTION_LEVELS, {
					data: {
						query,
						collectionIds,
						limit
					}
				});
				return note_ui_documentList.normalizePreloadedLevels(response?.data?.levels);
			} catch (error) {
				throw new Error(this.#extractErrorMessage(error));
			}
		}
		#extractErrorMessage(error) {
			if (main_core.Type.isPlainObject(error)) {
				const firstError = error?.errors?.[0]?.message;
				if (main_core.Type.isStringFilled(firstError)) {
					return firstError;
				}
				if (main_core.Type.isStringFilled(error.message)) {
					return error.message;
				}
			}
			return 'Search request failed';
		}
	}

	/**
	 * IME-safe v-model alternative for mobile inputs.
	 *
	 * Mobile IMEs (Android Gboard, iOS suggestions) update <input>.value via
	 * composition events. Vue's v-model defers reactive updates until
	 * `compositionend`, so the bound property lags behind the visible value
	 * during typing -- debounced search/validate logic never sees the in-flight
	 * characters.
	 *
	 * Read event.target.value on input/compositionend/change events and write it
	 * back to the component property. For non-IME input the values already match,
	 * so the guard makes the call a no-op.
	 *
	 * Duplicated in note.sidebar/src/utils/ to avoid cyclic dependency:
	 * note.app imports from note.sidebar, so the helper cannot live in note.app.
	 */
	function syncIMEModel(component, key, event) {
		const next = event?.target?.value ?? component[key];
		if (component[key] !== next) {
			component[key] = next;
		}
		return next;
	}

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
	const NoteSearchPageComponent = {
		name: 'NoteSearchPage',
		components: {
			DocumentList: note_ui_documentList.DocumentList
		},
		props: {
			query: {
				type: String,
				default: ''
			}
		},
		emits: ['open', 'update-query'],
		data() {
			// The levels of the search are the sections themselves: inside a section there is no tree,
			// the structure of a finding is carried by its path.
			const tree = note_ui_documentList.createLevelLoader({
				load: ({
					collectionId,
					cursor,
					limit
				}) => this.service.level({
					query: this.trimmedQuery,
					collectionId,
					cursor,
					limit
				}),
				// A screenful of sections in one request. The query goes along - a section of the
				// findings means nothing without the question it answers - and it is read at the moment
				// the request goes out, so a batch queued for the previous query cannot come back as an
				// answer about this one.
				loadMany: ({
					collectionIds,
					limit
				}) => this.service.levels({
					query: this.trimmedQuery,
					collectionIds,
					limit
				}),
				maxBatch: SEARCH_BATCH_SECTIONS,
				limit: PAGE_SIZE,
				onError: error => this.showErrorToast(error?.message || '')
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
				analyticsClickTracked: false
			};
		},
		computed: {
			trimmedQuery() {
				return (this.query || '').trim();
			},
			isTooShort() {
				return this.trimmedQuery.length > 0 && this.trimmedQuery.length < MIN_QUERY_LENGTH;
			},
			placeholderText() {
				return main_core.Loc.getMessage('NOTE_SEARCH_PAGE_PLACEHOLDER') || '';
			},
			tooShortMessage() {
				return main_core.Loc.getMessage('NOTE_SEARCH_QUERY_TOO_SHORT') || '';
			}
		},
		watch: {
			query(value) {
				this.inputQuery = value || '';
			},
			trimmedQuery() {
				void this.runSearch();
			}
		},
		created() {
			this.service = new SearchService();
			this.debounceTimer = null;
			void this.runSearch();
		},
		beforeUnmount() {
			clearTimeout(this.debounceTimer);
		},
		methods: {
			onInput(event) {
				syncIMEModel(this, 'inputQuery', event);
				clearTimeout(this.debounceTimer);
				this.debounceTimer = setTimeout(() => {
					this.$emit('update-query', this.inputQuery.trim());
				}, DEBOUNCE_MS);
			},
			onKeydown(event) {
				if (event.key === 'Enter') {
					clearTimeout(this.debounceTimer);
					this.$emit('update-query', this.inputQuery.trim());
				}
			},
			onSearchClick() {
				// Deliberate pointer click into the search field. mousedown never fires from the
				// initial autofocus or from a tab-switch refocus, so no false/duplicate events.
				if (!this.analyticsClickTracked) {
					note_analytics.NoteAnalytics.searchClicked(true);
					this.analyticsClickTracked = true;
				}
			},
			onBlur() {
				// Re-arm click_search so a click after leaving the field counts again.
				this.analyticsClickTracked = false;
			},
			// A new query resets the results outright: a cursor of the previous query says nothing
			// about the new one.
			async runSearch() {
				const currentRequestId = ++this.requestId;
				this.sections = [];
				this.hasMoreSections = false;
				this.sectionCursor = null;
				this.tree.reset();
				this.hasError = false;
				this.sectionsLoadFailed = false;
				if (this.trimmedQuery.length < MIN_QUERY_LENGTH) {
					this.loading = false;
					return;
				}
				this.loading = true;
				try {
					const {
						sections,
						hasMoreSections,
						nextSectionCursor,
						levels
					} = await this.service.sections(this.trimmedQuery, PAGE_SIZE);
					if (currentRequestId !== this.requestId) {
						return;
					}
					this.sections = sections;
					this.hasMoreSections = hasMoreSections;
					this.sectionCursor = nextSectionCursor;
					this.tree.seedSections(levels);
				} catch (error) {
					if (currentRequestId !== this.requestId) {
						return;
					}
					this.hasError = true;
					this.showErrorToast(error?.message || '');
				} finally {
					if (currentRequestId === this.requestId) {
						this.loading = false;
					}
				}
			},
			onOpenPathSegment(segment) {
				// A segment carries the state of what it points at: a deleted or archived parent leads
				// into that node inside the recycle bin or the archive, a live one into the document.
				if (Number(segment?.documentId) > 0) {
					this.$emit('open', {
						documentId: Number(segment.documentId)
					});
					return;
				}
				if (Number(segment?.collectionId) > 0) {
					this.$router.push({
						name: 'workspace',
						params: {
							id: Number(segment.collectionId)
						}
					});
				}
			},
			// The next page of bases the query hits, appended to what is on screen. A page of the previous
			// query is never appended: runSearch drops the cursor together with the results.
			async loadMoreSections() {
				if (this.sectionsLoading || this.sectionCursor === null) {
					return;
				}
				const currentRequestId = this.requestId;
				this.sectionsLoading = true;
				try {
					const {
						sections,
						hasMoreSections,
						nextSectionCursor,
						levels
					} = await this.service.sections(this.trimmedQuery, PAGE_SIZE, this.sectionCursor);
					if (currentRequestId !== this.requestId) {
						return;
					}
					this.sections = [...this.sections, ...sections];
					this.hasMoreSections = hasMoreSections;
					this.sectionCursor = nextSectionCursor;
					this.tree.seedSections(levels);
				} catch (error) {
					this.sectionsLoadFailed = true;
					this.showErrorToast(error?.message || '');
				} finally {
					this.sectionsLoading = false;
				}
			},
			// The page of sections stopped after a failure, and this is the way back: the reader asks
			// again, and only then does the automatic paging resume.
			retryLoadMoreSections() {
				this.sectionsLoadFailed = false;
				void this.loadMoreSections();
			},
			onOpen(item) {
				this.$emit('open', {
					documentId: item.documentId
				});
			},
			onOpenCollection({
				collectionId
			}) {
				if (!collectionId) {
					return;
				}
				// Opening a collection tile from the full search-results page.
				note_analytics.NoteAnalytics.collectionViewed('search_page');
				this.$router.push({
					name: 'workspace',
					params: {
						id: collectionId
					}
				});
			},
			showErrorToast(text) {
				const message = main_core.Type.isStringFilled(text) ? text : main_core.Loc.getMessage('NOTE_SEARCH_PAGE_ERROR_GENERIC') || '';
				if (!main_core.Type.isStringFilled(message)) {
					return;
				}
				note_ui_notify.notifyError({
					content: message,
					position: 'top-right'
				});
			}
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
	`
	};

	exports.NoteSearchPageComponent = NoteSearchPageComponent;

})(this.BX.Note = this.BX.Note || {}, BX, BX.UI.Notification, BX.Note, BX.Note.Ui, BX.Note.Ui);
//# sourceMappingURL=search.bundle.js.map
