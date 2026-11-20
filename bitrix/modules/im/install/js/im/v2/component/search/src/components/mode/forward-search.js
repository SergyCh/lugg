import { type JsonObject, Runtime } from 'main.core';
import { type BaseEvent, type EventEmitter } from 'main.core.events';
import 'ui.design-tokens';
import 'ui.fonts.opensans';

import { Core } from 'im.v2.application.core';
import { Loader } from 'im.v2.component.elements.loader';
import { ScrollWithGradient } from 'im.v2.component.elements.scroll-with-gradient';
import { EventType, ParentChatScope, RecentType } from 'im.v2.const';
import { Analytics } from 'im.v2.lib.analytics';
import { type EntitySearchConfigType, type SearchResultItem, sortByDate } from 'im.v2.lib.search';
import { Utils } from 'im.v2.lib.utils';
import { SearchService } from 'im.v2.provider.service.search';

import { EntitySearchConfig, EntitySearchType, ForwardAllSection, type ForwardSectionId } from '../../const/const';
import { getFirstItemFromSearchResults } from '../../helpers/get-first-search-item';
import { getMinTokenSize } from '../../helpers/get-min-token-size';
import { mergeSearchItems } from '../../helpers/merge-search-items';
import { RecentEmptyState } from '../elements/empty-state/recent';
import { SearchEmptyState } from '../elements/empty-state/search';
import { SearchItem } from '../elements/search-item';

import '../css/chat-search.css';

const SectionsWithNotes: Set<ForwardSectionId> = new Set([ForwardAllSection, RecentType.default]);
const SectionsWithNestedChats: Set<ForwardSectionId> = new Set([ForwardAllSection, RecentType.taskComments]);

// @vue/component
export const ForwardSearch = {
	name: 'ForwardSearch',
	components: { ScrollWithGradient, SearchItem, RecentEmptyState, SearchEmptyState, Loader },
	props: {
		query: {
			type: String,
			default: '',
		},
		dialogId: {
			type: String,
			required: true,
		},
		recentSection: {
			type: String,
			default: null,
		},
	},
	emits: ['clickItem', 'loading'],
	data(): JsonObject
	{
		return {
			isLoading: false,
			isRecentLoading: false,

			currentServerQueries: 0,
			recentItemsBySection: {},
			searchResult: [],
		};
	},
	computed: {
		showLatestSearchResult(): boolean
		{
			return this.query.length === 0;
		},
		currentSection(): ForwardSectionId
		{
			return this.recentSection ?? RecentType.default;
		},
		needShowNotes(): boolean
		{
			return SectionsWithNotes.has(this.currentSection);
		},
		recentItems(): SearchResultItem[]
		{
			return this.recentItemsBySection[this.currentSection] ?? [];
		},
		recentSearchItems(): SearchResultItem[]
		{
			const selfChatId = Core.getUserId().toString();
			const filteredRecent = this.recentItems.filter(({ dialogId }) => dialogId !== selfChatId);

			if (this.needShowNotes)
			{
				filteredRecent.unshift({ dialogId: selfChatId, dateMessage: '' });
			}

			return filteredRecent;
		},
		isEmptyState(): boolean
		{
			return this.searchResult.length === 0;
		},
		showRecentEmptyState(): boolean
		{
			return this.showLatestSearchResult && !this.isRecentLoading && this.recentSearchItems.length === 0;
		},
	},
	watch: {
		query(newQuery: string)
		{
			if (newQuery.length === 0)
			{
				this.cleanSearchResult();
			}

			this.startSearch(newQuery);
		},
		recentSection()
		{
			this.switchSearchService();
			void this.loadRecentItems();
		},
		isLoading(newValue: boolean)
		{
			this.$emit('loading', newValue);
		},
	},
	created()
	{
		this.searchServices = {};
		this.searchService = this.getSearchService(this.currentSection);
		this.searchOnServerDelayed = Runtime.debounce(this.searchOnServer, 400, this);

		this.getEmitter().subscribe(EventType.search.keyPressed, this.onKeyPressed);

		void this.loadRecentItems();
	},
	beforeUnmount()
	{
		this.getEmitter().unsubscribe(EventType.search.keyPressed, this.onKeyPressed);
	},
	methods: {
		getSearchService(section: ForwardSectionId): SearchService
		{
			this.searchServices[section] ??= new SearchService(this.getSectionSearchConfig(section));

			return this.searchServices[section];
		},
		getSectionSearchConfig(section: ForwardSectionId): EntitySearchConfigType
		{
			const withNestedChats = SectionsWithNestedChats.has(section);
			const searchConfig = {
				...EntitySearchConfig[EntitySearchType.messageForward],
				parentId: withNestedChats ? ParentChatScope.all : ParentChatScope.topLevel,
			};

			if (section === ForwardAllSection)
			{
				return { ...searchConfig, searchAllChats: true };
			}

			return { ...searchConfig, searchRecentSection: section };
		},
		async loadRecentItems(): Promise<void>
		{
			const requestedSection = this.currentSection;
			if (this.recentItemsBySection[requestedSection])
			{
				this.isRecentLoading = false;

				return;
			}

			this.isRecentLoading = true;

			this.recentItemsBySection[requestedSection] = await this.getSearchService(requestedSection).loadLatestResults();

			if (requestedSection === this.currentSection)
			{
				this.isRecentLoading = false;
			}
		},
		switchSearchService()
		{
			this.searchService = this.getSearchService(this.currentSection);
			this.cleanSearchResult();

			if (this.query.length > 0)
			{
				this.startSearch(this.query);
			}
		},
		startSearch(query: string)
		{
			if (query.length > 0)
			{
				const result = this.searchService.searchLocal(query);
				if (query !== this.query)
				{
					return;
				}

				this.searchResult = sortByDate(result);
			}

			if (query.length >= getMinTokenSize())
			{
				this.isLoading = true;
				this.searchOnServerDelayed(query);
			}
		},
		cleanSearchResult()
		{
			this.searchResult = [];
			this.searchService.clearSessionResult();
		},
		async searchOnServer(query: string)
		{
			this.currentServerQueries++;

			const searchResult = await this.searchService.search(query);
			if (query !== this.query)
			{
				this.stopLoader();

				return;
			}
			const mergedItems = mergeSearchItems(this.searchResult, searchResult);
			this.searchResult = sortByDate(mergedItems);
			this.stopLoader();
		},
		stopLoader()
		{
			this.currentServerQueries--;
			if (this.currentServerQueries > 0)
			{
				return;
			}

			this.isLoading = false;
		},
		async onClickItem(event: {dialogId: string, nativeEvent: KeyboardEvent}, itemIndex: number)
		{
			Analytics.getInstance().messageForward.onSelectRecipientFromSearchResult({
				dialogId: this.dialogId,
				position: itemIndex + 1,
			});
			this.$emit('clickItem', event);
		},
		async onClickRecentItem(event: {dialogId: string, nativeEvent: KeyboardEvent}, itemIndex: number)
		{
			Analytics.getInstance().messageForward.onSelectRecipientFromRecent({
				dialogId: this.dialogId,
				position: itemIndex + 1,
				section: this.currentSection,
			});
			this.$emit('clickItem', event);
		},
		onKeyPressed(event: BaseEvent)
		{
			const { keyboardEvent } = event.getData();

			if (Utils.key.isCombination(keyboardEvent, 'Enter'))
			{
				this.onPressEnterKey(event);
			}
		},
		onPressEnterKey(keyboardEvent: KeyboardEvent)
		{
			const firstItem: ?SearchResultItem = getFirstItemFromSearchResults({
				recentItems: this.recentSearchItems,
				searchResult: this.searchResult,
			});
			if (!firstItem)
			{
				return;
			}

			void this.onClickItem({
				dialogId: firstItem.dialogId,
				nativeEvent: keyboardEvent,
			});
		},
		getEmitter(): EventEmitter
		{
			return this.$Bitrix.eventEmitter;
		},
		loc(key: string): string
		{
			return this.$Bitrix.Loc.getMessage(key);
		},
	},
	template: `
		<ScrollWithGradient>
			<div class="bx-im-chat-search__container">
				<div v-if="!showRecentEmptyState" class="bx-im-chat-search__title">
					{{ loc('IM_SEARCH_SECTION_RECENT_CHATS') }}
				</div>
				<template v-if="showLatestSearchResult">
					<SearchItem
						v-for="(item, index) in recentSearchItems"
						:key="item.dialogId"
						:dialogId="item.dialogId"
						@clickItem="onClickRecentItem($event, index)"
					/>
					<Loader v-if="isRecentLoading" class="bx-im-chat-search__loader" />
					<RecentEmptyState v-if="showRecentEmptyState" />
				</template>
				<template v-else>
					<SearchItem
						v-for="(item, index) in searchResult"
						:key="item.dialogId"
						:dialogId="item.dialogId"
						:dateMessage="item.dateMessage"
						:withDate="true"
						:query="query"
						@clickItem="onClickItem($event, index)"
					/>
					<SearchEmptyState v-if="isEmptyState" />
				</template>
			</div>
		</ScrollWithGradient>
	`,
};
