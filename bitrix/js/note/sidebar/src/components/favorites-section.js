import { BIcon, Outline, Solid } from 'ui.icon-set.api.vue';
import 'ui.icon-set.outline';
import 'ui.icon-set.solid';
import { FocusNavigator } from 'ui.a11y';
import { NoteThemeContext } from 'note.ui.theme-context';
import { hasSubscriptionSurface, SUBSCRIPTION_SCOPE_DOCUMENT } from 'note.ui.document-history';

import {
	FAVORITES_MODE_FAVORITES,
	FAVORITES_MODE_NOTIFICATIONS,
} from '../domain/sidebar-store/shared/constants';
import { favoriteKey } from '../domain/sidebar-store/shared/keys';
import { ExpandTransition } from './expand-transition';
import { FavoriteRow } from './favorite-row';
import { SidebarLoader } from './sidebar-loader';
import { markSectionMotion } from '../utils/drop-motion';

// Distance from the edge of the list at which the next page is asked for.
const SENTINEL_MARGIN = 24;

// Name of the row transition group, and the name used for the one change that carries none: nothing is
// styled for it, so enter and leave are over within a frame.
const ROW_TRANSITION = 'favorite-row';
const ROW_TRANSITION_INSTANT = 'favorite-row-instant';

// Keys of a list of rows, in the order the model holds them - the order a row leaving picks its
// neighbour from. One key per object, the same one the rows are drawn under.
function rowKeys(rows: ?Object[]): string[]
{
	return (Array.isArray(rows) ? rows : []).map((row) => favoriteKey(row.entityType, Number(row.entityId)));
}

// A page: the rows that were there stand where they stood and more follow them. Anything else - a row
// starred, a row gone, a mode switched - reaches the head of the list or takes something out of it.
// The key a row is drawn under, and the only handle on a row the component has once the group reports
// it out.
function rowKey(item: ?Object): string
{
	return `${String(item?.entityType ?? '')}:${String(item?.entityId ?? '')}`;
}

function isAppend(previous: ?Object[], next: ?Object[]): boolean
{
	const before = Array.isArray(previous) ? previous : [];
	const after = Array.isArray(next) ? next : [];
	if (before.length === 0 || after.length <= before.length)
	{
		return false;
	}

	return before.every((row, index) => (
		row.entityType === after[index]?.entityType
		&& Number(row.entityId) === Number(after[index]?.entityId)
	));
}

export const FavoritesSection = {
	name: 'FavoritesSection',
	components: {
		BIcon,
		ExpandTransition,
		FavoriteRow,
		SidebarLoader,
	},
	props: {
		state: { type: Object, required: true },
		actions: { type: Object, required: true },
		messages: { type: Object, required: true },
		selectedDocId: { type: Number, default: null },
		selectedCollectionId: { type: Number, default: null },
		// Handed through to the nested tree rows: the star of a document has one implementation and it
		// lives in the sidebar root.
		isDocumentFavorite: { type: Function, required: true },
		toggleDocumentFavorite: { type: Function, required: true },
	},
	emits: ['open'],
	// The height floor of the section is published by a pass scheduled from appearance hooks only, and
	// a row leaving triggers none of them - so the pass is asked for once the row is out of the DOM.
	inject: {
		noteScheduleTreeMetrics: { default: null },
		// Same bridge the section transition uses, and for the same reason: the share has to stand where
		// the content stands, in the frame the content changes (see the watcher on `items`).
		noteRefreshSectionFloors: { default: null },
	},
	data(): Object
	{
		return {
			rowTransition: ROW_TRANSITION,
			// A mode switch whose list is not read yet: the block holds the height it had until the page
			// lands. See onSelectMode.
			modeSwitchPending: false,
			// The press of a mode, and how many rows of the mode being left are still to be reported out
			// of the group because of it. See onRowLeft.
			modeSwitchPress: false,
			modeSwitchLeaves: 0,
			scrollRaf: 0,
			// The depth popover of a row is teleported out of the panel (which clips it and
			// stands in the way of viewport positioning), so it no longer inherits the design-system
			// context of the application - the block carries the class for it, one subscription for
			// every row instead of one per row.
			themeContextClass: NoteThemeContext.getDesignSystemContext(),
		};
	},
	created(): void
	{
		this.unsubscribeTheme = NoteThemeContext.subscribe((event: Object): void => {
			this.themeContextClass = NoteThemeContext.resolveDesignSystemContext(
				event?.data?.theme ?? NoteThemeContext.get(),
			);
		});
	},
	beforeUnmount(): void
	{
		this.unsubscribeTheme?.();
		this.unsubscribeTheme = null;

		if (this.scrollRaf)
		{
			cancelAnimationFrame(this.scrollRaf);
			this.scrollRaf = 0;
		}
	},
	computed: {
		Outline: (): typeof Outline => Outline,
		Solid: (): typeof Solid => Solid,
		// One section, two modes, two lists: the rows on screen are those of the mode that is on, and the
		// other list keeps its own rows, its own paging and its own error while it waits its turn.
		items(): Object[]
		{
			return this.isNotificationsMode
				? this.state.favorites.subscriptions
				: this.state.favorites.items
			;
		},
		// The row's depth popover is teleported to <body>, so it escapes the panel's stacking context.
		// Alongside the design-system context it carries a marker class that lets sidebar.css lift it
		// above the mobile nav drawer - teleported at its own z-index the popover lands behind the drawer.
		notifyPopoverClass(): string
		{
			return `${this.themeContextClass} note-sidebar-notify-popover`.trim();
		},
		// Kept in the store, not here: the rail of the collapsed panel is drawn instead of this component
		// and opens the block its entry leads to.
		isExpanded(): boolean
		{
			return this.state.favorites.sectionExpanded;
		},
		mode(): string
		{
			return this.state.favorites.mode;
		},
		isNotificationsMode(): boolean
		{
			return this.mode === FAVORITES_MODE_NOTIFICATIONS;
		},
		// Bootstrap flag off the sidebar root state - the same value the rows of the block read.
		notificationsEnabled(): boolean
		{
			return this.state.notificationsEnabled === true;
		},
		// The second mode lists what delivery reaches, and only an article followed with `self` is such
		// a row today - and only while the notifications option is on. Deliberately not narrowed by
		// `hasSubscriptions`: someone who follows nothing yet has to be able to get there and see the
		// empty state, or the mode is out of reach exactly when it is first wanted.
		hasModeSwitch(): boolean
		{
			return hasSubscriptionSurface(SUBSCRIPTION_SCOPE_DOCUMENT, this.notificationsEnabled);
		},
		// Icon over label: the header already carries a glyph and the section title, and the panel is
		// 280px wide at its narrowest. The label of each mode is its accessible name instead.
		modes(): Object[]
		{
			return [
				{
					id: FAVORITES_MODE_FAVORITES,
					label: this.messages.favoritesModeFavorites,
					testId: 'note-sidebar-favorites-mode-favorites',
					icon: this.isNotificationsMode ? Outline.FAVORITE : Solid.FAVORITE,
				},
				{
					id: FAVORITES_MODE_NOTIFICATIONS,
					label: this.messages.favoritesModeNotifications,
					testId: 'note-sidebar-favorites-mode-notifications',
					icon: this.isNotificationsMode ? Solid.NOTIFICATION : Outline.NOTIFICATION,
				},
			];
		},
		// AC-017: the empty notifications list speaks of subscriptions, not of the favorites. The
		// favorites list is empty on screen only while the section is held there by something else (a
		// subscription the user has, or the mode they have just switched away from).
		emptyMessage(): string
		{
			return this.isNotificationsMode
				? this.messages.subscriptionsEmpty
				: this.messages.favoritesEmpty
			;
		},
		loadError(): string | null
		{
			return this.isNotificationsMode
				? this.state.favorites.subscriptionsError
				: this.state.favorites.error
			;
		},
		hasNextPage(): boolean
		{
			return this.isNotificationsMode
				? this.state.favorites.subscriptionsHasNextPage
				: this.state.favorites.hasNextPage
			;
		},
		isLoadingPage(): boolean
		{
			return this.isNotificationsMode
				? this.state.favorites.subscriptionsLoading
				: this.state.favorites.isLoading
			;
		},
		// Whether the list of the mode on screen has been read at all. One property for both modes, so
		// the empty notice below is written once: each mode answers for its own list.
		isListLoaded(): boolean
		{
			return this.isNotificationsMode
				? this.state.favorites.subscriptionsLoaded
				: this.state.favorites.isLoaded
			;
		},
		// "Nothing here" is an answer, and an answer is only given once the list of the mode has been
		// read: the first entry into the notifications mode has its page on the wire, and the notice
		// would say the user follows nothing while the rows they follow are on their way.
		showsEmptyState(): boolean
		{
			return this.loadError === null
				&& this.isListLoaded
				&& !this.isLoadingPage
				&& this.items.length === 0
			;
		},
		// What stands there instead, the way every other section of the panel shows a list it is still
		// reading. A page appended to rows already on screen is not announced: the rows are the answer.
		showsLoader(): boolean
		{
			return this.loadError === null && this.isLoadingPage && this.items.length === 0;
		},
		// The mockup has no empty favorites block: with nothing starred the section is not there.
		// "Nothing starred" means a page the server confirmed empty, not a page still on its way -
		// otherwise the block would blink on every load. A failed load stays, to show its own error.
		isVisible(): boolean
		{
			if (this.loadError !== null)
			{
				return true;
			}

			if (!this.state.favorites.isLoaded)
			{
				return false;
			}

			// Someone who follows articles but has starred none still needs the section: it is the only
			// way into the notifications mode (DTO-02). And once that mode is on, an empty list must not
			// take the section away under the pointer that has just switched to it.
			return this.state.favorites.items.length > 0
				|| this.isNotificationsMode
				|| this.state.favorites.hasSubscriptions
			;
		},
		// What the disclosure of the header points aria-controls at. One favorites block to a panel and one
		// panel to a page, so the id is a constant rather than a per-instance counter.
		listId(): string
		{
			return 'note-sidebar-favorites-list';
		},
	},
	watch: {
		// The freeze of the share ends where it was taken for: the first page of the mode just switched to
		// is in, and the block has a composition to land on. Published a tick later, so the pass runs with
		// the attribute already off the box - the rows arriving have marked the motion by then, and the
		// block travels to its new height once instead of twice.
		isLoadingPage(loading: boolean): void
		{
			if (loading || !this.modeSwitchPending)
			{
				return;
			}

			this.modeSwitchPending = false;
			void this.$nextTick(() => {
				this.noteRefreshSectionFloors?.();
			});
		},
		// Every composition of the block arrives in one render - a mode switch, a page, a row starred
		// elsewhere. The scheduled pass publishes the share a frame later, and in that frame the new rows
		// stood inside the box the previous composition was given: clipped, then stepped to their own
		// height. `flush: 'post'` puts this after the rows are in the DOM and before the frame is painted,
		// so the box is at the content in the same frame the content changes - and nothing is animated
		// about it, which is what makes the filter answer the press instead of playing something first.
		items: [{
			// Before the DOM is patched, so the row that is leaving - and the control inside it holding
			// the focus - is still there to be read. See moveFocusOutOfLeavingRow.
			flush: 'pre',
			handler(next: Object[], previous: Object[]): void
			{
				this.moveFocusOutOfLeavingRow(next, previous);
				this.countRowsLeavingWithTheMode(next, previous);
			},
		}, {
			flush: 'post',
			handler(next: Object[], previous: Object[]): void
			{
				// A row joins or leaves at its full height in one frame, and everything below the block - the
				// knowledge bases among it - stepped a row's worth in that same frame. Marked before the share
				// is published, so the section carries them instead: 275ms, the length every section of the
				// panel moves in. Two changes are left abrupt on purpose. A page appended to the tail arrives
				// while the reader is scrolling the list, and the glide would take the thumb from under the
				// pointer doing the scrolling (it is hidden for the length of a section's motion). And the
				// mode switch answers the press it was given, in the frame of the press.
				// Every row stands the same height, so the block asks for a different one only when it holds a
				// different number of rows. The answer to a press replacing the row it drew provisionally is
				// the same composition over again, and marking that would take the thumb away for nothing.
				const resized = (Array.isArray(next) ? next.length : 0) !== (Array.isArray(previous) ? previous.length : 0);
				if (resized && this.rowTransition !== ROW_TRANSITION_INSTANT && !isAppend(previous, next))
				{
					markSectionMotion(document.querySelector('.sidebar'));
				}

				this.noteRefreshSectionFloors?.();
			},
		}],
	},
	methods: {
		// After the leave transition, so the composition measured no longer counts the row that left: it
		// stays in flow for the length of its fade on purpose.
		onRowLeft(): void
		{
			// Rows of the mode being left go without a fade and without a glide: the switch answers the
			// press it was given. The group reports their leave all the same, and marking it here was the
			// one path that put the panel in motion for a press meant to be abrupt.
			if (this.modeSwitchLeaves > 0)
			{
				this.modeSwitchLeaves -= 1;
			}
			else
			{
				// The row held its place for the length of its fade, so the height the block loses is lost
				// here, a fade later - by which time the mark the removal itself set has run out. Marked
				// again, or the panel would glide the row away and then drop everything below it in one frame.
				markSectionMotion(document.querySelector('.sidebar'));
			}

			this.noteScheduleTreeMetrics?.();
		},
		// Rows of the mode being left go without a fade and without a glide: the switch answers the press
		// it was given. The group reports each of them a frame or two later, and by then nothing on the
		// component still says which press they belong to - so they are counted here, in the one place
		// that holds both compositions, and counted off again as they are reported.
		// A row of both lists at once - an article starred and followed - keeps its key across the switch
		// and never leaves, which is why this counts keys rather than rows.
		// One spelling of the key for the template and for the count above.
		rowKeyOf(item: Object): string
		{
			return rowKey(item);
		},
		countRowsLeavingWithTheMode(next: Object[], previous: Object[]): void
		{
			if (!this.modeSwitchPress)
			{
				return;
			}

			this.modeSwitchPress = false;
			const staying = new Set((Array.isArray(next) ? next : []).map((item: Object) => rowKey(item)));
			this.modeSwitchLeaves = (Array.isArray(previous) ? previous : [])
				.filter((item: Object) => !staying.has(rowKey(item)))
				.length
			;
		},
		// The press that takes a row out of the list stands on that row's own bell (AC-008), so the row
		// going away takes the focus to <body> with it. Run from a pre-flush watcher: the rows on screen
		// are still the previous ones, while the order a neighbour is picked from is the model's - the
		// list is free to have been redrawn since the press, and the removal itself only follows the
		// server's answer. Next row, the previous one for a row that was last, the list itself for a list
		// with nothing left.
		moveFocusOutOfLeavingRow(next: Object[], previous: Object[]): void
		{
			const list = this.$refs.list;
			if (!(list instanceof HTMLElement))
			{
				return;
			}

			const active = FocusNavigator.getActiveElement(list);
			if (active === null || !list.contains(active))
			{
				return;
			}

			const leaving = active.closest('[data-favorite-key]');
			if (!(leaving instanceof HTMLElement))
			{
				return;
			}

			const kept = new Set(rowKeys(next));
			const key = leaving.dataset.favoriteKey;
			if (kept.has(key))
			{
				return;
			}

			const order = rowKeys(previous);
			const index = order.indexOf(key);
			if (index < 0)
			{
				return;
			}

			const neighbour = order.slice(index + 1).find((row) => kept.has(row))
				?? order.slice(0, index).reverse().find((row) => kept.has(row))
				?? null
			;

			this.focusRowNeighbour(list, neighbour, active);
		},
		// The same control of the neighbouring row, so what changes is the place in the list and not what
		// the keyboard is standing on. A row that carries no such control is entered at its first one.
		focusRowNeighbour(list: HTMLElement, neighbour: string | null, active: HTMLElement): void
		{
			const row = neighbour === null
				? null
				: list.querySelector(`[data-favorite-key="${CSS.escape(neighbour)}"]`)
			;
			if (!(row instanceof HTMLElement))
			{
				FocusNavigator.focusContainer(list, { preventScroll: true });

				return;
			}

			const testId = active.dataset.testid;
			const sameControl = testId ? row.querySelector(`[data-testid="${CSS.escape(testId)}"]`) : null;
			const focused = sameControl instanceof HTMLElement
				? FocusNavigator.focusTarget(sameControl)
				: FocusNavigator.focusFirst(row)
			;
			if (focused === null)
			{
				FocusNavigator.focusContainer(list, { preventScroll: true });
			}
		},
		isActiveItem(item: Object): boolean
		{
			return item.entityType === 'collection'
				? Number(item.entityId) === this.selectedCollectionId && !this.selectedDocId
				: Number(item.entityId) === this.selectedDocId
			;
		},
		onToggle(): void
		{
			this.actions.toggleFavoritesSection();
		},
		// Tinted for the mode that is off, filled for the one that is on - the mockup's secondary button.
		modeClass(mode: string): string
		{
			const style = mode === this.mode ? '--style-filled' : '--style-tinted';

			return `favorites-mode ui-btn --air --with-icon ui-btn-xs ${style} ui-btn-collapsed`;
		},
		onSelectMode(mode: string): void
		{
			this.actions.setFavoritesSectionExpanded(true);
			// Rows leave without their fade for this one change: the box lands on the other mode's
			// composition in the same frame, and a row still fading inside it would be a row hanging out
			// of the box.
			this.rowTransition = ROW_TRANSITION_INSTANT;
			// Which rows the press takes off the screen is settled in the watcher below, where both
			// compositions are in hand.
			this.modeSwitchPress = true;
			void this.actions.setFavoritesMode(mode);
			// The mode is on from the call above, so what the block is about to draw is known right here.
			// A mode read before answers in this frame. A mode being read for the first time answers in a
			// few hundred milliseconds, and until then the only height it could publish is the height of
			// the loader - the block would give way to it and come back the moment the rows arrive, two
			// glides against each other for one press. It keeps the height it has instead and lands on the
			// composition of the new mode once, when there is one.
			this.modeSwitchPending = this.isLoadingPage;
			// Only the render the press itself causes is abrupt. The page that follows carries rows the
			// client could not know about, and those still arrive with the fade the block is drawn with.
			void this.$nextTick(() => {
				this.rowTransition = ROW_TRANSITION;
			});
		},
		onRetry(): void
		{
			if (this.isNotificationsMode)
			{
				void this.actions.loadSubscriptionsPage();

				return;
			}

			void this.actions.retryFavorites();
		},
		// The list scrolls inside itself past its share of the panel, so paging is driven from here
		// rather than from the sidebar's tree areas. One measurement per frame: the sentinel check
		// forces a layout flush and the answer cannot change more often than that.
		onListScroll(event: Event): void
		{
			const container = event.currentTarget;
			if (!(container instanceof HTMLElement) || this.scrollRaf)
			{
				return;
			}

			this.scrollRaf = requestAnimationFrame(() => {
				this.scrollRaf = 0;
				this.tryAutoLoad(container);
			});
		},
		tryAutoLoad(container: HTMLElement): void
		{
			this.tryAutoLoadList(container);
			this.tryAutoLoadBranches(container);
		},
		tryAutoLoadList(container: HTMLElement): void
		{
			// A failed page is not asked for again by itself: the sentinel stays in view, so scrolling
			// would keep firing the same request. The next attempt is the user's.
			if (!this.hasNextPage || this.isLoadingPage || this.loadError !== null)
			{
				return;
			}

			const sentinel = container.querySelector('.js-favorites-load-more-sentinel');
			if (!(sentinel instanceof HTMLElement) || !this.isSentinelInView(container, sentinel))
			{
				return;
			}

			void (this.isNotificationsMode
				? this.actions.loadSubscriptionsPage()
				: this.actions.loadFavoritesPage()
			);
		},
		// Branches expanded inside the block page the same way they do in the tree, only their
		// sentinels ride this list instead of a tree area - so they are routed from here, by the
		// namespace the sentinel carries.
		tryAutoLoadBranches(container: HTMLElement): void
		{
			for (const sentinel of container.querySelectorAll('.js-doc-load-more-sentinel'))
			{
				if (!(sentinel instanceof HTMLElement) || !this.isSentinelInView(container, sentinel))
				{
					continue;
				}

				const collectionId = Number(sentinel.dataset.collectionId);
				if (!Number.isInteger(collectionId) || collectionId <= 0)
				{
					continue;
				}

				const rawParentId = sentinel.dataset.parentId || '';
				const parentId = rawParentId === 'root' ? null : Number(rawParentId);
				if (rawParentId !== 'root' && (!Number.isInteger(parentId) || parentId <= 0))
				{
					continue;
				}

				const isShared = sentinel.dataset.treeNamespace === 'shared';
				const hasNext = isShared
					? this.state.hasNextSharedChildren(collectionId, parentId)
					: this.state.hasNextChildren(collectionId, parentId)
				;
				const isLoading = isShared
					? this.state.isSharedChildrenLoading(collectionId, parentId)
					: this.state.isLoadingChildren(collectionId, parentId)
				;
				if (!hasNext || isLoading)
				{
					continue;
				}

				const doc = { collectionId, id: parentId };
				const page = isShared
					? this.actions.loadMoreSharedChildren(doc)
					: this.actions.loadMoreChildren(doc)
				;
				// The next page of a branch arrives without notification states - one request
				// per page brings them, or the new rows would show no bell where a bell belongs.
				void Promise.resolve(page).then(() => this.actions.refreshFavoriteCoverage({
					collectionId,
					parentId,
					expandVia: isShared ? 'accessibleTree' : 'tree',
				}));

				break;
			}
		},
		isSentinelInView(container: HTMLElement, sentinel: HTMLElement): boolean
		{
			const containerRect = container.getBoundingClientRect();
			const rect = sentinel.getBoundingClientRect();

			return !(
				rect.bottom < containerRect.top - SENTINEL_MARGIN
				|| rect.top > containerRect.bottom + SENTINEL_MARGIN
			);
		},
	},
	template: `
		<template v-if="isVisible">
			<!-- The row itself is a plain box holding two controls side by side: the disclosure is a native
			     button, as in every other section header of the panel, and the mode switch stands next to it
			     instead of inside it. The click on the row is kept, so the whole width still opens and
			     closes the block. -->
			<div
				class="sidebar-section-header"
				data-testid="note-sidebar-favorites-section"
				@click="onToggle"
			>
				<button
					type="button"
					class="sidebar-section-header__toggle"
					:aria-expanded="isExpanded.toString()"
					:aria-controls="isExpanded ? listId : null"
					data-testid="note-sidebar-favorites-toggle"
					@click.stop="onToggle"
				>
					<BIcon
						class="sidebar-section-header__glyph"
						:name="Outline.FAVORITE"
						:size="22"
						color="var(--ui-color-accent-main-primary)"
					/>
					<span class="sidebar-section-header__title">{{ messages.favorites }}</span>
				</button>
				<span
					v-if="hasModeSwitch"
					class="sidebar-section-header__modes"
					role="group"
					:aria-label="messages.favoritesModeSwitch"
					data-testid="note-sidebar-favorites-mode-switch"
				>
					<button
						v-for="item in modes"
						:key="item.id"
						type="button"
						:class="modeClass(item.id)"
						:title="item.label"
						:aria-label="item.label"
						:aria-pressed="(item.id === mode).toString()"
						:aria-controls="isExpanded ? listId : null"
						:data-testid="item.testId"
						@click.stop="onSelectMode(item.id)"
					>
						<BIcon :name="item.icon" :size="16" />
					</button>
				</span>
			</div>
			<ExpandTransition>
				<!-- Two elements, the same pair every section of the panel is built from: the outer one is
				     what the height animation owns, the inner one is what scrolls. One element in both
				     roles is what set this block apart: the animation hides the overflow of the element it
				     animates, and that took the scrolling away from under the sticky row controls for the
				     length of every open and close. -->
				<div
					v-if="isExpanded"
					:id="listId"
					ref="list"
					class="collection-list favorites-list"
					:data-floor-frozen="modeSwitchPending ? '' : null"
				>
					<!-- The gap a dragged row would go into is resolved from the pointer against the whole
					     area, so the area, not the row, owns the drag-over and the drop. -->
					<div
						class="tree-scroll tree-scroll--favorites"
						@scroll.passive="onListScroll"
						@dragover="actions.onFavoriteListDragOver($event)"
						@drop="actions.onFavoriteListDrop($event)"
					>
					<!-- Beside the rows, not among them: the box below is as wide as its widest row, and a
					     line of prose in there set the width of the whole area - the message was cut off and
					     the area grew a horizontal bar. This is where the other sections keep theirs. -->
					<!-- The live region is the holder, which stands whether the list failed or not, rather than
					     the message, which does not: a region a screen reader met only at the moment it filled
					     is a region whose first message is dropped - and the first failure of a list is exactly
					     the one nothing else announces. Its content is the error of the mode that is on, so
					     nothing is said again while the same mode is redrawn. -->
					<div role="status" data-testid="note-sidebar-favorites-status">
						<div v-if="loadError !== null" class="sidebar-muted sidebar-muted--flow favorites-empty">
							{{ loadError }}
							<button type="button" class="favorites-retry" data-testid="note-sidebar-favorites-retry" @click="onRetry">
								{{ messages.favoritesRetry }}
							</button>
						</div>
					</div>
					<div
						v-if="showsEmptyState"
						class="sidebar-muted sidebar-muted--flow favorites-empty"
					>{{ emptyMessage }}</div>
					<div class="tree-scroll__inner">
					<div v-if="showsLoader" class="sidebar-muted">
						<SidebarLoader :level="0" />
					</div>
					<!-- A row appearing or leaving is smoothed over, nothing more: no wrapper tag, so the
					     structure the drag, the scroll sentinel and the height floors rest on is untouched. -->
					<TransitionGroup :name="rowTransition" @after-leave="onRowLeft">
						<FavoriteRow
							v-for="item in items"
							:key="rowKeyOf(item)"
							:item="item"
							:state="state"
							:actions="actions"
							:messages="messages"
							:is-active="isActiveItem(item)"
							:popover-class="notifyPopoverClass"
							:is-document-favorite="isDocumentFavorite"
							:toggle-document-favorite="toggleDocumentFavorite"
							@open="$emit('open', $event)"
						/>
					</TransitionGroup>
					<div
						v-if="hasNextPage"
						class="doc-load-more-sentinel js-favorites-load-more-sentinel"
						aria-hidden="true"
					></div>
					</div>
					</div>
				</div>
			</ExpandTransition>
			<div class="sidebar-section-divider" aria-hidden="true"></div>
		</template>
	`,
};
