import 'ui.buttons';
import 'ui.icon-set.outline';
import { Loc } from 'main.core';
import { BIcon } from 'ui.icon-set.api.vue';
import { markRaw } from 'ui.vue3';
import { Loader } from 'note.ui.loader';
import { ActionMenuService } from 'note.ui.action-menu';
import { NoteAvatarStack } from 'note.ui.avatar-stack';
import { CollaborationStatus } from '../../collaboration/collaboration-status';

const ANCESTORS_MENU_MODIFIER = 'note-breadcrumb-ancestors-menu';

export const DocumentHeaderComponent = {
	name: 'NoteEditorDocumentHeader',
	components: {
		BIcon,
		Loader,
		NoteAvatarStack,
	},
	props: {
		collectionLabel: {
			type: String,
			required: true,
		},
		collectionId: {
			type: Number,
			default: 0,
		},
		ancestors: {
			type: Array,
			default: () => [],
		},
		headerDocumentTitle: {
			type: String,
			required: true,
		},
		isLoading: {
			type: Boolean,
			default: false,
		},
		isArchived: {
			type: Boolean,
			default: false,
		},
		isTrashed: {
			type: Boolean,
			default: false,
		},
		isEditMode: {
			type: Boolean,
			default: false,
		},
		// [#11 rework] Whether the main editor currently shows a read-only version preview
		// (note.editor's DocumentEditorComponent) — morphs the primary action button from
		// Edit/Done into Restore (mockup's `pvActions="meta"`: editBtn → IC_RESTORE), and shows
		// an explicit "exit preview" affordance alongside it.
		isPreviewing: {
			type: Boolean,
			default: false,
		},
		isRestoringVersion: {
			type: Boolean,
			default: false,
		},
		canEdit: {
			type: Boolean,
			default: false,
		},
		isSaving: {
			type: Boolean,
			default: false,
		},
		isMobile: {
			type: Boolean,
			default: false,
		},
		sharedAccess: {
			type: Boolean,
			default: false,
		},
		viewMode: {
			type: String,
			default: 'normal',
		},
		collaborationStatus: {
			type: String,
			default: CollaborationStatus.IDLE,
		},
		participants: {
			type: Array,
			default: () => [],
		},
		messages: {
			type: Object,
			required: true,
		},
	},
	data()
	{
		return {
			ancestorsMenu: null,
			// Responsive breadcrumb: available row width and cached per-crumb widths drive how many
			// middle crumbs collapse into the "…" overflow menu (root + current stay readable).
			availableWidth: 0,
			crumbWidths: {},
			measurePass: false,
		};
	},
	created()
	{
		this.ancestorsMenu = markRaw(new ActionMenuService({ additionalClassName: ANCESTORS_MENU_MODIFIER }));
		this.crumbEls = {};
		this.breadcrumbResizeObserver = null;
	},
	mounted()
	{
		this.scheduleCrumbMeasure();

		if (typeof ResizeObserver === 'function' && this.$refs.breadcrumb)
		{
			this.breadcrumbResizeObserver = new ResizeObserver(() => this.updateAvailableWidth());
			this.breadcrumbResizeObserver.observe(this.$refs.breadcrumb);
		}
	},
	beforeUnmount()
	{
		this.ancestorsMenu?.destroy?.();
		this.ancestorsMenu = null;
		this.breadcrumbResizeObserver?.disconnect?.();
		this.breadcrumbResizeObserver = null;
	},
	watch: {
		crumbSignature(): void
		{
			// Labels/levels changed — crumb widths are stale, so re-measure them from scratch.
			this.scheduleCrumbMeasure();
		},
	},
	computed: {
		canShowEditButton(): boolean
		{
			return !this.isArchived && !this.isTrashed;
		},
		// [#11 rework] Takes priority over the edit/done branch regardless of isEditMode — a
		// version preview can in principle be opened while mid-edit (the sidebar tiles are always
		// clickable), and Restore is the only sensible primary action for the header at that point.
		showRestoreButton(): boolean
		{
			return this.isPreviewing && this.canShowEditButton;
		},
		restoreButtonDisabled(): boolean
		{
			return this.isLoading || !this.canEdit || this.isRestoringVersion;
		},
		primaryButtonDisabled(): boolean
		{
			if (this.isLoading)
			{
				return true;
			}

			if (this.isEditMode)
			{
				return this.isSaving;
			}

			return this.isSaving || !this.canEdit;
		},
		secondaryActionsDisabled(): boolean
		{
			return this.isLoading;
		},
		effectiveMode(): string
		{
			// Prefer the loaded document's flags when available, otherwise fall back to viewMode
			// (so during loading the breadcrumb root matches the source page — archive/recyclebin/shared).
			if (this.isTrashed)
			{
				return 'recyclebin';
			}

			if (this.isArchived)
			{
				return 'archive';
			}

			if (this.sharedAccess)
			{
				return 'shared';
			}

			const hint = String(this.viewMode || '');
			if (hint === 'archive' || hint === 'recyclebin' || hint === 'shared')
			{
				return hint;
			}

			return 'normal';
		},
		rootLabel(): string
		{
			if (this.effectiveMode === 'recyclebin')
			{
				return Loc.getMessage('NOTE_EDITOR_BREADCRUMB_TRASH');
			}

			if (this.effectiveMode === 'archive')
			{
				return Loc.getMessage('NOTE_EDITOR_BREADCRUMB_ARCHIVE');
			}

			if (this.effectiveMode === 'shared')
			{
				return Loc.getMessage('NOTE_EDITOR_BREADCRUMB_SHARED');
			}

			return Loc.getMessage('NOTE_EDITOR_BREADCRUMB_COLLECTIONS');
		},
		canOpenCollection(): boolean
		{
			return Boolean(this.collectionLabel) && Number(this.collectionId) > 0;
		},
		showCollectionSegment(): boolean
		{
			// Shared mode shows the container too, but as plain text: without collectionId
			// canOpenCollection stays false, so pathCrumbs renders it non-clickable.
			return (this.effectiveMode === 'normal' || this.effectiveMode === 'shared')
				&& Boolean(this.collectionLabel);
		},
		showAncestorsSegment(): boolean
		{
			// In shared mode the server already truncated the chain at the first ancestor the
			// user may not see, so every crumb here is openable.
			return this.effectiveMode === 'normal' || this.effectiveMode === 'shared';
		},
		rootRouteName(): string
		{
			if (this.effectiveMode === 'recyclebin')
			{
				return 'recyclebin';
			}

			if (this.effectiveMode === 'archive')
			{
				return 'archive';
			}

			if (this.effectiveMode === 'shared')
			{
				return 'shared';
			}

			return '';
		},
		isRootClickable(): boolean
		{
			return this.rootRouteName !== '';
		},
		rootHref(): string
		{
			return this.isRootClickable ? this.$router.resolve({ name: this.rootRouteName }).href : '';
		},
		collectionHref(): string
		{
			return this.canOpenCollection
				? this.$router.resolve({ name: 'workspace', params: { id: Number(this.collectionId) } }).href
				: '';
		},
		hasAncestors(): boolean
		{
			return Array.isArray(this.ancestors) && this.ancestors.length > 0;
		},
		pathCrumbs(): Array
		{
			// Ordered middle segments between root and current (collection, then the ancestor chain).
			// These are the ones that collapse into the "…" overflow menu when the row runs out of room.
			const crumbs = [];

			if (this.showCollectionSegment && this.collectionLabel)
			{
				crumbs.push({
					key: 'collection',
					type: this.canOpenCollection ? 'collection' : 'text',
					id: Number(this.collectionId) || 0,
					title: String(this.collectionLabel),
					href: this.canOpenCollection ? this.collectionHref : '',
				});
			}

			if (this.showAncestorsSegment && this.hasAncestors)
			{
				this.ancestors.forEach((ancestor) => {
					const id = Number(ancestor.id) || 0;
					crumbs.push({
						key: `anc-${id}`,
						type: 'ancestor',
						id,
						title: String(ancestor.title || `#${id}`),
						href: this.ancestorHref(id),
					});
				});
			}

			return crumbs;
		},
		crumbSignature(): string
		{
			// Cheap change detector for the path — triggers a width re-measure when labels/levels change.
			return JSON.stringify({
				mode: this.effectiveMode,
				root: this.rootLabel,
				current: this.headerDocumentTitle,
				crumbs: this.pathCrumbs.map((crumb) => [crumb.key, crumb.title]),
			});
		},
		collapseStart(): number
		{
			// How many leading middle crumbs to hide into the "…" menu. 0 = show them all.
			if (this.measurePass)
			{
				return 0;
			}

			const crumbs = this.pathCrumbs;
			const avail = this.availableWidth;
			if (crumbs.length === 0 || avail <= 0)
			{
				return 0;
			}

			const widths = this.crumbWidths;
			const rootWidth = widths.__root || 0;
			const currentWidth = widths.__current || 0;

			let sumAll = rootWidth + currentWidth;
			for (const crumb of crumbs)
			{
				// A width we haven't measured yet — bail out to "show all" and let the next measure decide.
				if (!(crumb.key in widths))
				{
					return 0;
				}
				sumAll += widths[crumb.key];
			}

			if (sumAll <= avail)
			{
				return 0;
			}

			const budget = avail - rootWidth - currentWidth - (widths.__more || 0);
			let used = 0;
			let shown = 0;
			for (let i = crumbs.length - 1; i >= 0; i--)
			{
				const width = widths[crumbs[i].key] || 0;
				if (used + width <= budget)
				{
					used += width;
					shown += 1;
				}
				else
				{
					break;
				}
			}

			return crumbs.length - shown;
		},
		showMoreButton(): boolean
		{
			return this.collapseStart > 0;
		},
		collapsedCrumbs(): Array
		{
			return this.pathCrumbs.slice(0, this.collapseStart);
		},
		effectiveCollaborationStatus(): string
		{
			// IDLE is the pre-connect window before the provider mounts; visually equivalent to CONNECTING.
			return this.collaborationStatus === CollaborationStatus.IDLE
				? CollaborationStatus.CONNECTING
				: this.collaborationStatus;
		},
		collaborationStatusLabel(): string
		{
			const labels = {
				[CollaborationStatus.CONNECTING]: Loc.getMessage('NOTE_EDITOR_COLLAB_STATUS_CONNECTING'),
				[CollaborationStatus.CONNECTED]: Loc.getMessage('NOTE_EDITOR_COLLAB_STATUS_CONNECTED'),
				[CollaborationStatus.SYNCED]: Loc.getMessage('NOTE_EDITOR_COLLAB_STATUS_SYNCED'),
				[CollaborationStatus.DISCONNECTED]: Loc.getMessage('NOTE_EDITOR_COLLAB_STATUS_DISCONNECTED'),
				[CollaborationStatus.UNKNOWN]: Loc.getMessage('NOTE_EDITOR_COLLAB_STATUS_UNKNOWN'),
			};

			return labels[this.effectiveCollaborationStatus] || labels[CollaborationStatus.UNKNOWN];
		},
	},
	emits: ['open-collection', 'open-root', 'open-document', 'enter-edit-mode', 'finish-edit', 'copy-link', 'open-more', 'scroll-to-participant', 'restore-version', 'exit-preview'],
	methods: {
		handleRootClick(): void
		{
			if (this.isRootClickable)
			{
				this.$emit('open-root', this.rootRouteName);
			}
		},
		handleCrumbClick(crumb: Object): void
		{
			if (crumb?.type === 'collection')
			{
				this.$emit('open-collection', Number(crumb.id));
			}
			else if (crumb?.type === 'ancestor')
			{
				this.$emit('open-document', Number(crumb.id));
			}
		},
		ancestorHref(id: number): string
		{
			const documentId = Number(id) || 0;

			return documentId > 0
				? this.$router.resolve({ name: 'document', params: { id: documentId } }).href
				: '';
		},
		handleMoreClick(): void
		{
			if (!this.ancestorsMenu || this.collapsedCrumbs.length === 0)
			{
				return;
			}

			const target = this.$refs.moreButton;
			if (!target)
			{
				return;
			}

			const items = this.collapsedCrumbs.map((crumb) => ({
				text: crumb.title,
				onClick: () => {
					if (crumb.type === 'collection')
					{
						this.$emit('open-collection', Number(crumb.id));
					}
					else if (crumb.type === 'ancestor')
					{
						this.$emit('open-document', Number(crumb.id));
					}
				},
			}));

			this.ancestorsMenu.open(items, target, { key: 'breadcrumb-overflow' });
		},
		setCrumbEl(key: string, el: HTMLElement | null): void
		{
			if (el)
			{
				this.crumbEls[key] = el;
			}
			else
			{
				delete this.crumbEls[key];
			}
		},
		updateAvailableWidth(): void
		{
			const el = this.$refs.breadcrumb;
			if (el instanceof HTMLElement)
			{
				this.availableWidth = el.clientWidth;
			}
		},
		measureCrumbs(): void
		{
			// Read natural widths of every unit (each includes its leading separator). Fresh object so
			// widths of crumbs no longer on the path don't linger across navigations.
			const widths = {};

			const root = this.$refs.rootUnit;
			if (root instanceof HTMLElement)
			{
				widths.__root = root.offsetWidth;
			}

			const current = this.$refs.currentUnit;
			if (current instanceof HTMLElement)
			{
				widths.__current = current.offsetWidth;
			}

			const more = this.$refs.moreUnit;
			if (more instanceof HTMLElement && more.offsetWidth > 0)
			{
				widths.__more = more.offsetWidth;
			}
			else if (this.crumbWidths.__more)
			{
				widths.__more = this.crumbWidths.__more;
			}

			this.pathCrumbs.forEach((crumb) => {
				const el = this.crumbEls[crumb.key];
				if (el instanceof HTMLElement && el.offsetWidth > 0)
				{
					widths[crumb.key] = el.offsetWidth;
				}
			});

			this.crumbWidths = widths;
		},
		scheduleCrumbMeasure(): void
		{
			// Force every crumb visible for one tick so all widths are measurable, then collapse.
			this.measurePass = true;
			this.$nextTick(() => {
				this.measureCrumbs();
				this.updateAvailableWidth();
				this.measurePass = false;
			});
		},
	},
	// language=Vue
	template: `
		<div class="note-page-document-header">
			<div class="note-page-document-titles">
				<div ref="breadcrumb" class="note-page-breadcrumb" :class="{ '--measuring': measurePass }">
					<span ref="rootUnit" class="note-page-breadcrumb-unit --root">
						<a
							v-if="isRootClickable"
							class="note-page-breadcrumb-link note-page-breadcrumb-root"
							:href="rootHref"
							:title="rootLabel"
							@click.prevent="handleRootClick"
						>{{ rootLabel }}</a>
						<span v-else class="note-page-breadcrumb-root" :title="rootLabel">{{ rootLabel }}</span>
					</span>
					<span
						v-show="showMoreButton || measurePass"
						ref="moreUnit"
						class="note-page-breadcrumb-unit --more"
					>
						<BIcon class="note-page-breadcrumb-separator" name="chevron-right-s" :size="20" />
						<button
							ref="moreButton"
							type="button"
							class="note-page-breadcrumb-more-button"
							:aria-label="messages.more"
							@click="handleMoreClick"
						><BIcon class="note-page-breadcrumb-more" name="more-s" :size="20" /></button>
					</span>
					<span
						v-for="(crumb, index) in pathCrumbs"
						v-show="index >= collapseStart"
						:key="crumb.key"
						:ref="(el) => setCrumbEl(crumb.key, el)"
						class="note-page-breadcrumb-unit"
					>
						<BIcon class="note-page-breadcrumb-separator" name="chevron-right-s" :size="20" />
						<a
							v-if="crumb.href"
							class="note-page-breadcrumb-link"
							:href="crumb.href"
							:title="crumb.title"
							@click.prevent="handleCrumbClick(crumb)"
						>{{ crumb.title }}</a>
						<span v-else class="note-page-breadcrumb-text" :title="crumb.title">{{ crumb.title }}</span>
					</span>
					<span ref="currentUnit" class="note-page-breadcrumb-unit --current">
						<BIcon class="note-page-breadcrumb-separator" name="chevron-right-s" :size="20" />
						<Loader
							v-if="isLoading && !headerDocumentTitle"
							class="note-page-breadcrumb-current-loader"
							:label="messages.loading"
						/>
						<span v-else class="note-page-breadcrumb-current" :title="headerDocumentTitle">{{ headerDocumentTitle }}</span>
					</span>
				</div>
			</div>
			<div class="note-page-document-header-right">
				<div
					class="note-editor-collaboration-status"
					:data-status="effectiveCollaborationStatus"
					:title="collaborationStatusLabel"
				>
					<span class="note-editor-collaboration-status-dot"></span>
				</div>
				<NoteAvatarStack
					:participants="participants"
					:compact="isMobile"
					:viewing-label="messages.participantViewing"
					:editing-label="messages.participantEditing"
					:self-label-template="messages.participantSelf"
					:menu-aria-label="messages.participantsTitle"
					@activate="(participant) => $emit('scroll-to-participant', Number(participant.id))"
				/>
				<div class="note-page-document-actions">
					<button
						v-if="isPreviewing"
						type="button"
						class="note-page-document-action-icon"
						:title="messages.exitPreview"
						:aria-label="messages.exitPreview"
						@click="$emit('exit-preview')"
					>
						<div class="ui-icon-set --cross-l"></div>
					</button>
					<template v-if="isMobile">
						<!-- Mobile is view-only for versions: no restore action, and edit/done stay hidden while previewing. -->
						<button
							v-if="!isPreviewing && canShowEditButton && !isEditMode"
							type="button"
							class="note-page-document-action-icon"
							:title="messages.edit"
							:aria-label="messages.edit"
							:disabled="primaryButtonDisabled"
							data-testid="note-doc-edit"
							@click="$emit('enter-edit-mode')"
						>
							<div class="ui-icon-set --edit-l"></div>
						</button>
						<button
							v-else-if="!isPreviewing && canShowEditButton"
							type="button"
							class="note-page-document-action-icon"
							:title="messages.done"
							:aria-label="messages.done"
							:disabled="primaryButtonDisabled"
							data-testid="note-doc-done"
							@click="$emit('finish-edit')"
						>
							<div class="ui-icon-set --check-l"></div>
						</button>
						<button
							type="button"
							class="note-page-document-action-icon"
							:title="messages.more"
							:aria-label="messages.more"
							:disabled="secondaryActionsDisabled"
							data-testid="note-doc-more"
							@click="(e) => $emit('open-more', e.currentTarget)"
						>
							<div class="ui-icon-set --more-l"></div>
						</button>
					</template>
					<template v-else>
						<button
							v-if="showRestoreButton"
							type="button"
							class="ui-btn --air ui-btn-md --style-filled ui-btn-no-caps --with-left-icon"
							:disabled="restoreButtonDisabled"
							data-testid="note-doc-restore-version"
							@click="$emit('restore-version')"
						>
							<div class="ui-icon-set --o-undo"></div>
							{{ isRestoringVersion ? messages.restoringVersion : messages.restoreVersion }}
						</button>
						<button
							v-else-if="canShowEditButton && !isEditMode"
							type="button"
							class="ui-btn --air ui-btn-md --style-filled ui-btn-no-caps --with-left-icon"
							:disabled="primaryButtonDisabled"
							data-testid="note-doc-edit"
							@click="$emit('enter-edit-mode')"
						>
							<div class="ui-icon-set --edit-l"></div>
							{{ messages.edit }}
						</button>
						<button
							v-else-if="canShowEditButton"
							type="button"
							class="ui-btn --air ui-btn-md --style-filled ui-btn-no-caps"
							:disabled="primaryButtonDisabled"
							data-testid="note-doc-done"
							@click="$emit('finish-edit')"
						>
							{{ messages.done }}
						</button>
						<button
							type="button"
							class="note-page-document-action-icon"
							:title="messages.copyLink"
							:aria-label="messages.copyLink"
							:disabled="secondaryActionsDisabled"
							data-testid="note-doc-copy-link"
							@click="$emit('copy-link')"
						>
							<div class="ui-icon-set --o-link"></div>
						</button>
						<button
							type="button"
							class="note-page-document-action-icon"
							:title="messages.more"
							:aria-label="messages.more"
							:disabled="secondaryActionsDisabled"
							data-testid="note-doc-more"
							@click="(e) => $emit('open-more', e.currentTarget)"
						>
							<div class="ui-icon-set --more-l"></div>
						</button>
					</template>
				</div>
			</div>
		</div>
	`,
};
