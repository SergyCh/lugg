import { LiveAnnouncer } from 'ui.a11y';
import { BIcon, Outline, Solid } from 'ui.icon-set.api.vue';
import 'ui.icon-set.outline';
import 'ui.icon-set.solid';
import {
	hasSubscriptionSurface,
	isShippedSubscriptionMode,
	SubscriptionBellView,
	SUBSCRIPTION_MODE_MUTED,
	SUBSCRIPTION_MODE_SUBTREE,
	SUBSCRIPTION_SCOPE_COLLECTION,
	SUBSCRIPTION_SCOPE_DOCUMENT,
} from 'note.ui.document-history';

import { KeyboardMove } from '../application/keyboard-move-service';
import { FAVORITES_MODE_NOTIFICATIONS } from '../domain/sidebar-store/shared/constants';
import { favoriteKey } from '../domain/sidebar-store/shared/keys';
import { rowNameReserve } from '../utils/row-controls';
import { restoreRowFocus } from '../utils/row-focus';
import { queueMove } from '../utils/move-queue';
import { ExpandTransition } from './expand-transition';
import { SidebarLoader } from './sidebar-loader';
import { TreeNode } from './tree-node';

// The order of the block is the reader's own, and until now it could only be changed by dragging.
const MOVE_BY_KEY = Object.freeze({
	ArrowUp: KeyboardMove.UP,
	ArrowDown: KeyboardMove.DOWN,
});
const MOVE_SHORTCUTS = 'Control+Shift+ArrowUp Control+Shift+ArrowDown';

// What a branch row with no record of its own reads as - see nestedNotifyState.
const NESTED_NOTIFY_EMPTY = Object.freeze({
	subscribed: false,
	mode: null,
	muted: false,
	inherited: false,
});

// One row of the favorites block. The row carries no URL - the address is built here,
// exactly as it is for every other tree row. A row with nested documents opens into its branch: the
// branch is read from the namespace the server named in expandVia, and drawn by the tree's own row
// component so nested rows behave like tree rows, stars included.
export const FavoriteRow = {
	name: 'FavoriteRow',
	components: {
		BIcon,
		ExpandTransition,
		SidebarLoader,
		SubscriptionBellView,
		TreeNode,
	},
	props: {
		item: { type: Object, required: true },
		state: { type: Object, required: true },
		actions: { type: Object, required: true },
		messages: { type: Object, required: true },
		isActive: { type: Boolean, default: false },
		// Design-system context for the teleported depth popover - see FavoritesSection.
		popoverClass: { type: String, default: '' },
		// The star of a nested row: one implementation, handed down from the sidebar root the same way
		// the tree hands it to TreeNode.
		isDocumentFavorite: { type: Function, required: true },
		toggleDocumentFavorite: { type: Function, required: true },
	},
	inject: {
		noteScheduleTreeMetrics: { default: null },
		// The base of the addresses of the circuit the shell runs in; the combat one by
		// default, so nothing changes where no base is provided.
		noteRouterBase: { default: '/note/' },
	},
	// The same pair of hooks a tree row keeps, and for the same reason: the title is capped against the
	// visible right edge by a measure pass in the sidebar root, and only the row knows when it appeared
	// or when its controls changed width. Rows of the block change without the root re-rendering - a
	// page loaded, the mode switched - and an uncapped title runs on under the star.
	mounted(): void
	{
		this.noteScheduleTreeMetrics?.();
	},
	updated(): void
	{
		this.noteScheduleTreeMetrics?.();
	},
	emits: ['open'],
	computed: {
		Outline: (): typeof Outline => Outline,
		Solid: (): typeof Solid => Solid,
		isCollection(): boolean
		{
			return this.item.entityType === 'collection';
		},
		// Which of the two lists this row stands in (STATE-01). The rows are the same component in both,
		// and what the mode changes is what the row may be DONE to: the notifications list carries no
		// membership of the favorites and no order of its own.
		isNotificationsMode(): boolean
		{
			return this.state.favorites.mode === FAVORITES_MODE_NOTIFICATIONS;
		},
		href(): string
		{
			const id = Number(this.item?.entityId);
			if (!Number.isFinite(id) || id <= 0)
			{
				return '';
			}

			return this.isCollection
				? `${this.noteRouterBase}workspace/${id}/`
				: `${this.noteRouterBase}document/${id}/`
			;
		},
		// Scope the row's subscription is written in: the map of shipped modes is read per scope, and
		// a knowledge base and a document are two different scopes of it.
		notifyScope(): string
		{
			return this.isCollection ? SUBSCRIPTION_SCOPE_COLLECTION : SUBSCRIPTION_SCOPE_DOCUMENT;
		},
		// MODES-01 / Q-1: a direct row in a shipped mode, and only that. A row of a mode outside the
		// shipping delivers nothing, so reading it as on would promise notifications that never arrive -
		// it reads as off instead, and one press rewrites it into the shipped mode (set() upserts).
		// Derived from the row's own fields rather than taken from the DTO's `notified`, which the
		// server now answers by this very rule: a page cached before the rule changed still draws right.
		isNotified(): boolean
		{
			return this.item?.notify?.subscribed === true
				&& isShippedSubscriptionMode(this.notifyScope, this.item?.notify?.mode)
			;
		},
		notifyLabel(): string
		{
			if (this.isMuted)
			{
				return this.messages.notifyOn;
			}

			return this.isNotified ? this.messages.notifyOff : this.messages.notifyOn;
		},
		// Coverage from above is a state of the row only while `muted` is shipped: the inherited and muted
		// layouts of the control exist to suppress that coverage, and coverage nothing can suppress has
		// nothing to offer. Read from the map, like the gate of the nested rows and the one of the bell of
		// the activity line, so returning `muted` to the shipping brings the state back by itself - same
		// rule and same terms as SubscriptionBellComponent.isCovered.
		isCovered(): boolean
		{
			return this.item?.notify?.inherited === true
				&& isShippedSubscriptionMode(this.notifyScope, SUBSCRIPTION_MODE_MUTED)
			;
		},
		// Only while there is coverage to suppress: the negative row survives the covering subscription
		// being switched off, and on its own it mutes nothing (same rule in SubscriptionBellView), so a
		// mute outside the shipping reads as plain "off" instead of drawing a third state `aria-pressed`
		// has no way to tell apart.
		isMuted(): boolean
		{
			return this.item?.notify?.muted === true && this.isCovered;
		},
		// Room the title leaves before the visible right edge, by the same rule the tree rows follow: the
		// star of a block row never hides, and a bell with something to say stays next to it. A bell that
		// only shows under the pointer gets nothing - it may cover the tail of the title.
		nameReserve(): string
		{
			// Q-2: the previous rule without the `muted` term, and only where a bell is offered at all -
			// a row that carries none holds no room for one. A row of the notifications mode holds no star
			// either (AC-015), so it leaves the room a plain row does.
			return rowNameReserve({
				isFavorite: this.isFavoriteRow,
				hasBell: this.hasNotifyBell && this.isNotified,
			});
		},
		notifyIcon(): string
		{
			if (this.isMuted)
			{
				return Outline.NOTIFICATION_OFF;
			}

			return this.isNotified ? Solid.NOTIFICATION : Outline.NOTIFICATION;
		},
		// The star of the row. A row of the favorites list is in it by construction; a row of the
		// notifications list may or may not be, and the answer is the index every list and the tree
		// share (fed from `isFavorite` of DTO-01, so a page nobody loaded cannot make it read false).
		isFavoriteRow(): boolean
		{
			return !this.isNotificationsMode
				|| this.state.favorites.isFavorite(this.item.entityType, Number(this.item.entityId))
			;
		},
		// Bootstrap flag off the sidebar root state - with the notifications option off the block has
		// no bells at all, neither on its rows nor inside their branches.
		notificationsEnabled(): boolean
		{
			return this.state.notificationsEnabled === true;
		},
		// MODES-01: a bell is offered only where the shipping has a mode to write and the option
		// leaves the feature on. An article is followed with `self`, so its row carries one; a
		// knowledge base is subscribed with `all` alone and `all` is not shipped, so its row carries
		// no bell whatever the option says. Read from the policy, so widening the shipping brings the
		// bell back without touching this component.
		hasNotifyBell(): boolean
		{
			return hasSubscriptionSurface(this.notifyScope, this.notificationsEnabled);
		},
		// A row with nested documents has a depth to choose, so its bell opens the popover of
		// the editor. Everything else - a document with nothing under it, a knowledge base - is one press.
		// A depth is a `subtree` row, and while that mode is not shipped there is nothing to choose: the
		// row takes the plain toggle form the block already has.
		hasNotifyDepth(): boolean
		{
			return !this.isCollection
				&& this.item?.hasChildren === true
				&& isShippedSubscriptionMode(SUBSCRIPTION_SCOPE_DOCUMENT, SUBSCRIPTION_MODE_SUBTREE)
			;
		},
		// The state surface the control draws from. The control is presentational and normalizes nothing
		// itself, so both of its hosts owe it the same shape, already brought to the shipped modes: this
		// is SubscriptionBellComponent.bellState written over the DTO of the row instead of over the
		// component's own fields. Handing the raw `notify` over instead would let a row of an unshipped
		// mode light the bell up here while the activity line reads the very same row as off.
		bellState(): Object
		{
			const notify = this.item?.notify ?? null;
			const inherited = notify?.inherited === true;

			return {
				mode: this.isNotified ? String(notify?.mode || '') : null,
				subscribed: this.isNotified,
				muted: this.isMuted,
				inherited: this.isCovered,
				inheritedSource: inherited ? String(notify?.inheritedSource || '') : null,
				inheritedTitle: inherited ? String(notify?.inheritedTitle || '') : '',
			};
		},
		isNotifySaving(): boolean
		{
			return this.state.favorites.isNotifyPending(this.item.entityType, Number(this.item.entityId));
		},
		// hasChildren is the whole answer about the chevron of a document; a branch already read
		// keeps it after the last child left, so the row can still be closed. A knowledge base carries its
		// chevron whether it holds anything or not - the row it has in the knowledge-bases block does, and
		// one base is not to be drawn two ways in one panel.
		canExpand(): boolean
		{
			return this.isCollection || this.item?.hasChildren === true || this.children.length > 0;
		},
		isExpanded(): boolean
		{
			return this.state.favorites.isExpanded(this.item.entityType, Number(this.item.entityId));
		},
		expandLabel(): string
		{
			return this.isExpanded ? this.messages.favoriteCollapse : this.messages.favoriteExpand;
		},
		// [P2] Scope of every expansion inside this row's branch. A document starred twice - as a row of
		// its own and as a descendant of another row - must open in one place without opening in the
		// other, and the scope is what tells the two places apart (see favoriteExpandKey).
		rowScope(): string
		{
			return favoriteKey(this.item.entityType, Number(this.item.entityId));
		},
		// Expansion of the documents inside THIS branch, in the shape TreeNode reads it.
		branchExpandedDocs(): Object
		{
			return this.state.favorites.expandedDocsByRow[this.rowScope] ?? {};
		},
		// expandVia: a document seen only through a personal grant lives in the accessible-tree
		// namespace, and the regular branch action would turn its owner down.
		isSharedBranch(): boolean
		{
			return !this.isCollection && this.item?.expandVia === 'accessibleTree';
		},
		// A knowledge base opens its root branch, a document its own.
		branchCollectionId(): number
		{
			return Number(this.isCollection ? this.item.entityId : this.item.collectionId);
		},
		branchParentId(): number | null
		{
			return this.isCollection ? null : Number(this.item.entityId);
		},
		children(): Object[]
		{
			return this.getBranchChildren(this.branchCollectionId, this.branchParentId);
		},
		isBranchLoading(): boolean
		{
			return this.isBranchChildrenLoading(this.branchCollectionId, this.branchParentId);
		},
		hasNextBranchPage(): boolean
		{
			return this.hasNextBranchChildren(this.branchCollectionId, this.branchParentId);
		},
		// The top-level row of the block owns no scope: its place IS the scope of everything below it.
		branchError(): string | null
		{
			return this.state.favorites.branchError(this.item.entityType, Number(this.item.entityId));
		},
		// Routes the load-more sentinel of the branch to the loader of the matching namespace.
		treeNamespace(): string
		{
			return this.isSharedBranch ? 'shared' : 'collection';
		},
		sentinelParentId(): string
		{
			return this.branchParentId === null ? 'root' : String(this.branchParentId);
		},
		// Order is a property of the favorites list alone: the subscriptions list keeps none, so there is
		// nothing for its rows to be reordered against.
		canDrag(): boolean
		{
			// A row the server has not named yet has no id to reorder by: the order is written in row ids.
			return !this.isNotificationsMode && this.item?.isProvisional !== true;
		},
		moveShortcuts(): string | null
		{
			return this.canDrag ? MOVE_SHORTCUTS : null;
		},
		isDragSource(): boolean
		{
			const dragItem = this.state.favorites.dragItem;

			return Boolean(dragItem) && Number(dragItem.id) === Number(this.item.id);
		},
		isDropTarget(): boolean
		{
			const target = this.state.favorites.dropTarget;

			return Boolean(target) && Number(target.id) === Number(this.item.id);
		},
		dropClass(): string
		{
			if (!this.isDropTarget)
			{
				return '';
			}

			if (this.state.favorites.dropTarget.placement === 'before')
			{
				return 'is-drop-before';
			}

			// An open branch stands between this row and the next one: the line goes under the branch,
			// drawn on the wrapper, or it would promise a gap where there is none.
			return this.isExpanded ? '' : 'is-drop-after';
		},
		isDropAfterExpanded(): boolean
		{
			return this.isDropTarget
				&& this.state.favorites.dropTarget.placement === 'after'
				&& this.isExpanded
			;
		},
		canEditNestedDocument(): Function
		{
			return this.isSharedBranch ? this.actions.canEditSharedDocument : this.actions.canEditDocument;
		},
		canManageNestedDocument(): Function
		{
			return this.isSharedBranch ? this.actions.canManageSharedDocument : this.actions.canManageDocument;
		},
	},
	methods: {
		// One read path per namespace, shared by the row and by every level under it.
		getBranchChildren(collectionId: number, parentId: number | null): Object[]
		{
			return this.isSharedBranch
				? this.state.getSharedChildren(collectionId, parentId)
				: this.state.getChildren(collectionId, parentId)
			;
		},
		isBranchChildrenLoading(collectionId: number, parentId: number | null): boolean
		{
			return this.isSharedBranch
				? this.state.isSharedChildrenLoading(collectionId, parentId)
				: this.state.isLoadingChildren(collectionId, parentId)
			;
		},
		hasNextBranchChildren(collectionId: number, parentId: number | null): boolean
		{
			return this.isSharedBranch
				? this.state.hasNextSharedChildren(collectionId, parentId)
				: this.state.hasNextChildren(collectionId, parentId)
			;
		},
		async onMoveKeyDown(event: KeyboardEvent): Promise<void>
		{
			if (!this.canDrag || !event.ctrlKey || !event.shiftKey || event.altKey || event.metaKey)
			{
				return;
			}

			const direction = MOVE_BY_KEY[event.key] ?? null;
			if (direction === null)
			{
				return;
			}

			event.preventDefault();

			// A held key would queue a move per repeat, and the row would keep travelling long after
			// the hand let go.
			if (event.repeat)
			{
				return;
			}

			await queueMove(async () => {
				const result = await this.actions.moveFavoriteByKeyboard(
					this.state.favorites.items,
					this.item,
					direction,
				);
				await this.$nextTick();
				this.restoreMovedRowFocus();
				LiveAnnouncer.announce(this.moveAnnouncement(result), 'assertive');
			});
		},
		moveAnnouncement(result: Object | null): string
		{
			if (result === null)
			{
				return this.messages.keyboardMoveEdge;
			}

			const phrase = result.direction === KeyboardMove.UP
				? this.messages.keyboardFavoriteMovedUp
				: this.messages.keyboardFavoriteMovedDown
			;

			return String(phrase).replace('#TITLE#', String(this.item.title ?? ''));
		},
		restoreMovedRowFocus(): void
		{
			restoreRowFocus(`[data-favorite-row-id="${Number(this.item.id)}"] .favorite-row__title`);
		},
		onOpen(event: MouseEvent): void
		{
			// Modifier keys, middle and right click stay native - same rule as tree rows.
			if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
			{
				return;
			}

			event.preventDefault();
			this.$emit('open', this.item);
		},
		onDragStart(event: DragEvent): void
		{
			if (!this.canDrag)
			{
				event.preventDefault();

				return;
			}

			this.actions.startFavoriteDrag(this.item, event);
		},
		onToggleFavorite(): void
		{
			void this.actions.toggleFavorite(
				{
					entityType: this.item.entityType,
					entityId: Number(this.item.entityId),
				},
				// What the row already knows about the article, so the favorites list draws it at once
				// instead of after a read - the same hint a tree row hands over, and the row of either
				// list carries every field of it (DTO-01).
				{
					title: String(this.item.title ?? ''),
					collectionId: Number(this.item.collectionId),
					parentId: this.item.parentId ?? null,
					hasChildren: this.item.hasChildren === true,
					expandVia: this.item.expandVia,
				},
			);
		},
		notifyTarget(): Object
		{
			return { entityType: this.item.entityType, entityId: Number(this.item.entityId) };
		},
		onToggleNotify(): void
		{
			void this.actions.toggleFavoriteNotify(this.notifyTarget());
		},
		onSelectNotifyMode(mode: string): void
		{
			void this.actions.setFavoriteNotify(this.notifyTarget(), mode);
		},
		onClearNotify(): void
		{
			void this.actions.clearFavoriteNotify(this.notifyTarget());
		},
		// A document of the branch keeps only what it is allowed to do there: mute what
		// reaches it and lift that mute. The depth of the subscription above it is not its to change.
		nestedNotifyState(doc: Object): Object | null
		{
			// The only source of a bell for a row of the branch: no state, no bell, no room held for one.
			// Nothing else in tree-node has to know about the gate. Since the split a nested article takes
			// a subscription of its own (`self`, shipped) rather than only a `muted` override of coverage
			// from above, so the question is the same one the rows of the block and the activity line ask:
			// does a subscription surface exist here at all.
			if (!hasSubscriptionSurface(SUBSCRIPTION_SCOPE_DOCUMENT, this.notificationsEnabled))
			{
				return null;
			}

			// A branch row the block knows nothing about is not "no bell" but "not subscribed": the whole
			// point of the split is that an article outside the list can be followed. The empty state is a
			// shared frozen object, so a row that stays unsubscribed keeps returning the same one.
			return this.state.favorites.notifyOf('document', Number(doc?.id)) ?? NESTED_NOTIFY_EMPTY;
		},
		onToggleNestedNotify(doc: Object): void
		{
			void this.actions.toggleFavoriteNotify({ entityType: 'document', entityId: Number(doc?.id) });
		},
		onToggleExpanded(): void
		{
			void this.actions.toggleFavoriteExpanded(this.item);
		},
		onRetryBranch(): void
		{
			void this.actions.retryFavoriteBranch(this.item);
		},
		// A nested row expands in the block's space too, along the path of the row it hangs under -
		// `scope` is what keeps that path apart from the same document's other places in the block.
		nestedTarget(doc: Object): Object
		{
			return {
				entityType: 'document',
				entityId: Number(doc?.id),
				collectionId: Number(doc?.collectionId),
				expandVia: this.isSharedBranch ? 'accessibleTree' : 'tree',
				scope: this.rowScope,
			};
		},
		onToggleNested(doc: Object): void
		{
			void this.actions.toggleFavoriteExpanded(this.nestedTarget(doc));
		},
		// Read and written under one key: the branch of a nested row fails in this row's scope.
		nestedBranchError(doc: Object): string | null
		{
			return this.state.favorites.branchError('document', Number(doc?.id), this.rowScope);
		},
		onRetryNested(doc: Object): void
		{
			void this.actions.retryFavoriteBranch(this.nestedTarget(doc));
		},
		onOpenNested(doc: Object): void
		{
			void this.actions.openDocumentFromTree(doc);
		},
		onPrefetchNested(doc: Object): void
		{
			if (this.isSharedBranch)
			{
				this.actions.prefetchSharedDocumentChildren(doc);

				return;
			}

			this.actions.prefetchDocumentChildren(doc);
		},
	},
	// data-favorite-key: the key of the object the row stands for, carried by the holder rather than by
	// the row itself - a control inside the branch opened under it belongs to this row as much as its own
	// bell does, and the section reads the key off whatever holds the focus when a row leaves the list.
	// The template holds one root element and no comment above it: a row is a child of a TransitionGroup,
	// which takes single elements only.
	template: `
		<div
			class="favorite-item"
			:class="{ 'is-favorite-drop-after': isDropAfterExpanded }"
			:data-favorite-key="rowScope"
		>
			<div
				class="favorite-row"
				:class="[{ 'is-active': isActive, 'is-drag-source': isDragSource }, dropClass]"
				:data-favorite-row-id="item.id"
				:draggable="canDrag"
				@dragstart="onDragStart($event)"
				@dragend="actions.endFavoriteDrag()"
			>
				<!-- Holder of the highlight, the same one the knowledge-base and document rows carry: it
				     doubles as the row's leading inset and keeps the fill glued to the visible left edge. -->
				<span class="favorite-row__pill" aria-hidden="true"><span class="favorite-row__pill-fill"></span></span>
				<button
					v-if="canExpand"
					type="button"
					class="favorite-row__disclosure"
					:class="{ 'is-expanded': isExpanded }"
					:title="expandLabel"
					:aria-label="expandLabel"
					:aria-expanded="isExpanded.toString()"
					data-testid="note-sidebar-favorite-disclosure"
					@click.stop="onToggleExpanded"
				>
					<BIcon :name="Outline.CHEVRON_RIGHT_L" :size="16" color="var(--ui-color-base-1)" />
				</button>
				<span v-else class="favorite-row__disclosure-spacer" aria-hidden="true"></span>
				<span
					v-if="isCollection"
					class="favorite-row__icon favorite-row__icon--collection note-collection-glyph"
					aria-hidden="true"
				></span>
				<BIcon v-else class="favorite-row__icon" :name="Outline.FILE" :size="18" />
				<a
					class="favorite-row__title"
					:data-kb-name="nameReserve"
					:href="href"
					:title="item.title"
					:aria-keyshortcuts="moveShortcuts"
					draggable="false"
					data-testid="note-sidebar-favorite-title"
					@click="onOpen($event)"
					@keydown="onMoveKeyDown"
				>{{ item.title }}</a>
				<!-- The same holder the tree rows use, so both are pinned to the visible right edge of the
				     one scroll area they share. In the flow they were pinned to the edge of the content
				     instead, and the two drifted apart by a few pixels the moment a nested row made the
				     block scroll sideways. -->
				<span class="tree-actions-anchor">
				<span class="favorite-row__actions">
					<!-- Depth to choose - the popover of the editor, one and the same control.
					     Nothing to choose - one press. -->
					<SubscriptionBellView
						v-if="hasNotifyBell && hasNotifyDepth"
						:state="bellState"
						:is-saving="isNotifySaving"
						:messages="messages.notifyPopover"
						test-id="note-sidebar-favorite-notify"
						trigger-class="favorite-row__btn favorite-row__btn--notify"
						active-class="is-on"
						muted-class="is-muted"
						teleport-to="body"
						:popover-class="popoverClass"
						icon-class="favorite-row__btn-icon"
						@select-mode="onSelectNotifyMode"
						@unsubscribe="onClearNotify"
						@mute="onSelectNotifyMode('muted')"
						@resume="onClearNotify"
					/>
					<button
						v-else-if="hasNotifyBell"
						type="button"
						class="favorite-row__btn favorite-row__btn--notify"
						:class="{ 'is-on': isNotified, 'is-muted': isMuted }"
						:title="notifyLabel"
						:aria-label="messages.notifyState"
						:aria-pressed="isNotified.toString()"
						data-testid="note-sidebar-favorite-notify"
						@click.stop="onToggleNotify"
					>
						<BIcon :name="notifyIcon" :size="16" />
					</button>
					<!-- Both facts about the article are managed from the row, in either mode: they are
					     independent since the split, and a row of the notifications list that could not be
					     starred was the old coupling left in the interface. The nested rows of the branch
					     have always offered both. -->
					<button
						type="button"
						class="favorite-row__btn favorite-row__btn--favorite"
						:class="{ 'is-on': isFavoriteRow }"
						:title="isFavoriteRow ? messages.favoriteOff : messages.favoriteOn"
						:aria-label="messages.favoriteState"
						:aria-pressed="isFavoriteRow.toString()"
						data-testid="note-sidebar-favorite-star"
						@click.stop="onToggleFavorite"
					>
						<BIcon :name="isFavoriteRow ? Solid.FAVORITE : Outline.FAVORITE" :size="16" />
					</button>
				</span>
				</span>
			</div>
			<ExpandTransition :loading="isBranchLoading">
			<div v-if="isExpanded" class="favorite-branch">
				<ul class="tree-branch">
					<!-- Level 1, the same level a knowledge base gives its own root documents: the row above
					     stands where a knowledge-base row stands (its chevron on the left edge of the block),
					     not where a first-level document does. Handing the children the level they have in the
					     tree put them 43px from their parent's chevron instead of 20 and left the guide line
					     running down empty space. -->
					<tree-node
						v-for="child in children"
						:key="child.id"
						:doc="child"
						:level="1"
						:selected-doc-id="state.selectedDocId"
						:expanded-docs="branchExpandedDocs"
						:get-children="getBranchChildren"
						:is-loading-children="isBranchChildrenLoading"
						:has-next-children="hasNextBranchChildren"
						:can-edit-document="canEditNestedDocument"
						:can-manage-document="canManageNestedDocument"
						:is-document-favorite="isDocumentFavorite"
						:toggle-document-favorite="toggleDocumentFavorite"
						:notify-state-of="nestedNotifyState"
						:toggle-notify="onToggleNestedNotify"
						:branch-error-of="nestedBranchError"
						:messages="messages"
						:tree-namespace="treeNamespace"
						row-context="favorites"
						@toggle="onToggleNested"
						@open="onOpenNested"
						@prefetch-children="onPrefetchNested"
						@retry-branch="onRetryNested"
					/>
					<li v-if="isBranchLoading" class="sidebar-muted">
						<SidebarLoader :level="1" />
					</li>
					<li
						v-if="hasNextBranchPage"
						class="doc-load-more-sentinel js-doc-load-more-sentinel"
						:data-collection-id="branchCollectionId"
						:data-parent-id="sentinelParentId"
						:data-tree-namespace="treeNamespace"
						aria-hidden="true"
					/>
				</ul>
				<!-- The failure of one branch stays in its own row. An empty branch is not a
				     failure: personal grants can leave a branch with nothing visible in it. -->
				<div v-if="branchError !== null" class="favorites-empty">
					{{ branchError }}
					<button type="button" class="favorites-retry" data-testid="note-sidebar-favorite-branch-retry" @click="onRetryBranch">
						{{ messages.favoritesRetry }}
					</button>
				</div>
			</div>
			</ExpandTransition>
		</div>
	`,
};
