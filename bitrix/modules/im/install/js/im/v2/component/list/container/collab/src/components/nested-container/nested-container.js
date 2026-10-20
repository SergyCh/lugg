import { Event, type JsonObject } from 'main.core';
import { type ComponentOptions } from 'ui.vue3';

import { RecentListSlider } from 'im.v2.component.list.container.elements.list-slider';
import { RecentSearch } from 'im.v2.component.search';
import { RecentType, type RecentTypeItem } from 'im.v2.const';
import { Analytics } from 'im.v2.lib.analytics';
import { Logger } from 'im.v2.lib.logger';
import { isFocusOwnedByPopup } from 'im.v2.lib.a11y';
import { type ImModelLayout, type ImModelChat } from 'im.v2.model';

import { CollabPromoManager } from './classes/promo-manager.js';
import { CollabCard } from './components/collab-card/collab-card';
import { CardLoader } from './components/collab-card/components/card-loader';
import { CollabHeader } from './components/header/header';
import { CollabNavigation } from './components/navigation/navigation';
import { CollabSectionConfig, type CollabSectionItem } from './const/section-config';

import './css/nested-container.css';

// @vue/component
export const CollabNestedListContainer = {
	name: 'CollabNestedListContainer',
	components: {
		RecentListSlider,
		CollabNavigation,
		CollabHeader,
		CollabCard,
		CardLoader,
		RecentSearch,
	},
	provide(): { promoManager: CollabPromoManager }
	{
		return {
			promoManager: this.getPromoManager(),
		};
	},
	props: {
		parentChatId: {
			type: Number,
			required: true,
		},
		initialRecentSection: {
			type: String,
			required: true,
		},
		compactMode: {
			type: Boolean,
			default: false,
		},
	},
	emits: ['selectChat', 'close'],
	data(): JsonObject
	{
		return {
			searchMode: false,
			searchQuery: '',
			isSearchLoading: false,
			currentSection: null,
			unreadMode: false,
		};
	},
	computed: {
		RecentType: () => RecentType,
		layout(): ImModelLayout
		{
			return this.$store.getters['application/getLayout'];
		},
		chatEntityId(): string
		{
			return this.layout.entityId;
		},
		listComponent(): ?ComponentOptions
		{
			const matchingItem = CollabSectionConfig[this.currentSection];
			if (!matchingItem)
			{
				return null;
			}

			return matchingItem.component;
		},
		listUnreadComponent(): ?ComponentOptions
		{
			const matchingItem = CollabSectionConfig[this.currentSection];
			if (!matchingItem)
			{
				return null;
			}

			return matchingItem.unreadComponent;
		},
		navigationSections(): CollabSectionItem[]
		{
			return Object.values(CollabSectionConfig)
				.filter((sectionItem) => sectionItem.isAvailable());
		},
		parentChat(): ?ImModelChat
		{
			return this.$store.getters['chats/getByChatId'](this.parentChatId);
		},
		isParentChatLoaded(): boolean
		{
			return Boolean(this.parentChat);
		},
	},
	watch: {
		isParentChatLoaded: {
			immediate: true,
			handler(isLoaded: boolean)
			{
				if (!isLoaded)
				{
					return;
				}

				this.getPromoManager().init();
			},
		},
		chatEntityId(newEntityId: string, oldEntityId: string)
		{
			// The open collab chat was exited (entity id cleared) while this nested list stays
			// open. Keyboard focus would be stranded on <body>, so move it onto the list.
			const chatWasExited = !newEntityId && Boolean(oldEntityId);
			if (chatWasExited)
			{
				this.focusNestedListAfterChatExit(oldEntityId);
			}
		},
	},
	created()
	{
		Logger.warn('List: Collab nested container created');

		Event.bind(document, 'mousedown', this.onDocumentClick);

		this.initCurrentRecentSection();
	},
	beforeUnmount()
	{
		this.promoManager?.stop();
		Event.unbind(document, 'mousedown', this.onDocumentClick);
	},
	methods: {
		initCurrentRecentSection()
		{
			if (!CollabSectionConfig[this.initialRecentSection])
			{
				this.currentSection = RecentType.collabDefault;

				return;
			}

			this.currentSection = this.initialRecentSection;
		},
		onDocumentClick(event: MouseEvent)
		{
			const sliderContainer = this.$refs.slider.$el;
			const clickOnRecentContainer = event.composedPath().includes(sliderContainer);
			if (!clickOnRecentContainer)
			{
				this.onCloseSearch();
			}
		},
		onOpenSearch()
		{
			this.searchMode = true;
		},
		onCloseSearch()
		{
			this.searchMode = false;
			this.searchQuery = '';
		},
		onUpdateSearch(query: string)
		{
			this.searchMode = true;
			this.searchQuery = query;
		},
		onSearchLoading(value: boolean)
		{
			this.isSearchLoading = value;
		},
		onOpenSearchItem(event: { dialogId: string })
		{
			const { dialogId } = event;

			this.currentSection = RecentType.collabDefault;

			this.$emit('selectChat', dialogId);
		},
		onClose()
		{
			this.$emit('close');
		},
		onSelectSection(selectedSection: RecentTypeItem)
		{
			if (selectedSection === this.currentSection)
			{
				return;
			}

			this.currentSection = selectedSection;
			this.unreadMode = false;

			Analytics.getInstance().projectTab.onSelectSection(selectedSection);
		},
		onToggleUnreadMode()
		{
			this.unreadMode = !this.unreadMode;
		},
		focusNestedListAfterChatExit(exitedDialogId)
		{
			// Search owns its own focus; only take over when a plain list is on screen and no popup holds
			// focus. Wait a tick so the list is settled before focusing the row.
			if (this.searchMode || !this.canMoveFocus())
			{
				return;
			}

			void this.$nextTick(() => {
				this.focusExitedChatRow(exitedDialogId);
			});
		},
		focusExitedChatRow(exitedDialogId): boolean
		{
			const list = this.unreadMode ? this.$refs.sectionUnreadList : this.$refs.sectionList;
			const listEl = list?.$el;
			if (!listEl)
			{
				return false;
			}

			// Return focus to the row of the chat that was just open (mirrors the main recent list, whose
			// roving entry stays on the active row), not the first row. Fall back to the first row when
			// that chat is no longer present in the current section.
			const exitedRow = exitedDialogId ? listEl.querySelector(`[data-id="${exitedDialogId}"]`) : null;
			const targetRow = exitedRow?.isConnected ? exitedRow : listEl.querySelector('[data-id]');
			if (!targetRow?.isConnected)
			{
				return false;
			}

			targetRow.focus();

			return true;
		},
		canMoveFocus(): boolean
		{
			// Do not steal focus from a popup/menu that currently owns it (active focus trap).
			return !isFocusOwnedByPopup();
		},
		getPromoManager(): CollabPromoManager
		{
			if (!this.promoManager)
			{
				this.promoManager = new CollabPromoManager(this.parentChatId);
			}

			return this.promoManager;
		},
	},
	template: `
		<RecentListSlider ref="slider" :compactMode="compactMode" @close="onClose">
			<template #header>
				<CollabHeader
					:unreadMode="unreadMode"
					:currentSection="currentSection"
					:parentChatId="parentChatId"
					:searchMode="searchMode"
					:isSearchLoading="isSearchLoading"
					@openSearch="onOpenSearch"
					@closeSearch="onCloseSearch"
					@updateSearch="onUpdateSearch"
					@toggleUnreadMode="onToggleUnreadMode"
				/>
			</template>
			<template v-if="!searchMode" #subheader>
				<CardLoader v-if="!isParentChatLoaded" />
				<CollabCard
					v-else
					:parentChatId="parentChatId"
					:withNewTabButton="compactMode"
				/>
				<CollabNavigation
					:parentChatId="parentChatId"
					:sections="navigationSections"
					:currentSection="currentSection"
					@selectSection="onSelectSection"
				/>
			</template>
			<template #content>
				<RecentSearch
					v-show="searchMode"
					:searchMode="searchMode"
					:query="searchQuery"
					:parentChatId="parentChatId"
					:showUsersCarousel="false"
					:recentSectionType="RecentType.collabDefault"
					@loading="onSearchLoading"
					@openItem="onOpenSearchItem"
					@closeSearch="onCloseSearch"
				/>
				<KeepAlive v-show="!searchMode && !unreadMode">
					<component
						:is="listComponent"
						ref="sectionList"
						:parentChatId="parentChatId"
						@selectChat="$emit('selectChat', $event)"
						@loadError="$emit('close')"
					/>
				</KeepAlive>
				<component
					v-if="unreadMode"
					:is="listUnreadComponent"
					ref="sectionUnreadList"
					:parentChatId="parentChatId"
					@selectChat="$emit('selectChat', $event)"
					@loadError="$emit('close')"
				/>
			</template>
		</RecentListSlider>
	`,
};
