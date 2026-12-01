import { Loc } from 'main.core';
import { getNoteClient } from 'note.client';
import 'ui.icon-set.outline';
import { NoteAnalytics } from 'note.analytics';
import { syncIMEModel } from '../utils/sync-ime-model';

let instanceCounter = 0;

const ACTION_QUICK_SEARCH = 'note.infrastructure.SearchController.quickSearch';
const DEBOUNCE_MS = 300;
const MIN_QUERY_LENGTH = 3;

export const SidebarSearchInput = {
	name: 'SidebarSearchInput',
	emits: ['navigate-document', 'navigate-search'],
	data()
	{
		return {
			instanceId: ++instanceCounter,
			query: '',
			results: [],
			status: 'idle', // idle | loading | results | empty | error
			dropdownVisible: false,
			focusedIndex: -1,
			analyticsClickTracked: false,
		};
	},
	computed: {
		trimmedQuery(): string
		{
			return this.query.trim();
		},
		placeholderText(): string
		{
			return Loc.getMessage('NOTE_SIDEBAR_SEARCH_PLACEHOLDER') || '';
		},
		showAllText(): string
		{
			return Loc.getMessage('NOTE_SIDEBAR_SEARCH_SHOW_ALL') || '';
		},
		emptyText(): string
		{
			return Loc.getMessage('NOTE_SIDEBAR_SEARCH_EMPTY') || '';
		},
		errorText(): string
		{
			return Loc.getMessage('NOTE_SIDEBAR_SEARCH_ERROR') || '';
		},
		clearText(): string
		{
			return Loc.getMessage('NOTE_SIDEBAR_SEARCH_CLEAR') || '';
		},
		// The placeholder disappears the moment the first letter is typed, so it cannot be the only
		// name the field has.
		labelText(): string
		{
			return Loc.getMessage('NOTE_SIDEBAR_SEARCH_LABEL') || '';
		},
		popupId(): string
		{
			return `note-sidebar-search-popup-${this.instanceId}`;
		},
		listId(): string
		{
			return `note-sidebar-search-list-${this.instanceId}`;
		},
		// The arrows move a highlight while the focus stays in the field, so the row the reader is
		// standing on is named by id instead of by focus.
		activeOptionId(): string
		{
			if (!this.dropdownVisible || this.status !== 'results' || this.focusedIndex < 0)
			{
				return '';
			}

			return this.focusedIndex === this.results.length
				? `${this.listId}-all`
				: `${this.listId}-${this.focusedIndex}`;
		},
		hasQuery(): boolean
		{
			return this.query.length > 0;
		},
	},
	created()
	{
		this.debounceTimer = null;
		this.requestId = 0;
	},
	beforeUnmount()
	{
		this.cancelPending();
	},
	methods: {
		onInput(event): void
		{
			syncIMEModel(this, 'query', event);
			clearTimeout(this.debounceTimer);

			if (this.trimmedQuery.length < MIN_QUERY_LENGTH)
			{
				this.cancelPending();
				this.results = [];
				this.status = 'idle';
				this.dropdownVisible = false;
				this.focusedIndex = -1;
				return;
			}

			this.debounceTimer = setTimeout(() => {
				this.fetchResults();
			}, DEBOUNCE_MS);
		},
		onKeydown(event): void
		{
			if (event.key === 'ArrowDown')
			{
				event.preventDefault();
				if (!this.dropdownVisible || this.status !== 'results')
				{
					return;
				}
				const max = this.results.length; // last index = "show all"
				if (this.focusedIndex < max)
				{
					this.focusedIndex++;
				}

				return;
			}

			if (event.key === 'ArrowUp')
			{
				event.preventDefault();
				if (!this.dropdownVisible || this.status !== 'results')
				{
					return;
				}
				if (this.focusedIndex > -1)
				{
					this.focusedIndex--;
				}

				return;
			}

			if (event.key === 'Enter')
			{
				if (this.focusedIndex >= 0 && this.focusedIndex < this.results.length)
				{
					this.selectResult(this.results[this.focusedIndex]);

					return;
				}

				if (this.focusedIndex === this.results.length && this.results.length > 0)
				{
					this.showAll();

					return;
				}

				if (this.trimmedQuery.length >= MIN_QUERY_LENGTH)
				{
					const { trimmedQuery } = this;
					this.resetSearch();
					this.$emit('navigate-search', { query: trimmedQuery });
				}

				return;
			}

			if (event.key === 'Escape')
			{
				// The mobile panel closes on an Escape nobody answered: mark the press as
				// answered only when it actually collapses the dropdown.
				const collapsedDropdown = this.dropdownVisible;
				this.dropdownVisible = false;
				this.focusedIndex = -1;

				if (collapsedDropdown)
				{
					event.preventDefault();
				}
			}
		},
		// Called from the sidebar root when the collapsed rail's search entry expands the panel:
		// the entry means "search", so the caret has to land in the field, not just open the panel.
		focusInput(): void
		{
			this.$refs.input?.focus();
		},
		onSearchRowClick(): void
		{
			this.$refs.input?.focus();
			// Emit click_search once per search session; the flag resets on resetSearch(),
			// not on blur/tab-switch, so re-focus/tab changes never re-fire it.
			if (!this.analyticsClickTracked)
			{
				NoteAnalytics.searchClicked(false);
				this.analyticsClickTracked = true;
			}
		},
		onFocus(): void
		{
			if (this.results.length > 0 || this.status === 'empty')
			{
				this.dropdownVisible = true;
			}
		},
		onBlur(): void
		{
			// Re-arm click_search: leaving the field and clicking back in counts as a new search.
			this.analyticsClickTracked = false;
			setTimeout(() => {
				this.dropdownVisible = false;
			}, 150);
		},
		async fetchResults(): Promise<void>
		{
			const currentQuery = this.trimmedQuery;
			if (currentQuery.length < MIN_QUERY_LENGTH)
			{
				return;
			}

			const currentRequestId = ++this.requestId;
			this.status = 'loading';
			this.dropdownVisible = true;

			try
			{
				const response = await getNoteClient().run(ACTION_QUICK_SEARCH, { query: currentQuery });

				if (currentRequestId !== this.requestId)
				{
					return;
				}

				const items = response?.items;
				this.results = Array.isArray(items) ? items : [];
				this.status = this.results.length > 0 ? 'results' : 'empty';
				this.focusedIndex = -1;
				this.dropdownVisible = true;
			}
			catch
			{
				if (currentRequestId !== this.requestId)
				{
					return;
				}

				this.results = [];
				this.status = 'error';
			}
		},
		cancelPending(): void
		{
			clearTimeout(this.debounceTimer);
			this.requestId++;
		},
		resetSearch(): void
		{
			this.cancelPending();
			this.query = '';
			this.results = [];
			this.status = 'idle';
			this.dropdownVisible = false;
			this.analyticsClickTracked = false;
		},
		selectResult(item): void
		{
			this.resetSearch();
			this.$emit('navigate-document', { documentId: Number(item.documentId) });
		},
		clearQuery(): void
		{
			this.resetSearch();
			this.$refs.input?.focus();
		},
		showAll(): void
		{
			const { trimmedQuery } = this;
			this.resetSearch();
			this.$emit('navigate-search', { query: trimmedQuery });
		},
	},
	// language=Vue
	template: `
		<div class="note-sidebar-search">
			<div class="note-sidebar-search-row" @click="onSearchRowClick">
				<div class="note-sidebar-search-bg"></div>
				<div class="note-sidebar-search-border"></div>
				<span v-if="!hasQuery" class="note-sidebar-search-icon" aria-hidden="true">
					<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
						<circle cx="11" cy="11" r="7"></circle>
						<path d="m20 20-3.5-3.5"></path>
					</svg>
				</span>
				<input
					ref="input"
					type="text"
					class="note-sidebar-search-input"
					role="combobox"
					aria-autocomplete="list"
					:aria-controls="popupId"
					:aria-expanded="dropdownVisible ? 'true' : 'false'"
					:aria-activedescendant="activeOptionId || null"
					:aria-label="labelText"
					:placeholder="placeholderText"
					:value="query"
					@input="onInput"
					@compositionend="onInput"
					@change="onInput"
					@keydown="onKeydown"
					@focus="onFocus"
					@blur="onBlur"
				/>
				<button
					v-if="hasQuery"
					type="button"
					class="ui-icon-set --o-circle-cross note-sidebar-search-clear"
					:aria-label="clearText"
					@mousedown.prevent
					@click.stop="clearQuery"
				></button>
			</div>
			<div v-if="dropdownVisible" :id="popupId" class="note-kb-search-popup" @mouseleave="focusedIndex = -1">
				<div v-if="status === 'loading'" class="note-kb-search-status">
					...
				</div>
				<div v-else-if="status === 'empty'" class="note-kb-search-empty">
					<img class="note-kb-search-empty-mascot" src="/bitrix/js/note/sidebar/src/images/empty-search.webp" srcset="/bitrix/js/note/sidebar/src/images/empty-search.webp 1x, /bitrix/js/note/sidebar/src/images/empty-search@2x.webp 2x" alt="" />
					<div class="note-kb-search-empty-caption" role="status">{{ emptyText }}</div>
				</div>
				<div v-else-if="status === 'error'" class="note-kb-search-status note-kb-search-status--error" role="status">
					{{ errorText }}
				</div>
				<div v-else-if="status === 'results'" class="note-kb-search-list">
					<div
						class="note-kb-search-options"
						role="listbox"
						:id="listId"
						:aria-label="labelText"
					>
						<div
							v-for="(item, index) in results"
							:key="item.documentId"
							class="note-kb-search-item"
							role="option"
							:id="listId + '-' + index"
							:aria-selected="focusedIndex === index ? 'true' : 'false'"
							:class="{ 'is-focused': focusedIndex === index }"
							@mousedown.prevent="selectResult(item)"
							@mouseenter="focusedIndex = index"
						>
							<div class="note-kb-search-item-overlay"></div>
							<div class="note-kb-search-item-label">
								<span class="note-kb-search-item-name">{{ item.title }}</span>
							</div>
						</div>
					</div>
					<button
						type="button"
						class="note-kb-search-cta"
						:id="listId + '-all'"
						:class="{ 'is-focused': focusedIndex === results.length }"
						@mousedown.prevent="showAll"
						@mouseenter="focusedIndex = results.length"
					>
						{{ showAllText }}
					</button>
				</div>
			</div>
		</div>
	`,
};
