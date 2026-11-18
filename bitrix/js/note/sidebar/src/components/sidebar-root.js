import { TreeNode } from './tree-node';
import { SidebarSearchRow } from './sidebar-search-row';
import { SidebarFooter } from './sidebar-footer';
import { SidebarLoader } from './sidebar-loader';
import { ExpandTransition } from './expand-transition';
import { Dom, Event, Loc, Type } from 'main.core';
import { BIcon } from 'ui.icon-set.api.vue';
import 'ui.icon-set.outline';
import { NoteAnalytics } from 'note.analytics';
import type { Collection } from '../type';

export const SidebarRootComponent = {
	name: 'SidebarRootComponent',
	components: {
		TreeNode,
		SidebarSearchRow,
		SidebarFooter,
		SidebarLoader,
		BIcon,
		ExpandTransition,
	},
	props: {
		state: { type: Object, required: true },
		actions: { type: Object, required: true },
		messages: { type: Object, required: true },
		themeActions: { type: Object, default: null },
	},
	data()
	{
		return {
			isSidebarResizing: false,
			sidebarResizeStartX: 0,
			sidebarResizeStartWidth: 0,
			renameCollectionCancelled: false,
			dragAutoScrollRaf: 0,
			dragAutoScrollSpeed: 0,
			dragLastClientX: 0,
			dragLastClientY: 0,
			dragOverCaptureHandler: null,
			dragScrollDuringDrag: null,
			dispatchingSyntheticDragOver: false,
			sidebarScrollRaf: 0,
			sharedSentinelObserver: null,
			observedSharedSentinel: null,
			sharedSentinelVisible: false,
			sharedPumpRunning: false,
		};
	},
	mounted()
	{
		const content = this.$refs.sidebarContent;
		if (content)
		{
			this.dragOverCaptureHandler = (event) => this.onDragOverCapture(event);
			content.addEventListener('dragover', this.dragOverCaptureHandler, true);
			this.dragScrollDuringDrag = () => this.onScrollDuringDrag();
			content.addEventListener('scroll', this.dragScrollDuringDrag, { passive: true });

			// The accessible-tree section can page through windows that yield nothing showable (rows
			// the user is denied, or nodes deep inside an already-shared subtree). While that lasts
			// the section renders empty, so it never scrolls and the scroll-driven sentinel check can
			// never fire — paging would stop with a live cursor. Visibility, unlike scrolling, still
			// reports the sentinel, so an empty section keeps paging exactly while it is on screen.
			if (typeof IntersectionObserver === 'function')
			{
				this.sharedSentinelObserver = new IntersectionObserver(
					(entries) => {
						this.sharedSentinelVisible = entries.some((entry) => entry.isIntersecting);
						void this.pumpSharedSection();
					},
					{ root: content, rootMargin: '24px' },
				);
				this.syncSharedSentinelObserver();
			}
		}
	},
	updated()
	{
		// The sentinel is v-if'd on sharedHasNextPage and re-created with the section, so the
		// observed node has to be re-pointed after a render. Cheap: one querySelector and an
		// identity check.
		this.syncSharedSentinelObserver();
	},
	beforeUnmount()
	{
		this.clearSidebarResizeState();
		this.stopDragAutoScroll();
		if (this.sidebarScrollRaf)
		{
			cancelAnimationFrame(this.sidebarScrollRaf);
			this.sidebarScrollRaf = 0;
		}
		if (this.sharedSentinelObserver)
		{
			this.sharedSentinelObserver.disconnect();
			this.sharedSentinelObserver = null;
			this.observedSharedSentinel = null;
			this.sharedSentinelVisible = false;
		}
		const content = this.$refs.sidebarContent;
		if (content && this.dragOverCaptureHandler)
		{
			content.removeEventListener('dragover', this.dragOverCaptureHandler, true);
		}
		if (content && this.dragScrollDuringDrag)
		{
			content.removeEventListener('scroll', this.dragScrollDuringDrag);
		}
	},
	computed: {
		displayedCollections(): Object[]
		{
			return this.state.collections;
		},
		displayedLoading(): boolean
		{
			return this.state.collectionsLoading;
		},
		childrenGetter(): Function
		{
			return this.state.getChildren;
		},
	},
	watch: {
		'state.renamingCollectionId': function(value)
		{
			this.renameCollectionCancelled = false;
			if (value !== null)
			{
				this.$nextTick(() => {
					const input = this.$refs[`renameCollectionInput-${value}`];
					const el = Array.isArray(input) ? input[0] : input;
					if (el)
					{
						el.focus();
						el.select();
					}
				});
			}
		},
		// A load already in flight makes the pump a no-op, and the sentinel stays visible without
		// changing state, so nothing would re-arm it. Its completion is that re-arm.
		'state.sharedLoading': function(value)
		{
			if (!value)
			{
				void this.pumpSharedSection();
			}
		},
	},
	methods: {
		onSearchNavigateDocument(payload): void
		{
			const documentId = Number(payload?.documentId);
			if (documentId > 0)
			{
				// Direct click on a quick-search result.
				NoteAnalytics.documentViewed('search');
				this.actions.openDocument({ id: documentId });
			}
		},
		onSearchNavigateSearch(payload): void
		{
			const query = String(payload?.query || '');
			if (query.length > 0)
			{
				// "Show all results" gesture navigating to the full search page.
				NoteAnalytics.searchResult(true);
				this.actions.navigateToSearch(query);
			}
		},
		onSidebarResizeStart(event: MouseEvent): void
		{
			if (!(event instanceof MouseEvent) || event.button !== 0)
			{
				return;
			}

			if (!Type.isFunction(this.actions.setSidebarWidth))
			{
				return;
			}

			if (this.state.sidebarCollapsed)
			{
				return;
			}

			event.preventDefault();
			this.isSidebarResizing = true;
			this.sidebarResizeStartX = event.clientX;
			this.sidebarResizeStartWidth = Number(this.state.sidebarWidth) || 280;

			Dom.addClass(document.body, 'note-sidebar-resizing');
			Event.bind(document, 'mousemove', this.onSidebarResizeMove);
			Event.bind(document, 'mouseup', this.onSidebarResizeEnd);
			Event.bind(window, 'blur', this.onSidebarResizeCancel);
		},
		onSidebarResizeMove(event: MouseEvent): void
		{
			if (!this.isSidebarResizing || !Type.isFunction(this.actions.setSidebarWidth))
			{
				return;
			}

			const deltaX = event.clientX - this.sidebarResizeStartX;
			const nextWidth = this.sidebarResizeStartWidth + deltaX;
			this.actions.setSidebarWidth(nextWidth);
		},
		onSidebarResizeEnd(): void
		{
			if (!this.isSidebarResizing)
			{
				return;
			}

			if (Type.isFunction(this.actions.saveSidebarWidth))
			{
				this.actions.saveSidebarWidth(this.state.sidebarWidth);
			}

			this.clearSidebarResizeState();
		},
		onSidebarResizeCancel(): void
		{
			if (!this.isSidebarResizing)
			{
				return;
			}

			this.clearSidebarResizeState();
		},
		clearSidebarResizeState(): void
		{
			this.isSidebarResizing = false;
			Dom.removeClass(document.body, 'note-sidebar-resizing');
			Event.unbind(document, 'mousemove', this.onSidebarResizeMove);
			Event.unbind(document, 'mouseup', this.onSidebarResizeEnd);
			Event.unbind(window, 'blur', this.onSidebarResizeCancel);
		},
		onToggleSidebarCollapsed(): void
		{
			if (!Type.isFunction(this.actions.toggleSidebarCollapsed))
			{
				return;
			}

			this.clearSidebarResizeState();
			const isCollapsed = Boolean(this.actions.toggleSidebarCollapsed());
			if (Type.isFunction(this.actions.saveSidebarState))
			{
				this.actions.saveSidebarState({
					width: this.state.sidebarWidth,
					collapsed: isCollapsed,
				});
			}
		},
		getSidebarToggleLabel(): string
		{
			return this.state.sidebarCollapsed
				? Loc.getMessage('NOTE_SIDEBAR_TOGGLE_EXPAND')
				: Loc.getMessage('NOTE_SIDEBAR_TOGGLE_COLLAPSE')
			;
		},
		onSidebarScroll(event: Event): void
		{
			const target = event.target;
			if (!(target instanceof HTMLElement))
			{
				return;
			}

			// Scroll fires several times per frame, and the sentinel walk below measures every
			// sentinel — each measurement forces a layout flush. One pass per frame is as often as
			// the answer can change, so extra events are dropped rather than queued.
			if (this.sidebarScrollRaf)
			{
				return;
			}

			this.sidebarScrollRaf = requestAnimationFrame(() => {
				this.sidebarScrollRaf = 0;
				this.processSidebarScroll(target);
			});
		},
		processSidebarScroll(target: HTMLElement): void
		{
			if (!target.isConnected)
			{
				return;
			}

			const offsetToBottom = target.scrollHeight - (target.scrollTop + target.clientHeight);
			if (offsetToBottom <= 64 && this.state.collectionsSectionExpanded)
			{
				void this.actions.loadMoreCollections();
			}

			this.tryAutoLoadDocuments(target);
			this.tryAutoLoadShared(target);
			this.tryAutoLoadSharedChildren(target);
		},
		tryAutoLoadDocuments(container: HTMLElement): void
		{
			const sentinels = container.querySelectorAll('.js-doc-load-more-sentinel:not([data-tree-namespace="shared"])');
			if (sentinels.length === 0)
			{
				return;
			}

			const containerRect = container.getBoundingClientRect();
			for (const sentinel of sentinels)
			{
				if (!(sentinel instanceof HTMLElement))
				{
					continue;
				}

				const rect = sentinel.getBoundingClientRect();
				if (rect.bottom < containerRect.top - 24 || rect.top > containerRect.bottom + 24)
				{
					continue;
				}

				const collectionId = Number(sentinel.dataset.collectionId);
				if (!Number.isFinite(collectionId) || collectionId <= 0)
				{
					continue;
				}

				const rawParentId = sentinel.dataset.parentId || '';
				const parentId = rawParentId === 'root' ? null : Number(rawParentId);
				if (rawParentId !== 'root' && (!Number.isFinite(parentId) || parentId <= 0))
				{
					continue;
				}

				const hasNext = parentId === null
					? this.state.hasRootNextPage(collectionId)
					: this.state.hasNextChildren(collectionId, parentId);
				if (!hasNext)
				{
					continue;
				}

				const isLoading = parentId === null
					? this.state.isRootLoading(collectionId)
					: this.state.isLoadingChildren(collectionId, parentId);
				if (isLoading)
				{
					continue;
				}

				void this.actions.loadMoreChildren({
					collectionId,
					id: parentId,
				});

				break;
			}
		},
		collectionDropClass(collection: Collection): string
		{
			const target = this.state.collectionDropTarget;
			if (!target || Number(target.id) !== Number(collection.id))
			{
				return '';
			}

			if (target.placement === 'before')
			{
				return 'is-drop-before';
			}

			if (this.actions.isCollectionExpanded(collection.id))
			{
				return '';
			}

			return 'is-drop-after';
		},
		isCollectionDropAfterExpanded(collection: Collection): boolean
		{
			const target = this.state.collectionDropTarget;
			if (!target || Number(target.id) !== Number(collection.id))
			{
				return false;
			}

			return target.placement === 'after' && this.actions.isCollectionExpanded(collection.id);
		},
		onContentDragOver(event: DragEvent): void
		{
			this.actions.onSidebarFileDragOver(event);
			this.actions.onCollectionViewportDragOver(event);
			this.actions.onDocViewportDragOver(event);
		},
		onContentDrop(event: DragEvent): void
		{
			this.stopDragAutoScroll();
			// Unconditional: a drop on background/between rows must not leave fileDragItem stuck.
			this.actions.clearFileDrag();
			this.actions.onCollectionViewportDrop(event);
			this.actions.onDocViewportDrop(event);
		},
		isAnyDragActive(): boolean
		{
			return (
				Boolean(this.state.docDragItem)
				|| Boolean(this.state.collectionDragItem)
				|| Boolean(this.state.fileDragItem)
			);
		},
		isFileDropInsideCollection(collection: Collection): boolean
		{
			const target = this.state.fileDropTarget;

			return Boolean(
				target
				&& Number(target.collectionId) === Number(collection.id)
				&& target.parentId === null,
			);
		},
		onDragOverCapture(event: DragEvent): void
		{
			if (this.dispatchingSyntheticDragOver)
			{
				return;
			}

			if (!this.isAnyDragActive())
			{
				this.stopDragAutoScroll();

				return;
			}

			this.dragLastClientX = event.clientX;
			this.dragLastClientY = event.clientY;
			this.updateDragAutoScrollSpeed();
		},
		onScrollDuringDrag(): void
		{
			if (!this.isAnyDragActive())
			{
				return;
			}

			if (typeof this.actions.invalidateDndRectCache === 'function')
			{
				this.actions.invalidateDndRectCache();
			}
		},
		updateDragAutoScrollSpeed(): void
		{
			const content = this.$refs.sidebarContent;
			if (!content)
			{
				return;
			}

			const rect = content.getBoundingClientRect();
			const EDGE = 56;
			const MAX_SPEED = 2;
			let speed = 0;

			if (this.dragLastClientY < rect.top + EDGE && content.scrollTop > 0)
			{
				const ratio = Math.min(1, (rect.top + EDGE - this.dragLastClientY) / EDGE);
				speed = -Math.max(1, Math.ceil(ratio * MAX_SPEED));
			}
			else if (
				this.dragLastClientY > rect.bottom - EDGE
				&& content.scrollTop + content.clientHeight < content.scrollHeight
			)
			{
				const ratio = Math.min(1, (this.dragLastClientY - (rect.bottom - EDGE)) / EDGE);
				speed = Math.max(1, Math.ceil(ratio * MAX_SPEED));
			}

			this.dragAutoScrollSpeed = speed;
			if (speed !== 0)
			{
				this.runDragAutoScrollFrame();
			}
		},
		runDragAutoScrollFrame(): void
		{
			if (this.dragAutoScrollRaf !== 0)
			{
				return;
			}

			this.dragAutoScrollRaf = requestAnimationFrame(() => {
				this.dragAutoScrollRaf = 0;
				if (!this.isAnyDragActive() || this.dragAutoScrollSpeed === 0)
				{
					return;
				}

				const content = this.$refs.sidebarContent;
				if (!content)
				{
					return;
				}

				const before = content.scrollTop;
				content.scrollTop = before + this.dragAutoScrollSpeed;
				if (content.scrollTop !== before)
				{
					this.refireDragOverAtLastPos();
				}

				this.updateDragAutoScrollSpeed();
			});
		},
		refireDragOverAtLastPos(): void
		{
			const el = document.elementFromPoint(this.dragLastClientX, this.dragLastClientY);
			if (!el)
			{
				return;
			}

			const evt = new DragEvent('dragover', {
				bubbles: true,
				cancelable: true,
				clientX: this.dragLastClientX,
				clientY: this.dragLastClientY,
			});
			this.dispatchingSyntheticDragOver = true;
			try
			{
				el.dispatchEvent(evt);
			}
			finally
			{
				this.dispatchingSyntheticDragOver = false;
			}
		},
		stopDragAutoScroll(): void
		{
			this.dragAutoScrollSpeed = 0;
			if (this.dragAutoScrollRaf !== 0)
			{
				cancelAnimationFrame(this.dragAutoScrollRaf);
				this.dragAutoScrollRaf = 0;
			}
		},
		onCollectionRowDragOver(collection: Collection, event: DragEvent): void
		{
			if (event.dataTransfer?.types?.includes('Files'))
			{
				event.preventDefault();
				this.actions.onFileDragOverCollection(collection);

				return;
			}

			if (this.state.docDragItem)
			{
				this.actions.onDocCollectionDragOver(collection, event);

				return;
			}

			this.actions.onCollectionDragOver(collection, event);
		},
		async onCollectionRowDrop(collection: Collection, event: DragEvent): Promise<void>
		{
			if (event.dataTransfer?.types?.includes('Files'))
			{
				event.preventDefault();
				await this.actions.onFileDropOnCollection(collection, event);

				return;
			}

			if (this.state.docDragItem)
			{
				this.actions.onDocCollectionDrop(collection, event);

				return;
			}

			this.actions.onCollectionDrop(collection, event);
		},
		onRootBranchDragEnter(collection: Collection, event: DragEvent): void
		{
			if (!this.state.docDragItem)
			{
				return;
			}

			this.actions.onDocBranchDragEnter({
				branchElement: event.currentTarget,
				collectionId: collection.id,
				parentId: null,
				nativeEvent: event,
			});
		},
		onRootBranchDragOver(collection: Collection, event: DragEvent): void
		{
			if (!this.state.docDragItem)
			{
				return;
			}

			this.actions.onDocBranchDragOver({
				branchElement: event.currentTarget,
				collectionId: collection.id,
				parentId: null,
				nativeEvent: event,
			});
		},
		onRootBranchDrop(collection: Collection, event: DragEvent): void
		{
			if (!this.state.docDragItem)
			{
				return;
			}

			this.actions.onDocBranchDrop({
				branchElement: event.currentTarget,
				collectionId: collection.id,
				parentId: null,
				nativeEvent: event,
			});
		},
		onNestedBranchDragEnter(payload: Object): void
		{
			if (!this.state.docDragItem)
			{
				return;
			}

			this.actions.onDocBranchDragEnter(payload);
		},
		onNestedBranchDragOver(payload: Object): void
		{
			if (!this.state.docDragItem)
			{
				return;
			}

			this.actions.onDocBranchDragOver(payload);
		},
		onNestedBranchDrop(payload: Object): void
		{
			if (!this.state.docDragItem)
			{
				return;
			}

			this.actions.onDocBranchDrop(payload);
		},
		isDocDropInsideCollection(collection: Collection): boolean
		{
			const target = this.state.docDropTarget;
			if (!target)
			{
				return false;
			}

			return (
				target.placement === 'inside'
				&& Number(target.collectionId) === Number(collection.id)
				&& (target.targetId === null || target.targetId === undefined)
			);
		},
		canEditCollection(collection: Collection): boolean
		{
			return this.actions.canEditCollection(collection);
		},
		getCollectionTitle(collection: Collection): string | null
		{
			const title = String(collection?.name ?? '').trim();

			return title === '' ? null : title;
		},
		onCollectionDragStart(collection: Collection, event: DragEvent): void
		{
			if (!this.canEditCollection(collection))
			{
				event.preventDefault();

				return;
			}

			this.actions.startCollectionDrag(collection, event);
		},
		isRenamingCollection(collection: Collection): boolean
		{
			return this.state.renamingCollectionId === Number(collection.id);
		},
		onRenameCollectionKeyEnter(event: KeyboardEvent): void
		{
			event.target.blur();
		},
		onRenameCollectionKeyEscape(collection: Collection): void
		{
			this.renameCollectionCancelled = true;
			const input = this.$refs[`renameCollectionInput-${collection.id}`];
			const el = Array.isArray(input) ? input[0] : input;
			if (el)
			{
				el.blur();
			}
		},
		onRenameCollectionBlur(collection: Collection, event: FocusEvent): void
		{
			if (this.renameCollectionCancelled)
			{
				this.actions.cancelRenameCollection();

				return;
			}

			const value = event.target.value.trim();
			if (!value)
			{
				this.actions.cancelRenameCollection();

				return;
			}

			this.actions.confirmRenameCollection(Number(collection.id), value);
		},
		onCollectionPlateClick(collection: Collection): void
		{
			const id = Number(collection?.id);
			if (!Number.isInteger(id) || id <= 0)
			{
				return;
			}

			const isExpanded = typeof this.actions.isCollectionExpanded === 'function'
				? Boolean(this.actions.isCollectionExpanded(id))
				: false
			;
			const isCurrent = Number(this.state.selectedCollectionId) === id && !this.state.selectedDocId;
			if (isCurrent || !isExpanded)
			{
				this.actions.toggleCollectionExpanded(collection);
			}
			NoteAnalytics.collectionViewed('side_menu');
			this.actions.openCollection(collection);
			if (typeof this.actions.navigateToWorkspace === 'function')
			{
				this.actions.navigateToWorkspace(id);
			}
		},
		collectionHref(collection: Collection): string
		{
			const id = Number(collection?.id);

			return Number.isFinite(id) && id > 0 ? `/note/workspace/${id}/` : '';
		},
		onCollectionTitleClick(collection: Collection, event: MouseEvent): void
		{
			if (this.isRenamingCollection(collection))
			{
				return;
			}
			// Let the browser handle modifier keys, middle/right click natively
			if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
			{
				return;
			}
			event.preventDefault();
			this.onCollectionPlateClick(collection);
		},
		rootDocsFor(collection: Object): Object[]
		{
			return this.state.getRootDocs(Number(collection?.id));
		},
		onToggleSharedSection(): void
		{
			void this.actions.toggleSharedSection();
		},
		sharedRootDocsFor(container: Object): Object[]
		{
			return this.state.getSharedRootDocs(Number(container?.collectionId));
		},
		// Global flat pagination of the accessible tree: pull the next page when the section
		// sentinel scrolls into view (the section can sit above the collections list, so the
		// bottom-of-scroll trigger used for collections would never reach it).
		tryAutoLoadShared(container: HTMLElement): void
		{
			if (
				!this.state.sharedTreeEnabled
				|| !this.state.sharedSectionExpanded
				|| !this.state.sharedHasNextPage
				|| this.state.sharedLoading
			)
			{
				return;
			}

			const sentinel = container.querySelector('.js-shared-load-more-sentinel');
			if (!(sentinel instanceof HTMLElement))
			{
				return;
			}

			const containerRect = container.getBoundingClientRect();
			const rect = sentinel.getBoundingClientRect();
			if (rect.bottom < containerRect.top - 24 || rect.top > containerRect.bottom + 24)
			{
				return;
			}

			void this.actions.loadMoreSharedTree();
		},
		syncSharedSentinelObserver(): void
		{
			const observer = this.sharedSentinelObserver;
			if (!observer)
			{
				return;
			}

			// updated() runs on every render of a busy sidebar; skip the DOM query outright whenever
			// the sentinel provably cannot be there.
			const content = this.$refs.sidebarContent;
			const mayExist = content && this.state.sharedTreeEnabled && this.state.sharedHasNextPage;
			const sentinel = mayExist ? content.querySelector('.js-shared-load-more-sentinel') : null;
			if (sentinel === this.observedSharedSentinel)
			{
				return;
			}

			if (this.observedSharedSentinel)
			{
				observer.unobserve(this.observedSharedSentinel);
			}
			this.observedSharedSentinel = sentinel instanceof HTMLElement ? sentinel : null;
			if (this.observedSharedSentinel)
			{
				observer.observe(this.observedSharedSentinel);
			}
			else
			{
				this.sharedSentinelVisible = false;
			}
		},
		// Keeps paging the section while its sentinel stays on screen and nothing showable has
		// arrived yet. One request at a time, and it stops the moment the section shows something,
		// runs out of cursor, gets collapsed, or is scrolled out of view — so an empty section
		// reaches its first visible branch without ever putting a burst on the wire.
		async pumpSharedSection(): Promise<void>
		{
			if (this.sharedPumpRunning)
			{
				return;
			}

			this.sharedPumpRunning = true;
			try
			{
				while (
					this.sharedSentinelVisible
					&& this.state.sharedTreeEnabled
					&& this.state.sharedSectionExpanded
					&& this.state.sharedHasNextPage
					&& this.state.sharedContainers.length === 0
				)
				{
					const cursorBefore = this.state.sharedCursor;
					// eslint-disable-next-line no-await-in-loop
					await this.actions.loadMoreSharedTree();
					// eslint-disable-next-line no-await-in-loop
					await this.$nextTick();
					this.syncSharedSentinelObserver();

					// No movement means the call declined to run — a load was already in flight. Its
					// completion re-arms the pump through the sharedLoading watcher; spinning here
					// would just burn frames.
					if (this.state.sharedCursor === cursorBefore)
					{
						break;
					}
				}
			}
			finally
			{
				this.sharedPumpRunning = false;
			}
		},
		// Per-branch pagination inside the accessible tree. Root branches paginate through the
		// section sentinel above, so only nested (data-parent-id numeric) sentinels are handled.
		tryAutoLoadSharedChildren(container: HTMLElement): void
		{
			if (!this.state.sharedTreeEnabled || !this.state.sharedSectionExpanded)
			{
				return;
			}

			const sentinels = container.querySelectorAll('.js-doc-load-more-sentinel[data-tree-namespace="shared"]');
			if (sentinels.length === 0)
			{
				return;
			}

			const containerRect = container.getBoundingClientRect();
			for (const sentinel of sentinels)
			{
				if (!(sentinel instanceof HTMLElement))
				{
					continue;
				}

				const rect = sentinel.getBoundingClientRect();
				if (rect.bottom < containerRect.top - 24 || rect.top > containerRect.bottom + 24)
				{
					continue;
				}

				const collectionId = Number(sentinel.dataset.collectionId);
				const parentId = Number(sentinel.dataset.parentId);
				if (
					!Number.isFinite(collectionId) || collectionId <= 0
					|| !Number.isFinite(parentId) || parentId <= 0
				)
				{
					continue;
				}

				if (
					!this.state.hasNextSharedChildren(collectionId, parentId)
					|| this.state.isSharedChildrenLoading(collectionId, parentId)
				)
				{
					continue;
				}

				void this.actions.loadMoreSharedChildren({ collectionId, id: parentId });

				break;
			}
		},
	},
	template: `
		<aside
			class="sidebar"
			:class="{ 'is-collapsed': state.sidebarCollapsed, 'is-dragging': isAnyDragActive() }"
			:style="{ '--note-sidebar-width': \`\${state.sidebarEffectiveWidth}px\` }"
		>
			<SidebarSearchRow
				:state="state"
				:actions="actions"
				@navigate-document="onSearchNavigateDocument"
				@navigate-search="onSearchNavigateSearch"
			/>
			<div
				class="sidebar-layout"
				@dragenter="actions.onSidebarFileDragEnter($event)"
				@dragleave="actions.onSidebarFileDragLeave($event)"
				@dragover="onContentDragOver($event)"
				@drop="onContentDrop($event)"
			>
				<div
					class="sidebar-content"
					ref="sidebarContent"
					@scroll.passive="onSidebarScroll"
				>
					<div class="sidebar-sections">
						<template v-if="state.sharedTreeEnabled">
							<button
								type="button"
								class="sidebar-section-header"
								:title="state.sharedSectionExpanded ? messages.collapseShared : messages.expandShared"
								data-testid="note-sidebar-shared-section"
								@click="onToggleSharedSection()"
							>
								<span class="sidebar-section-header__icon sidebar-section-header__icon--shared" aria-hidden="true">
									<BIcon name="o-forward" :size="30" color="var(--ui-color-accent-main-primary)" />
								</span>
								<span class="sidebar-section-header__title">{{ messages.sharedWithMe }}</span>
								<span
									class="sidebar-section-header__chevron"
									:class="{ 'is-expanded': state.sharedSectionExpanded }"
								>
									<BIcon name="chevron-right-l" :size="16" color="var(--ui-color-accent-main-primary)" />
								</span>
							</button>
							<ExpandTransition :loading="state.sharedLoading && !state.sharedContainers.length">
							<div
								v-if="state.sharedSectionExpanded"
								class="collection-list shared-list"
							>
								<div v-if="state.sharedLoading && !state.sharedContainers.length" class="sidebar-muted">
									<SidebarLoader :level="0" />
								</div>
								<div
									v-else-if="!state.sharedContainers.length && !state.sharedHasNextPage"
									class="sidebar-muted"
								>{{ messages.emptyShared }}</div>
								<div v-if="state.sharedContainers.length">
									<div
										v-for="container in state.sharedContainers"
										:key="container.collectionId"
									>
										<div
											class="collection-row is-shared-group"
											@click="actions.toggleSharedContainer(container.collectionId)"
										>
											<span class="collection-link" :title="container.title">
												<button
													type="button"
													class="collection-disclosure"
													:class="{ 'is-expanded': state.isSharedContainerExpanded(container.collectionId) }"
													:title="state.isSharedContainerExpanded(container.collectionId) ? messages.collapseSharedContainer : messages.expandSharedContainer"
													:aria-expanded="state.isSharedContainerExpanded(container.collectionId)"
													@click.stop="actions.toggleSharedContainer(container.collectionId)"
												>
													<BIcon name="chevron-right-l" :size="16" color="var(--ui-color-accent-main-primary)" />
												</button>
												<span class="collection-title">{{ container.title }}</span>
											</span>
										</div>
										<ExpandTransition>
										<div v-if="state.isSharedContainerExpanded(container.collectionId)" class="collection-tree">
											<ul class="tree-branch">
												<tree-node
													v-for="doc in sharedRootDocsFor(container)"
													:key="doc.id"
													:doc="doc"
													:level="1"
													:selected-doc-id="state.selectedDocId"
													:expanded-docs="state.expandedDocs"
													:get-children="state.getSharedChildren"
													:is-loading-children="state.isSharedChildrenLoading"
													:has-next-children="state.hasNextSharedChildren"
													:can-edit-document="actions.canEditSharedDocument"
													:can-manage-document="actions.canManageSharedDocument"
													:messages="messages"
													tree-namespace="shared"
													@toggle="actions.toggleSharedDoc"
													@open="actions.openDocument"
													@prefetch-children="actions.prefetchSharedDocumentChildren"
													@load-more="actions.loadMoreSharedChildren"
												/>
											</ul>
										</div>
										</ExpandTransition>
									</div>
								</div>
								<div
									v-if="state.sharedHasNextPage"
									class="doc-load-more-sentinel js-shared-load-more-sentinel"
									aria-hidden="true"
								/>
							</div>
							</ExpandTransition>
						</template>
						<button
							v-else
							type="button"
							class="sidebar-fixed-row"
							:class="{ 'is-active': state.selectedSharedView }"
							data-testid="note-sidebar-shared"
							@click="actions.navigateToShared()"
						>
							<BIcon class="sidebar-fixed-row__icon" name="o-forward" :size="30" color="var(--ui-color-accent-main-primary)" />
							<span class="sidebar-fixed-row__title">{{ messages.sharedWithMe }}</span>
						</button>
						<button
							type="button"
							class="sidebar-section-header"
							:title="state.collectionsSectionExpanded ? messages.collapseCollections : messages.expandCollections"
							data-testid="note-sidebar-collections-section"
							@click="actions.toggleCollectionsSection()"
						>
							<span class="sidebar-section-header__icon" aria-hidden="true"></span>
							<span class="sidebar-section-header__title">{{ messages.collections }}</span>
							<span
								class="sidebar-section-header__chevron"
								:class="{ 'is-expanded': state.collectionsSectionExpanded }"
							>
								<BIcon name="chevron-right-l" :size="16" color="var(--ui-color-accent-main-primary)" />
							</span>
						</button>
						<ExpandTransition :loading="displayedLoading && !displayedCollections.length">
						<div
							v-if="state.collectionsSectionExpanded"
							class="collection-list"
							@dragover="actions.onCollectionListDragOver($event)"
							@drop="actions.onCollectionListDrop($event)"
						>
							<div v-if="displayedLoading && !displayedCollections.length" class="sidebar-muted">
								<SidebarLoader :level="0" />
							</div>
							<div v-else>
								<div
									v-for="collection in displayedCollections"
									:key="collection.id"
									:class="{ 'is-collection-drop-after': isCollectionDropAfterExpanded(collection) }"
								>
									<div
										class="collection-row"
										:data-collection-id="collection.id"
										:class="[
										{ 'is-active': state.selectedCollectionId === Number(collection.id) && !state.selectedDocId },
										collectionDropClass(collection),
										{ 'is-drop-inside': isDocDropInsideCollection(collection) || isFileDropInsideCollection(collection) },
										{ 'is-drag-source': state.collectionDragItem && state.collectionDragItem.id === Number(collection.id) },
										{ 'has-actions': canEditCollection(collection) && !isRenamingCollection(collection) }
										]"
										:draggable="canEditCollection(collection)"
										@mouseenter="actions.prefetchCollectionChildren(collection)"
										@dragstart="onCollectionDragStart(collection, $event)"
										@dragover="onCollectionRowDragOver(collection, $event)"
										@drop="onCollectionRowDrop(collection, $event)"
										@dragend="actions.endCollectionDrag"
									>
									<span
										class="collection-link"
										:title="isRenamingCollection(collection) ? null : getCollectionTitle(collection)"
									>
										<button
											v-if="!isRenamingCollection(collection)"
											type="button"
											class="collection-disclosure"
											:class="{ 'is-expanded': actions.isCollectionExpanded(collection.id) }"
											@click.stop="actions.toggleCollectionExpanded(collection)"
										>
											<BIcon name="chevron-right-l" :size="16" color="var(--ui-color-accent-main-primary)" />
										</button>
										<input
											v-if="isRenamingCollection(collection)"
											class="collection-title-input"
											type="text"
											:value="collection.name"
											@keydown.enter="onRenameCollectionKeyEnter($event)"
											@keydown.escape="onRenameCollectionKeyEscape(collection)"
											@blur="onRenameCollectionBlur(collection, $event)"
											@click.stop
											:ref="'renameCollectionInput-' + collection.id"
										/>
										<a
											v-else
											class="collection-title collection-title-link"
											:href="collectionHref(collection)"
											draggable="false"
											@click="onCollectionTitleClick(collection, $event)"
										>{{ collection.name }}</a>
									</span>
									<div v-if="!isRenamingCollection(collection)" class="collection-actions">
										<button
											v-if="canEditCollection(collection)"
											class="row-action-btn"
											type="button"
											:title="messages.createDocument"
											:aria-label="messages.createDocument"
											@click.stop="actions.createDocumentForCollection(collection)"
										>
											<BIcon name="plus-l" :size="24" color="var(--ui-color-accent-main-primary)" />
										</button>
									</div>
										<span v-if="isDocDropInsideCollection(collection) || isFileDropInsideCollection(collection)"
											  class="collection-drop-overlay"/>
									</div>
									<ExpandTransition :loading="state.isRootLoading(collection.id)">
									<div
										v-if="actions.isCollectionExpanded(collection.id)"
										class="collection-tree"
									>
										<ul
											class="tree-branch"
											@dragenter="onRootBranchDragEnter(collection, $event)"
											@dragover.stop="onRootBranchDragOver(collection, $event)"
											@drop.stop="onRootBranchDrop(collection, $event)"
										>
											<tree-node
												v-for="doc in rootDocsFor(collection)"
												:key="doc.id"
												:doc="doc"
												:level="1"
												:selected-doc-id="state.selectedDocId"
												:expanded-docs="state.expandedDocs"
												:get-children="childrenGetter"
												:is-loading-children="state.isLoadingChildren"
												:has-next-children="state.hasNextChildren"
												:can-edit-document="actions.canEditDocument"
												:can-manage-document="actions.canManageDocument"
												:messages="messages"
												:doc-drag-item="state.docDragItem"
												:doc-drop-target="state.docDropTarget"
												:file-drop-target="state.fileDropTarget"
												:renaming-doc-id="state.renamingDocId"
												@toggle="actions.toggleDoc"
												@open="actions.openDocument"
												@prefetch-children="actions.prefetchDocumentChildren"
												@load-more="actions.loadMoreChildren"
												@create-child="actions.createChildDocument"
												@rename-doc="actions.renameDocument"
												@delete-doc="actions.deleteDocument"
												@start-drag="actions.startDocDrag($event.doc, $event.nativeEvent)"
												@branch-drag-enter="onNestedBranchDragEnter($event)"
												@branch-drag-over="onNestedBranchDragOver($event)"
												@branch-drop="onNestedBranchDrop($event)"
												@end-drag="actions.endDocDrag"
												@confirm-rename-doc="actions.confirmRenameDocument($event.doc.id, $event.title, $event.doc.collectionId)"
												@cancel-rename-doc="actions.cancelRenameDocument()"
												@file-drag-over="actions.onFileDragOverDocument($event.doc)"
												@file-drop="actions.onFileDropOnDocument($event.doc, $event.nativeEvent)"
											/>
											<li v-if="state.isRootLoading(collection.id)" class="sidebar-muted">
												<SidebarLoader :level="1" />
											</li>
											<li
												v-if="state.hasRootNextPage(collection.id)"
												class="doc-load-more-sentinel js-doc-load-more-sentinel"
												:data-collection-id="collection.id"
												data-parent-id="root"
												aria-hidden="true"
											/>
										</ul>
									</div>
									</ExpandTransition>
								</div>
								<div v-if="!displayedCollections.length"
									 class="sidebar-muted">{{ messages.emptyCollections }}
								</div>
								<div v-if="displayedLoading && displayedCollections.length" class="sidebar-muted">
									<SidebarLoader :level="0" />
								</div>
							</div>
						</div>
						</ExpandTransition>
						<button
							type="button"
							class="sidebar-fixed-row"
							:class="{ 'is-active': state.selectedArchiveView }"
							data-testid="note-sidebar-archive"
							@click="actions.navigateToArchive()"
						>
							<BIcon class="sidebar-fixed-row__icon" name="o-box-with-lid" :size="30" color="var(--ui-color-accent-main-primary)" />
							<span class="sidebar-fixed-row__title">{{ messages.archive }}</span>
						</button>
					</div>
				</div>
			</div>
			<SidebarFooter
				:state="state"
				:actions="actions"
				:theme-actions="themeActions"
				@toggle-collapsed="onToggleSidebarCollapsed"
			/>
			<div
				v-if="!state.sidebarCollapsed"
				class="sidebar-resizer"
				role="separator"
				aria-orientation="vertical"
				aria-label="Resize sidebar"
				@mousedown="onSidebarResizeStart"
			></div>
		</aside>
	`,
};
