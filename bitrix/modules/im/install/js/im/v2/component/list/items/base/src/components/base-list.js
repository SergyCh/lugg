import { markRaw } from 'ui.vue3';

import { ListLoadingState as LoadingState } from 'im.v2.component.elements.list-loading-state';
import { HotkeyCombination } from 'im.v2.const';
import { createListFocusZone } from 'im.v2.lib.a11y';
import { RecentManager } from 'im.v2.lib.recent';
import { Utils } from 'im.v2.lib.utils';
import { type ImModelRecentItem } from 'im.v2.model';
import { FadeAnimation } from 'im.v2.component.animation';

import { BaseRecentItem } from './recent-item/recent-item';
import { FixedItemContainer } from './fixed-item-container/fixed-item-container';

import '../css/base-list.css';

const OPEN_APP_SELECTOR = '.bx-im-list-recent-item__open-app';

const isOpenAppLink = (target: ?EventTarget): boolean => {
	return Boolean(target?.closest?.(OPEN_APP_SELECTOR));
};

// @vue/component
export const BaseRecentList = {
	name: 'BaseRecentList',
	components: { LoadingState, BaseRecentItem, FixedItemContainer, FadeAnimation },
	inject: {
		// Provided by the list container. True only in the compact collab peek, where this list is
		// reduced to a mouse-only avatar strip beside the nested drawer (see avatarsOnly watcher).
		avatarsOnly: {
			default: false,
		},
	},
	props: {
		collection: {
			type: Array,
			required: true,
		},
		withPinnedItems: {
			type: Boolean,
			default: true,
		},
		showMainLoader: {
			type: Boolean,
			default: false,
		},
		showBottomLoader: {
			type: Boolean,
			default: false,
		},
	},
	emits: ['listScroll', 'loadNextPage', 'selectChat', 'itemRightClick', 'itemContextMenu', 'closeMenu'],
	computed: {
		preparedItems(): ImModelRecentItem[]
		{
			return this.collection.filter((item) => RecentManager.needToShowItem(item));
		},
		pinnedItems(): ImModelRecentItem[]
		{
			return this.preparedItems.filter((item) => item.pinned === true);
		},
		generalItems(): ImModelRecentItem[]
		{
			if (!this.withPinnedItems)
			{
				return this.preparedItems;
			}

			return this.preparedItems.filter((item) => item.pinned === false);
		},
		isEmptyCollection(): boolean
		{
			return this.preparedItems.length === 0;
		},
		showPinnedItems(): boolean
		{
			return this.withPinnedItems && this.pinnedItems.length > 0;
		},
	},
	watch: {
		// Rows live behind `v-if="!showMainLoader"` + FadeAnimation, so the scroll container
		// is only in the DOM once the main loader is gone. The immediate handler also covers
		// the already-loaded first render, including lists mounted outside <KeepAlive>.
		showMainLoader: {
			immediate: true,
			handler(isLoading: boolean)
			{
				if (isLoading)
				{
					// The scroll container is `v-if="!showMainLoader"`, so it is being torn down now.
					// A FocusZone binds to a single node for life (no rebind API), so drop it here: the
					// next enable (once loading ends and Vue builds a *new* container) rebinds to the live
					// node instead of syncing the detached original with an empty roving set. Lists that
					// load in created() start with the loader on and never hit this with a live zone;
					// channels load in activated(), so their container is rebuilt on open and every
					// re-entry - without this the roving set stays empty and arrows/Home/End do nothing.
					this.destroyFocusZone();

					return;
				}

				void this.$nextTick(() => {
					this.enableFocusZone();
				});
			},
		},
		avatarsOnly(isAvatarsOnly: boolean)
		{
			// Compact collab peek: the list is a mouse-only avatar strip beside the nested drawer.
			// Drop the roving tab stop (deactivate -> rows fall back to their template tabindex="-1")
			// so Tab enters the drawer, not this strip; clicks and programmatic focus still work.
			// The scroll container itself leaves the tab order via :tabindex in the template (with no
			// focusable rows left, Chromium would otherwise expose it as a focusable scroller).
			// Re-arm the zone once the peek is gone - before P3 restores focus to the parent row.
			if (isAvatarsOnly)
			{
				this.disableFocusZone();

				return;
			}

			this.enableFocusZone();
		},
	},
	created()
	{
		this.focusZone = null;
	},
	activated()
	{
		this.enableFocusZone();
	},
	deactivated()
	{
		this.disableFocusZone();
	},
	beforeUnmount()
	{
		this.destroyFocusZone();
	},
	methods: {
		async onScroll(event: Event)
		{
			const listIsScrolled = event.target.scrollTop > 0;
			this.$emit('listScroll', listIsScrolled);

			this.$emit('closeMenu');
			if (!Utils.dom.isOneScreenRemaining(event.target))
			{
				return;
			}

			this.$emit('loadNextPage');
		},
		onClick(item: ImModelRecentItem, event: ?MouseEvent = null)
		{
			// клик по кнопке приложения не глушим: коннектор ловит ссылку на уровне document
			if (isOpenAppLink(event?.target))
			{
				return;
			}

			this.$emit('selectChat', item.dialogId);
		},
		onRightClick(item: ImModelRecentItem, event: PointerEvent)
		{
			this.$emit('itemRightClick', { item, event });
		},
		onRowKeydown(event: KeyboardEvent)
		{
			const isEnter = event.key === 'Enter';
			const isSpace = event.key === ' ';
			const isContextMenu = Utils.key.isCombination(event, HotkeyCombination.list.contextMenu);
			if (!isEnter && !isSpace && !isContextMenu)
			{
				return;
			}

			if ((isEnter || isSpace) && isOpenAppLink(event.target))
			{
				return;
			}

			const row = event.target?.closest?.('[data-id]');
			if (!row)
			{
				return;
			}

			const item = this.preparedItems.find((current: ImModelRecentItem) => {
				return String(current.dialogId) === row.dataset.id;
			});
			if (!item)
			{
				return;
			}

			// Shift+F10 / ContextMenu open the same menu as a right click, anchored to the focused
			// row element (not cursor coordinates); preventDefault stops the browser's native menu.
			if (isContextMenu)
			{
				event.preventDefault();
				this.$emit('itemContextMenu', { item, anchor: row });

				return;
			}

			// Space would otherwise scroll the page; Enter would otherwise leak a newline into the
			// chat input that autofocuses on open (that stray newline also makes Escape clear the
			// input instead of closing the chat). Both open the focused chat via selectChat.
			if (isSpace || isEnter)
			{
				event.preventDefault();
			}

			this.onClick(item);
		},
		enableFocusZone()
		{
			if (this.avatarsOnly)
			{
				// Compact peek must not hold a tab stop; the avatarsOnly watcher keeps the zone off.
				return;
			}

			const container = this.$refs.scrollContainer;
			if (!container)
			{
				return;
			}

			if (!this.focusZone)
			{
				this.focusZone = markRaw(createListFocusZone(container, {
					// Keep the create-chat draft (row plus cancel cross) out of the roving set so both
					// stay natural tab stops via their own tabindex. No-op for lists without a draft.
					focusableElementFilter: (element) => {
						return !element.closest('.bx-im-list-recent-create-chat__container')
							&& !isOpenAppLink(element);
					},
				}));
			}

			// Idempotent: the fade-in enter transition holds the rows at opacity 0, so the
			// first activate() (from the showMainLoader watcher) collects an empty set. Once
			// the fade finishes (@afterEnter) the rows are visible - re-sync so the first row
			// gets tabindex=0. MutationObserver ignores opacity, so this has to be explicit.
			if (this.focusZone.isActive())
			{
				this.focusZone.refreshElements();
			}
			else
			{
				this.focusZone.activate();
			}
		},
		disableFocusZone()
		{
			this.focusZone?.deactivate();
		},
		destroyFocusZone()
		{
			this.disableFocusZone();
			this.focusZone = null;
		},
		loc(phraseCode: string): string
		{
			return this.$Bitrix.Loc.getMessage(phraseCode);
		},
	},
	template: `
		<div class="bx-im-list-base__container">
			<slot name="before-scroll"></slot>
			<LoadingState v-if="showMainLoader" />
			<FadeAnimation :duration="200" @afterEnter="enableFocusZone">
				<!-- Compact peek: aria-hidden drops the keyboard-inaccessible scroller from the AT tree (axe scrollable-region-focusable); the nested drawer is the SR-equivalent, mouse clicks still hit the strip. -->
				<div v-if="!showMainLoader" ref="scrollContainer" @scroll="onScroll" @keydown="onRowKeydown" :tabindex="avatarsOnly ? -1 : null" :aria-hidden="avatarsOnly ? 'true' : null" class="bx-im-list-base__scroll-container">
					<slot name="before-list"></slot>
					<slot v-if="isEmptyCollection" name="empty-state" />
					<FixedItemContainer v-if="showPinnedItems" class="bx-im-list-base__pinned_container">
						<template v-for="item in pinnedItems" :key="item.dialogId">
							<slot name="item" :item="item" :onClick="onClick" :onRightClick="onRightClick">
								<BaseRecentItem
									:item="item"
									@click="onClick(item, $event)"
									@click.right="onRightClick(item, $event)"
								/>
							</slot>
						</template>
					</FixedItemContainer>
					<div class="bx-im-list-base__general_container">
						<template v-for="item in generalItems" :key="item.dialogId">
							<slot name="item" :item="item" :onClick="onClick" :onRightClick="onRightClick">
								<BaseRecentItem
									:item="item"
									@click="onClick(item, $event)"
									@click.right="onRightClick(item, $event)"
								/>
							</slot>
						</template>
					</div>
					<LoadingState v-if="showBottomLoader" />
				</div>
			</FadeAnimation>
		</div>
	`,
};
